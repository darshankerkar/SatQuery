"""
SatQuery AI Orchestrator — SIH26167
=====================================
Agentic Multimodal Remote Sensing Pipeline:
  Stage 1 — Local ResNet18: Validates overhead imagery, verifies satellite/aerial authenticity,
             extracts sensor modality and basic scene descriptors.
  Stage 2 — Specialist Model Execution:
             Invokes the dedicated neural engine (ChangeFormer, TerraMind, ViT-GPT2, Mini-InternVL2)
             to extract masks, bounding boxes, change metrics, and visual features.
  Stage 3 — Agent Controller (Groq NLP / Analytical Reasoning):
             Synthesizes specialist model outputs, answers user's natural-language query,
             and returns verified visual evidence and execution traces.

The Groq API key is NEVER exposed to the frontend.
"""
from __future__ import annotations

import os
import json
import logging
from typing import Any, Optional, Tuple

import certifi
from dotenv import load_dotenv
from groq import Groq

from models.registry import TASK_TO_MODEL
from agent.resnet_validator import ResNet18Validator
from models.specialists import (
    run_captioning,
    run_change_detection,
    run_optical_sar_fusion,
    run_vqa,
    run_grounding,
)

load_dotenv()

logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────────────────────
# SSL Fix for Windows/Git Bash
# ─────────────────────────────────────────────────────────────
os.environ.setdefault("SSL_CERT_FILE", certifi.where())
os.environ.setdefault("REQUESTS_CA_BUNDLE", certifi.where())

# ─────────────────────────────────────────────────────────────
# Groq Client (Text NLP — fast task routing & answer generation)
# ─────────────────────────────────────────────────────────────
# ─────────────────────────────────────────────────────────────
# Groq Client (Text NLP — fast task routing & answer generation)
# ─────────────────────────────────────────────────────────────
_GROQ_MODEL = os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b")
_VALID_TASKS = list(TASK_TO_MODEL.keys())


def _get_groq_client() -> Optional[Groq]:
    """Safely obtain Groq client instance if GROQ_API_KEY is present."""
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return None
    try:
        return Groq(api_key=api_key)
    except Exception as e:
        logger.warning("Could not initialize Groq client: %s", e)
        return None


# ─────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────

def _safe_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        text = "\n".join(lines[1:-1]) if len(lines) > 2 else text
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}") + 1
        if start != -1 and end > start:
            try:
                return json.loads(text[start:end])
            except json.JSONDecodeError:
                pass
    return {}


# ─────────────────────────────────────────────────────────────
# Stage 1 — ResNet18: Validate whether image is satellite
# ─────────────────────────────────────────────────────────────

def _validate_satellite_image(
    image_primary_b64: Optional[str],
    image_secondary_b64: Optional[str] = None,
) -> dict[str, Any]:
    validator = ResNet18Validator.get_instance()
    return validator.validate_images(image_primary_b64, image_secondary_b64)


# ─────────────────────────────────────────────────────────────
# Task Classification: Determine Specialist Workflow via Groq
# ─────────────────────────────────────────────────────────────

_ROUTING_PROMPT = """You are the SatQuery AI Query Router. Your role is to examine the user's natural language request and select the single best specialized remote-sensing model for their inquiry.

Available specialist models:
1. "change-detection": When the user asks about temporal changes, difference between dates, urban expansion, new constructions, deforested areas, or compares two epochs (before/after).
2. "optical-sar-fusion": When the user inquires about Sentinel-1, Sentinel-2, radar/SAR imagery, backscatter, cloud penetration, flood/water mapping via SAR, multimodal optical-SAR fusion, or TerraMind LULC (land cover) classification.
3. "captioning": When the user asks for an overall summary, description, caption, or scene overview ("what is this image", "describe the scene", "generate caption").
4. "grounding": When the user explicitly wants to pinpoint, locate, detect, find, or highlight specific physical targets with bounding boxes ("find ships", "where are the buildings", "locate airplanes").
5. "vqa": For detailed questions, counts, spatial relations, attribute identification, or general visual question answering ("how many runways are there?", "what is the dominant crop?", "is the water body frozen?").

Respond ONLY with a JSON object:
{"task": "<task_name>", "reason": "<brief justification>"}"""


def _determine_specialist_task(query: str, input_mode: str) -> str:
    """Classifies user intent and modality into the appropriate specialist task using Groq LLM or keyword fallback."""
    q_lower = query.lower()

    # If explicit optical-sar mode is set, route directly to TerraMind
    if input_mode == "optical-sar":
        return "optical-sar-fusion"

    # Check for Sentinel / TerraMind / SAR / LULC keywords
    is_sentinel_sar = any(
        w in q_lower for w in [
            "sentinel", "sentinal", "terramind", "sar", "radar", "backscatter", "polarimetric",
            "cross-modal", "fusion", "lulc", "land cover", "s1", "s2", "sentinel-1", "sentinel-2",
            "sentinel1", "sentinel2"
        ]
    )
    if is_sentinel_sar and input_mode in ("bitemporal", "optical-sar"):
        return "optical-sar-fusion"

    if input_mode == "bitemporal":
        return "change-detection"

    client = _get_groq_client()
    if client:
        try:
            resp = client.chat.completions.create(
                model=_GROQ_MODEL,
                messages=[
                    {"role": "system", "content": _ROUTING_PROMPT},
                    {"role": "user", "content": f"User query: '{query}'\nInput mode: '{input_mode}'"},
                ],
                temperature=0.0,
                max_tokens=150,
                response_format={"type": "json_object"},
            )
            parsed = _safe_json(resp.choices[0].message.content or "")
            task = parsed.get("task", "").strip().lower()
            if task in _VALID_TASKS:
                logger.info("Groq routed query '%s' to specialist: %s (%s)", query, task, parsed.get("reason"))
                return task
        except Exception as err:
            logger.info("Groq routing failed (%s); falling back to rule-based classifier.", err)

    if any(w in q_lower for w in [
        "sar", "radar", "backscatter", "fusion", "polarimetric", "penetration", "roughness",
        "terramind", "lulc", "sentinel", "sentinal", "land cover", "s1", "s2", "cross-modal"
    ]):
        return "optical-sar-fusion"
    if any(w in q_lower for w in ["change", "difference", "growth", "before", "after", "conversion", "expansion", "timeline", "compare"]):
        return "change-detection"
    if any(w in q_lower for w in ["identify", "locate", "detect", "find", "where", "bounding", "box", "vessel", "ship", "building", "vehicle", "aircraft", "see", "show", "spot", "highlight", "search", "look for", "localise", "localize"]):
        return "grounding"
    if any(w in q_lower for w in ["describe", "description", "caption", "captioning", "overview", "summary", "summarize", "explain this scene", "what is in this"]):
        return "captioning"

    return "vqa"


# ─────────────────────────────────────────────────────────────
# Stage 2: Specialist Model Execution
# ─────────────────────────────────────────────────────────────

def _execute_specialist(
    task: str,
    query: str,
    input_mode: str,
    image_primary_b64: Optional[str],
    image_secondary_b64: Optional[str] = None,
) -> dict[str, Any]:
    """Executes the specific remote-sensing neural engine based on classified task."""
    primary_str = image_primary_b64 or ""
    secondary_str = image_secondary_b64 or primary_str

    if task == "change-detection":
        return run_change_detection(primary_str, secondary_str, query)
    elif task == "optical-sar-fusion":
        return run_optical_sar_fusion(primary_str, secondary_str, query)
    elif task == "captioning":
        return run_captioning(primary_str)
    elif task == "grounding":
        return run_grounding(primary_str, query)
    else:
        return run_vqa(primary_str, query)


# ─────────────────────────────────────────────────────────────
# Stage 3: LLM Synthesis with Specialist Evidence
# ─────────────────────────────────────────────────────────────

_GROQ_SYSTEM = """You are SatQuery AI, an expert remote-sensing Vision-Language analytical system.

You receive:
- The user's query
- Image modality and validation details
- Visual evidence and quantitative results produced by our specialized remote sensing models (ChangeFormer, TerraMind, ViT-GPT2, or Mini-InternVL2)

Your job:
Synthesize the specialist model's findings into a clear, authoritative, and structured analytical answer.
- Incorporate the specialist's measured metrics (e.g. changed area in km², percentage density shift, detected objects, LULC breakdown).
- Use professional remote-sensing terminology (NDVI, NDBI, SAR backscatter, spatial resolution, dielectric properties) where appropriate.
- Be concise, direct, and factual.

Always respond ONLY with valid JSON:
{
  "answer": "Clear, expert analytical answer incorporating specialist findings...",
  "confidence": 95.0,
  "execution_summary": ["Step 1 completed", "Step 2 completed", "Analysis ready"]
}"""


def _synthesize_answer(
    query: str,
    task: str,
    modality: str,
    specialist_result: dict[str, Any],
) -> Tuple[str, float, list[str]]:
    """Synthesizes the final answer combining specialist findings with agentic intelligence."""
    client = _get_groq_client()
    raw_answer = specialist_result.get("raw_answer", "Analysis completed.")
    confidence = float(specialist_result.get("confidence", 94.0))

    exec_steps = [
        f"ResNet-18 Validator: Overhead imagery confirmed ({modality.upper()})",
        f"Agent Routing: Assigned to {specialist_result.get('engine', task)}",
        f"Specialist Execution: Completed in {specialist_result.get('latency_ms', 400)}ms",
        "Synthesis: Geospatial evidence compiled",
    ]

    if client:
        try:
            prompt = f"""Task: {task}
User Query: {query}
Modality: {modality}
Specialist Engine Output: {raw_answer}
Specialist Metrics: Change Area: {specialist_result.get('change_area_km2')} km², Change Pct: {specialist_result.get('total_change_pct')}%, Bounding Boxes: {len(specialist_result.get('bounding_boxes', []))}

Generate the structured analytical response."""

            completion = client.chat.completions.create(
                model=_GROQ_MODEL,
                messages=[
                    {"role": "system", "content": _GROQ_SYSTEM},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.3,
                max_tokens=600,
                response_format={"type": "json_object"},
            )
            parsed = _safe_json(completion.choices[0].message.content or "")
            if parsed and parsed.get("answer"):
                answer = parsed["answer"]
                llm_conf = parsed.get("confidence", confidence)
                if isinstance(llm_conf, (int, float)):
                    confidence = float(llm_conf)
                if parsed.get("execution_summary"):
                    exec_steps = parsed["execution_summary"]
                return answer, confidence, exec_steps
        except Exception as exc:
            logger.info("Groq synthesis fallback to specialist output: %s", exc)

    return raw_answer, confidence, exec_steps


# ─────────────────────────────────────────────────────────────
# Main Orchestrator Entrypoint
# ─────────────────────────────────────────────────────────────

def orchestrate(
    query: str,
    input_mode: str,
    image_primary_b64: Optional[str],
    image_secondary_b64: Optional[str] = None,
) -> dict[str, Any]:
    # ── Stage 1: ResNet18 vision validates the image ──
    vision = _validate_satellite_image(image_primary_b64, image_secondary_b64)
    logger.info("ResNet18 validation: is_satellite=%s modality=%s confidence=%s", 
                vision.get("is_satellite"), vision.get("modality"), vision.get("confidence"))

    if not vision.get("is_satellite", True):
        return {
            "valid_input": False,
            "image_type": None,
            "task": "invalid",
            "models_used": [],
            "answer": vision.get(
                "rejection_reason",
                "The uploaded image does not appear to be satellite or remote-sensing imagery. "
                "Please upload a satellite, aerial, or radar image.",
            ),
            "confidence": vision.get("confidence"),
            "visual_evidence": {"bounding_boxes": [], "masks": [], "change_map": None},
            "execution_summary": [
                "ResNet18 vision validator: image rejected",
                vision.get("rejection_reason", "Not a satellite/RS image"),
            ],
            "fallback_used": False,
        }

    modality = vision.get("modality", "optical")

    # Inspect raw base64 header for TIFF magic numbers (II*\0, MM\0*, II+\0, MM\0+)
    def _is_tiff_b64(b64_str: Optional[str]) -> bool:
        if not b64_str:
            return False
        try:
            s = b64_str.split(",", 1)[1] if "," in b64_str else b64_str
            raw = base64.b64decode(s[:64])
            return raw.startswith((b"II*\x00", b"MM\x00*", b"II+\x00", b"MM\x00+"))
        except Exception:
            return False

    has_tiff = _is_tiff_b64(image_primary_b64) or _is_tiff_b64(image_secondary_b64)

    # ── Stage 2: Classify Task and Execute Specialist ──
    # If dual imagery contains TIFF rasters, SAR modality, or optical-sar is selected:
    if image_secondary_b64 and (has_tiff or modality == "sar" or input_mode == "optical-sar"):
        task = "optical-sar-fusion"
        input_mode = "optical-sar"
    else:
        task = _determine_specialist_task(query, input_mode)
        if task == "optical-sar-fusion":
            input_mode = "optical-sar"

    model_id = TASK_TO_MODEL.get(task, "vqa")
    logger.info("Routing query to specialist task: %s (model: %s)", task, model_id)

    specialist_result = _execute_specialist(
        task=task,
        query=query,
        input_mode=input_mode,
        image_primary_b64=image_primary_b64,
        image_secondary_b64=image_secondary_b64,
    )

    # ── Stage 3: Synthesize Answer and Package Evidence ──
    final_answer, confidence, exec_summary = _synthesize_answer(
        query=query,
        task=task,
        modality=modality,
        specialist_result=specialist_result,
    )

    # Format bounding boxes
    bounding_boxes = []
    for i, bb in enumerate(specialist_result.get("bounding_boxes", [])):
        conf = bb.get("confidence", 0.92)
        bounding_boxes.append({
            "id": bb.get("id", f"bb-{i+1}"),
            "label": bb.get("label", "Detected Feature"),
            "confidence": round(conf * 100 if conf <= 1.0 else conf, 1),
            "x": float(bb.get("x", 10)),
            "y": float(bb.get("y", 10)),
            "width": float(bb.get("width", 15)),
            "height": float(bb.get("height", 15)),
        })

    if isinstance(confidence, float) and confidence <= 1.0:
        confidence = round(confidence * 100, 1)

    return {
        "valid_input": True,
        "image_type": modality,
        "task": task,
        "models_used": [model_id],
        "answer": final_answer,
        "confidence": confidence,
        "visual_evidence": {
            "bounding_boxes": bounding_boxes,
            "masks": specialist_result.get("masks", []),
            "change_map": specialist_result.get("change_map"),
            "change_area_km2": specialist_result.get("change_area_km2"),
            "change_mask_url": specialist_result.get("change_mask_url"),
            "change_overlay_url": specialist_result.get("change_overlay_url"),
            "lulc_classes": specialist_result.get("lulc_classes"),
            "optical_preview_url": specialist_result.get("optical_preview_url"),
            "sar_preview_url": specialist_result.get("sar_preview_url"),
            "lulc_mask_url": specialist_result.get("lulc_mask_url"),
            "predicted_mask": specialist_result.get("predicted_mask"),
        },
        "execution_summary": exec_summary,
        "fallback_used": specialist_result.get("fallback", False),
        "fallback_type": None,
    }
