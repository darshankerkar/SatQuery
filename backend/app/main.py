"""
SatQuery AI — FastAPI Backend
SIH26167: Interactive Vision-Language Assistant for Multimodal Remote Sensing Image Analysis

Architecture:
  React → FastAPI → (ResNet18 Validator) → (Groq NLP routes + answers) → FastAPI → React

Security:
  - Groq API key is stored only in .env, never returned to client.
  - All AI calls happen server-side.
  - Error messages never expose credentials.
"""
from __future__ import annotations

import base64
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Preload ResNet18 classifier during startup for fast inferences
    logger.info("Initializing SatQuery AI backend...")
    try:
        from agent.resnet_validator import ResNet18Validator
        ResNet18Validator.get_instance()
        logger.info("ResNet18 classifier preloaded successfully.")
    except Exception as exc:
        logger.error("Failed to preload ResNet18 model: %s", exc)
    yield
    logger.info("Shutting down SatQuery AI backend...")


app = FastAPI(
    title="SatQuery AI",
    description="SIH26167 — Interactive Vision-Language Assistant for Multimodal Remote Sensing Image Analysis",
    version="0.2.0",
    lifespan=lifespan,
)

# ── CORS — allow Next.js dev server ──────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Health check ─────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"message": "SatQuery AI backend is running.", "version": "0.2.0"}


@app.get("/api/health")
def health():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}


# ── Model registry endpoint ───────────────────────────────────────────────────

@app.get("/api/models")
def list_models():
    from models.registry import list_models as _list
    return {"models": _list()}


# ── Main analysis endpoint ────────────────────────────────────────────────────

@app.post("/api/analyze")
async def analyze(
    query: str = Form(...),
    input_mode: str = Form(...),          # "single" | "bitemporal" | "optical-sar"
    image_primary: UploadFile = File(...),
    image_secondary: Optional[UploadFile] = File(None),
):
    """
    Main orchestration endpoint.

    Accepts:
      - query           (text)
      - input_mode      (single | bitemporal | optical-sar)
      - image_primary   (the main / T1 / optical image)
      - image_secondary (optional T2 / SAR image)

    Returns:
      Structured analysis result from ResNet18 validator + Groq specialist models.
      Never returns any secrets.
    """
    # ── Read and base64-encode uploaded images ────────────────
    try:
        primary_bytes = await image_primary.read()
        primary_b64 = base64.b64encode(primary_bytes).decode("utf-8")
    except Exception:
        raise HTTPException(status_code=400, detail="Failed to read the primary image.")

    secondary_b64: Optional[str] = None
    if image_secondary and image_secondary.filename:
        try:
            sec_bytes = await image_secondary.read()
            secondary_b64 = base64.b64encode(sec_bytes).decode("utf-8")
        except Exception:
            raise HTTPException(status_code=400, detail="Failed to read the secondary image.")

    # ── Validate query ────────────────────────────────────────
    query = query.strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query must not be empty.")

    if input_mode not in ("single", "bitemporal", "optical-sar"):
        raise HTTPException(status_code=400, detail="Invalid input_mode.")

    # ── Run ResNet18 + Groq orchestration ─────────────────────
    logger.info("Analyze request | mode=%s | query=%s", input_mode, query[:80])
    try:
        from agent.gemini_orchestrator import orchestrate
        result = orchestrate(
            query=query,
            input_mode=input_mode,
            image_primary_b64=primary_b64,
            image_secondary_b64=secondary_b64,
        )
    except Exception as exc:
        logger.error("Orchestration error: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Analysis service encountered an error. Please try again.",
        )

    # ── Attach metadata for frontend ──────────────────────────
    result["id"] = str(uuid.uuid4())
    result["query"] = query
    result["input_mode"] = input_mode
    result["created_at"] = datetime.now(timezone.utc).isoformat()

    # Safety: never return internal secrets
    result.pop("_api_key", None)

    return result
