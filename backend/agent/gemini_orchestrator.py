"""
Gemini AI Orchestrator for SatQuery AI — SIH26167
=====================================================
Gemini acts as the CONTROLLER, not the primary analyst.

Responsibilities:
  1. Validate whether the uploaded image is a satellite/RS image.
  2. Identify image modality (optical, SAR, multispectral, unknown).
  3. Classify the task from the user's natural-language query.
  4. Route to the correct specialist model from the predefined registry.
  5. Receive the specialist model's output (authoritative — never override).
  6. Generate a natural-language explanation of the specialist result.
  7. Return a structured JSON response.

IMPORTANT:
  - Gemini NEVER replaces or contradicts specialist model outputs.
  - Gemini NEVER fabricates bounding boxes, masks, change maps, or measurements.
  - All secrets are kept server-side; the API key is never returned to the client.
"""
from __future__ import annotations

import os
import json
import base64
import logging
from typing import Any, Optional

import google.generativeai as genai
from dotenv import load_dotenv

from models.registry import REGISTRY, TASK_TO_MODEL, get_model

load_dotenv()

logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────────────────────
# Configure Gemini — key never leaves the server
# ─────────────────────────────────────────────────────────────

_API_KEY = os.getenv("GEMINI_API_KEY")
if not _API_KEY:
    raise RuntimeError("GEMINI_API_KEY not set in environment")

genai.configure(api_key=_API_KEY)
_MODEL = genai.GenerativeModel("gemini-2.0-flash")

# ─────────────────────────────────────────────────────────────
# Supported task labels (must match registry keys)
# ─────────────────────────────────────────────────────────────
_VALID_TASKS = list(TASK_TO_MODEL.keys())  # ["vqa","grounding","change-detection",...]


# ─────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────

def _image_part(b64: str, mime: str = "image/jpeg") -> dict:
    """Build a Gemini inline_data image part from a base64 string."""
    return {
        "inline_data": {
            "mime_type": mime,
            "data": b64,
        }
    }


def _safe_json(text: str) -> dict:
    """
    Extract JSON from Gemini response text.
    Strips markdown fences if present.
    """
    text = text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        text = "\n".join(lines[1:-1]) if len(lines) > 2 else text
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Fallback: try to find the first {...} block
        start = text.find("{")
        end = text.rfind("}") + 1
        if start != -1 and end > start:
            try:
                return json.loads(text[start:end])
            except json.JSONDecodeError:
                pass
    return {}


# ─────────────────────────────────────────────────────────────
# Step 1 — Validate image + classify task
# ─────────────────────────────────────────────────────────────

_VALIDATION_PROMPT = """You are the AI controller for SatQuery AI, a satellite remote-sensing analysis platform.

Your job in this step:
1. Determine whether the provided image(s) appear to be satellite or remote-sensing imagery.
   Valid types: aerial/satellite optical, SAR radar, multispectral, hyperspectral, thermal IR.
   Invalid types: selfies, general photographs, memes, screenshots, documents, text-only images, random images.

2. If valid, identify the image modality: "optical", "sar", "multispectral", or "unknown".

3. Classify the user's query into exactly one of these tasks:
   - "vqa"              → visual question answering about the scene
   - "grounding"        → locate / highlight / find objects (bounding boxes)
   - "change-detection" → detect changes between two images / over time
   - "optical-sar-fusion" → analysis that requires combining optical and SAR images
   - "captioning"       → describe / caption the satellite scene

4. Check input compatibility:
   - "change-detection" requires two images (before/after).
   - "optical-sar-fusion" requires one optical + one SAR image.
   - If the required inputs are missing, set compatible=false and explain why.

User query: "{query}"
Input mode: "{input_mode}"   (single | bitemporal | optical-sar)

Respond with ONLY valid JSON — no markdown, no explanation outside JSON:
{{
  "valid_input": true | false,
  "rejection_reason": "string or null",
  "image_modality": "optical" | "sar" | "multispectral" | "unknown" | null,
  "task": "vqa" | "grounding" | "change-detection" | "optical-sar-fusion" | "captioning" | "invalid",
  "task_confidence": 0.0-1.0,
  "compatible": true | false,
  "compatibility_note": "string or null"
}}"""


def validate_and_classify(
    query: str,
    input_mode: str,
    image_b64_primary: Optional[str],
    image_b64_secondary: Optional[str] = None,
) -> dict[str, Any]:
    """
    Step 1: Send image(s) to Gemini for validation + task classification.
    Returns a dict with validation and classification fields.
    """
    prompt = _VALIDATION_PROMPT.format(query=query, input_mode=input_mode)

    parts: list[Any] = [prompt]
    if image_b64_primary:
        parts.append(_image_part(image_b64_primary))
    if image_b64_secondary:
        parts.append(_image_part(image_b64_secondary))

    try:
        response = _MODEL.generate_content(parts)
        result = _safe_json(response.text)
    except Exception as exc:
        logger.error("Gemini validation failed: %s", exc)
        return {
            "valid_input": False,
            "rejection_reason": "AI validation service temporarily unavailable.",
            "image_modality": None,
            "task": "invalid",
            "task_confidence": 0.0,
            "compatible": False,
            "compatibility_note": None,
        }

    # Ensure task is from the allowed registry
    if result.get("task") not in _VALID_TASKS + ["invalid"]:
        result["task"] = "invalid"

    return result


# ─────────────────────────────────────────────────────────────
# Step 2 — Generate explanation of specialist model output
# ─────────────────────────────────────────────────────────────

_EXPLANATION_PROMPT = """You are the AI controller for SatQuery AI.

A specialist remote-sensing model has produced the following output.
Your role is to explain this result in clear, accurate natural language.

STRICT RULES:
- You MUST NOT override, modify, contradict, or fabricate specialist model outputs.
- If the model reports a fallback (stub / not connected), clearly state that to the user.
- If confidence is 0.0 or the model used a fallback, label your explanation as a general interpretation — NOT a verified detection.
- Preserve all numbers, counts, and measurements exactly as reported by the specialist model.
- Do NOT invent bounding boxes, masks, measurements, or change percentages.

User query: "{query}"
Task type: "{task}"
Specialist model used: "{model_name}"
Specialist model output:
{specialist_output}

Respond with ONLY valid JSON:
{{
  "answer": "Your natural-language explanation here.",
  "fallback_used": true | false,
  "fallback_type": "stub" | "general_interpretation" | null
}}"""


def generate_explanation(
    query: str,
    task: str,
    model_name: str,
    specialist_output: dict[str, Any],
) -> dict[str, Any]:
    """
    Step 2: Ask Gemini to generate a natural-language explanation of the specialist output.
    Gemini must NOT override the specialist result.
    """
    prompt = _EXPLANATION_PROMPT.format(
        query=query,
        task=task,
        model_name=model_name,
        specialist_output=json.dumps(specialist_output, indent=2),
    )

    try:
        response = _MODEL.generate_content([prompt])
        result = _safe_json(response.text)
    except Exception as exc:
        logger.error("Gemini explanation failed: %s", exc)
        return {
            "answer": "Analysis complete. The specialist model has processed your request. "
                      "AI explanation is temporarily unavailable.",
            "fallback_used": specialist_output.get("fallback", True),
            "fallback_type": "stub" if specialist_output.get("fallback") else None,
        }

    return result


# ─────────────────────────────────────────────────────────────
# Main orchestration entry point
# ─────────────────────────────────────────────────────────────

def orchestrate(
    query: str,
    input_mode: str,
    image_primary_b64: Optional[str],
    image_secondary_b64: Optional[str] = None,
) -> dict[str, Any]:
    """
    Full Gemini orchestration pipeline.
    Returns a structured response safe to return to the frontend.
    """
    execution_summary: list[str] = ["Input received by orchestrator"]

    # ── Step 1: Validate + classify ──────────────────────────
    validation = validate_and_classify(
        query=query,
        input_mode=input_mode,
        image_b64_primary=image_primary_b64,
        image_b64_secondary=image_secondary_b64,
    )
    execution_summary.append("Image validation completed by Gemini controller")

    # ── Invalid input ────────────────────────────────────────
    if not validation.get("valid_input", False):
        return {
            "valid_input": False,
            "image_type": None,
            "task": "invalid",
            "models_used": [],
            "answer": validation.get(
                "rejection_reason",
                "The uploaded image does not appear to be a satellite or remote-sensing image. "
                "Please upload a supported satellite image.",
            ),
            "confidence": None,
            "visual_evidence": {"bounding_boxes": [], "masks": [], "change_map": None},
            "execution_summary": execution_summary + ["Input rejected — not a satellite/RS image"],
            "fallback_used": False,
        }

    task = validation.get("task", "vqa")
    modality = validation.get("image_modality", "unknown")
    execution_summary.append(f"Task classified as: {task}")

    # ── Compatibility check ──────────────────────────────────
    if not validation.get("compatible", True):
        return {
            "valid_input": True,
            "image_type": modality,
            "task": task,
            "models_used": [],
            "answer": validation.get(
                "compatibility_note",
                "The input configuration is not compatible with the requested task.",
            ),
            "confidence": None,
            "visual_evidence": {"bounding_boxes": [], "masks": [], "change_map": None},
            "execution_summary": execution_summary + ["Task incompatible with provided inputs"],
            "fallback_used": False,
        }

    # ── Route to specialist model ────────────────────────────
    model_id = TASK_TO_MODEL.get(task, "vqa")
    model_meta = get_model(model_id)
    if not model_meta:
        return {
            "valid_input": True,
            "image_type": modality,
            "task": task,
            "models_used": [],
            "answer": "No specialist model is registered for the requested task.",
            "confidence": None,
            "visual_evidence": {"bounding_boxes": [], "masks": [], "change_map": None},
            "execution_summary": execution_summary + [f"No model found for task: {task}"],
            "fallback_used": True,
        }

    execution_summary.append(f"Specialist model selected: {model_meta['name']}")

    # ── Run specialist model ─────────────────────────────────
    from models.specialists import (
        run_vqa, run_grounding, run_change_detection,
        run_optical_sar_fusion, run_captioning,
    )

    specialist_output: dict[str, Any] = {}
    try:
        if task == "vqa":
            specialist_output = run_vqa(image_primary_b64 or "", query)
        elif task == "grounding":
            specialist_output = run_grounding(image_primary_b64 or "", query)
        elif task == "change-detection":
            specialist_output = run_change_detection(
                image_primary_b64 or "",
                image_secondary_b64 or "",
                query,
            )
        elif task == "optical-sar-fusion":
            specialist_output = run_optical_sar_fusion(
                image_primary_b64 or "",
                image_secondary_b64 or "",
                query,
            )
        elif task == "captioning":
            specialist_output = run_captioning(image_primary_b64 or "")
        execution_summary.append(f"Specialist model inference completed ({model_meta['name']})")
    except Exception as exc:
        logger.error("Specialist model error: %s", exc)
        specialist_output = {
            "model": model_id,
            "raw_answer": "Specialist model encountered an error.",
            "confidence": 0.0,
            "supported": False,
            "fallback": True,
            "bounding_boxes": [],
            "masks": [],
            "change_map": None,
        }
        execution_summary.append("Specialist model error — fallback active")

    # ── Step 2: Gemini generates explanation ─────────────────
    explanation = generate_explanation(
        query=query,
        task=task,
        model_name=model_meta["name"],
        specialist_output=specialist_output,
    )
    execution_summary.append("Gemini explanation generated")

    # ── Assemble final response ──────────────────────────────
    confidence_raw = specialist_output.get("confidence", 0.0)
    # Normalise to 0-100 if it's 0-1
    confidence = round(confidence_raw * 100, 1) if confidence_raw <= 1.0 else confidence_raw

    visual_evidence = {
        "bounding_boxes": specialist_output.get("bounding_boxes", []),
        "masks": specialist_output.get("masks", []),
        "change_map": specialist_output.get("change_map", None),
        "change_area_km2": specialist_output.get("change_area_km2", None),
        "total_change_pct": specialist_output.get("total_change_pct", None),
    }

    return {
        "valid_input": True,
        "image_type": modality,
        "task": task,
        "models_used": [model_id],
        "answer": explanation.get("answer", specialist_output.get("raw_answer", "")),
        "confidence": confidence,
        "visual_evidence": visual_evidence,
        "execution_summary": execution_summary,
        "fallback_used": explanation.get("fallback_used", specialist_output.get("fallback", False)),
        "fallback_type": explanation.get("fallback_type", None),
        # Raw specialist output preserved for auditing (never modify this)
        "_specialist_raw": specialist_output.get("raw_answer", ""),
    }
