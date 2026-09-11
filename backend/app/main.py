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
import io
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional
from contextlib import asynccontextmanager

from PIL import Image
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def generate_thumbnail_data_url(b64_str: Optional[str], max_dimension: int = 256) -> Optional[str]:
    """Generate a valid, compact JPEG base64 data URL for history thumbnail storage."""
    if not b64_str:
        return None
    try:
        raw = base64.b64decode(b64_str)
        img = Image.open(io.BytesIO(raw))
        
        # Handle 16-bit JP2 / GeoTIFF single band modes before thumbnail generation
        if img.mode in ("I;16", "I", "F", "I;16L", "I;16B"):
            import numpy as np
            arr = np.array(img, dtype=np.float32)
            p2, p98 = np.percentile(arr, (2, 98))
            if p98 > p2:
                norm = np.clip((arr - p2) / (p98 - p2) * 255.0, 0, 255).astype(np.uint8)
            else:
                norm = np.clip(arr, 0, 255).astype(np.uint8)
            img = Image.fromarray(norm)

        img.thumbnail((max_dimension, max_dimension), Image.Resampling.LANCZOS)
        if img.mode != "RGB":
            img = img.convert("RGB")
            
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=75)
        thumb_b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
        return f"data:image/jpeg;base64,{thumb_b64}"
    except Exception as exc:
        logger.warning("Failed to generate image thumbnail: %s", exc)
        return f"data:image/jpeg;base64,{b64_str}"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQLite user database and demo accounts
    logger.info("Initializing SatQuery AI backend...")
    try:
        from app.auth import init_db
        init_db()
        logger.info("Authentication database initialized.")
    except Exception as exc:
        logger.error("Failed to initialize auth database: %s", exc)

    # Preload ResNet18 classifier during startup for fast inferences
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
        "http://127.0.0.1:3001",
        "http://localhost:3002",
        "http://127.0.0.1:3002",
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


# ── Authentication & Admin Endpoints ──────────────────────────────────────────

from app.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    UserResponse,
    TokenResponse,
    HistoryItemResponse,
    AdminOverviewResponse,
    AdminUserListItem,
    create_user,
    get_user_by_email_or_username,
    verify_password,
    create_access_token,
    get_current_active_user,
    get_current_admin_user,
    get_optional_current_user,
    save_analysis_record,
    get_user_history,
    get_analysis_by_id,
    delete_analysis_record,
    get_admin_overview,
    get_admin_users_list,
    toggle_user_active_status,
    get_admin_recent_uploads,
    log_activity,
)
from fastapi import Depends


@app.post("/api/auth/register", response_model=TokenResponse)
def register(payload: UserRegisterRequest):
    """Register a new user account and return JWT access token."""
    if not payload.email or "@" not in payload.email:
        raise HTTPException(status_code=400, detail="A valid email address is required.")
    if not payload.username or len(payload.username.strip()) < 3:
        raise HTTPException(status_code=400, detail="Username must be at least 3 characters long.")
    if not payload.password or len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long.")

    user = create_user(
        email=payload.email,
        username=payload.username,
        plain_password=payload.password,
        full_name=payload.full_name,
        role=payload.role or "user",
    )

    token = create_access_token(data={
        "sub": user["id"],
        "email": user["email"],
        "username": user["username"],
        "role": user["role"],
    })

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: UserLoginRequest):
    """Authenticate user with email or username and password, returning a JWT token."""
    identifier = payload.get_login_identifier().strip()
    if not identifier or not payload.password:
        raise HTTPException(status_code=400, detail="Email/username and password are required.")


    user = get_user_by_email_or_username(identifier)
    if not user or not verify_password(payload.password, user["hashed_password"]):
        raise HTTPException(
            status_code=401,
            detail="Invalid email/username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user["is_active"]:
        raise HTTPException(status_code=403, detail="User account is deactivated.")

    token = create_access_token(data={
        "sub": user["id"],
        "email": user["email"],
        "username": user["username"],
        "role": user["role"],
    })

    log_activity(
        action="USER_LOGIN",
        details=f"User '{user['username']}' logged in successfully.",
        user_id=user["id"],
        username=user["username"],
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "email": user["email"],
            "username": user["username"],
            "full_name": user["full_name"],
            "role": user["role"],
            "is_active": bool(user["is_active"]),
            "created_at": user["created_at"],
        },
    }


@app.get("/api/auth/me", response_model=UserResponse)
def get_me(current_user: dict = Depends(get_current_active_user)):
    """Retrieve profile of the currently authenticated user."""
    return {
        "id": current_user["id"],
        "email": current_user["email"],
        "username": current_user["username"],
        "full_name": current_user["full_name"],
        "role": current_user["role"],
        "is_active": bool(current_user["is_active"]),
        "created_at": current_user["created_at"],
    }


@app.get("/api/auth/admin-check")
def admin_check(admin_user: dict = Depends(get_current_admin_user)):
    """Protected endpoint validating administrator role privileges."""
    return {
        "status": "authorized",
        "message": f"Administrator clearance verified for {admin_user['username']}.",
        "role": admin_user["role"],
    }


@app.post("/api/auth/logout")
def logout():
    """Stateless logout acknowledgement."""
    return {"message": "Session successfully terminated."}


# ── Persistent User History Endpoints ────────────────────────────────────────

@app.get("/api/history", response_model=list[HistoryItemResponse])
def get_history(
    current_user: dict = Depends(get_current_active_user),
    limit: int = 50,
):
    """Retrieve persistent analysis history belonging exclusively to current user."""
    return get_user_history(user_id=current_user["id"], limit=limit)


@app.get("/api/history/{analysis_id}", response_model=HistoryItemResponse)
def get_single_history(
    analysis_id: str,
    current_user: dict = Depends(get_current_active_user),
):
    """Retrieve a single historical analysis."""
    record = get_analysis_by_id(analysis_id)
    if not record:
        raise HTTPException(status_code=404, detail="Analysis record not found.")

    if record["user_id"] != current_user["id"] and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Access forbidden to this analysis record.")

    return record


@app.delete("/api/history/{analysis_id}")
def delete_history_item(
    analysis_id: str,
    current_user: dict = Depends(get_current_active_user),
):
    """Delete an analysis record belonging to the user."""
    is_admin = current_user.get("role") == "admin"
    deleted = delete_analysis_record(analysis_id=analysis_id, user_id=current_user["id"], is_admin=is_admin)
    if not deleted:
        raise HTTPException(status_code=404, detail="Analysis record not found or unauthorized.")

    log_activity(
        action="ANALYSIS_DELETED",
        details=f"Analysis {analysis_id} deleted by user {current_user['username']}.",
        user_id=current_user["id"],
        username=current_user["username"],
    )
    return {"status": "deleted", "id": analysis_id}


# ── Admin Dashboard Endpoints (Protected by get_current_admin_user) ──────────

@app.get("/api/admin/overview", response_model=AdminOverviewResponse)
def admin_overview(admin_user: dict = Depends(get_current_admin_user)):
    """Retrieve real-time aggregate platform statistics, recent activity, and analyses."""
    return get_admin_overview()


@app.get("/api/admin/users", response_model=list[AdminUserListItem])
def admin_users_list(admin_user: dict = Depends(get_current_admin_user)):
    """Retrieve all users list with activity statistics (passwords/hashes excluded)."""
    return get_admin_users_list()


@app.post("/api/admin/users/{user_id}/toggle-status")
def admin_toggle_user(user_id: str, admin_user: dict = Depends(get_current_admin_user)):
    """Activate or deactivate a user account."""
    if user_id == admin_user["id"]:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own administrator account.")
    return toggle_user_active_status(user_id)


@app.post("/api/admin/users/create", response_model=UserResponse)
def admin_create_user(payload: UserRegisterRequest, admin_user: dict = Depends(get_current_admin_user)):
    """Allow administrators to register new users directly with custom roles and credentials."""
    if not payload.email or "@" not in payload.email:
        raise HTTPException(status_code=400, detail="A valid email address is required.")
    if not payload.username or len(payload.username.strip()) < 3:
        raise HTTPException(status_code=400, detail="Username must be at least 3 characters long.")
    if not payload.password or len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long.")

    user = create_user(
        email=payload.email,
        username=payload.username,
        plain_password=payload.password,
        full_name=payload.full_name,
        role=payload.role or "user",
    )

    log_activity(
        action="ADMIN_USER_CREATED",
        details=f"Admin '{admin_user['username']}' registered new account '{user['username']}' ({user['role']}).",
        user_id=admin_user["id"],
        username=admin_user["username"],
    )

    return user


@app.get("/api/admin/recent-uploads")
def admin_recent_uploads(limit: int = 20, admin_user: dict = Depends(get_current_admin_user)):
    """Retrieve recently uploaded satellite imagery thumbnails with user attribution."""
    return get_admin_recent_uploads(limit=limit)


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
    current_user: Optional[dict] = Depends(get_optional_current_user),
):
    """
    Main orchestration endpoint.
    Automatically determines specialist model routing via ResNet-18 validator + Groq NLP agent.
    Persists analysis record into user history if authenticated.
    """
    # ── Read and base64-encode uploaded images ────────────────
    try:
        primary_bytes = await image_primary.read()
        primary_b64 = base64.b64encode(primary_bytes).decode("utf-8")
    except Exception:
        raise HTTPException(status_code=400, detail="Failed to read the primary image.")

    secondary_b64: Optional[str] = None
    sec_bytes: Optional[bytes] = None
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
    # Inspect filenames, query, and raw binary magic headers for TIFF / GeoTIFF rasters
    pri_fn = (image_primary.filename or "").lower()
    sec_fn = (image_secondary.filename or "").lower() if image_secondary else ""
    q_low = query.lower()

    def _is_tiff_bytes(b: bytes, fn: str) -> bool:
        if not b:
            return False
        # Little-endian TIFF ('II*\0'), Big-endian TIFF ('MM\0*'), BigTIFF ('II+\0', 'MM\0+')
        if b.startswith((b"II*\x00", b"MM\x00*", b"II+\x00", b"MM\x00+")):
            return True
        if any(fn.endswith(ext) for ext in [".tif", ".tiff", ".jp2", ".geotiff"]):
            return True
        return False

    pri_is_tiff = _is_tiff_bytes(primary_bytes, pri_fn)
    sec_is_tiff = _is_tiff_bytes(sec_bytes, sec_fn) if sec_bytes else False

    # Whenever dual imagery is uploaded and contains TIF files, Sentinel/SAR indicators, or explicit optical-sar:
    if image_secondary and (
        input_mode == "optical-sar"
        or pri_is_tiff
        or sec_is_tiff
        or any(w in pri_fn or w in sec_fn for w in ["s1", "s2", "sentinel", "sar", "grd", "l2a", "tif", "tiff"])
        or any(w in q_low for w in ["sentinel", "sentinal", "terramind", "sar", "radar", "backscatter", "lulc", "s1", "s2"])
    ):
        input_mode = "optical-sar"
    elif pri_is_tiff and any(w in q_low or w in pri_fn for w in ["sentinel", "sentinal", "terramind", "sar", "radar", "s1", "s2", "lulc", "fusion", "land cover"]):
        input_mode = "optical-sar"

    logger.info("Analyze request | mode=%s | query=%s", input_mode, query[:80])
    try:
        from agent.gemini_orchestrator import orchestrate
        result = orchestrate(
            query=query,
            input_mode=input_mode,
            image_primary_b64=primary_b64,
            image_secondary_b64=secondary_b64,
        )
        # Preserve detected task mode for frontend rendering
        if result.get("task") == "optical-sar-fusion":
            input_mode = "optical-sar"
    except Exception as exc:
        logger.error("Orchestration error: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Analysis service encountered an error. Please try again.",
        )

    # ── Attach metadata for frontend ──────────────────────────
    analysis_id = str(uuid.uuid4())
    result["id"] = analysis_id
    result["query"] = query
    result["input_mode"] = input_mode
    now_iso = datetime.now(timezone.utc).isoformat()
    result["created_at"] = now_iso

    # Create lightweight thumbnail preview data URLs for history catalog
    primary_thumb = generate_thumbnail_data_url(primary_b64)
    secondary_thumb = generate_thumbnail_data_url(secondary_b64)

    # Persist to database if authenticated (or fallback to analyst user for demo continuity)
    user_id = current_user["id"] if current_user else None
    if not user_id:
        # Fallback: attribute to analyst account if guest
        analyst_acc = get_user_by_email_or_username("analyst")
        if analyst_acc:
            user_id = analyst_acc["id"]

    if user_id:
        try:
            summary_text = result.get("summary") or result.get("answer", "")
            findings_list = result.get("findings") or ([result.get("answer")] if result.get("answer") else [])
            visual_ev = result.get("visual_evidence") or {}
            metrics_dict = result.get("metrics") or {
                "change_area_km2": visual_ev.get("change_area_km2"),
                "total_change_pct": visual_ev.get("total_change_pct"),
            }

            save_analysis_record(
                analysis_id=analysis_id,
                user_id=user_id,
                query=query,
                input_mode=input_mode,
                task=result.get("task", "vqa"),
                summary=summary_text,
                findings=findings_list,
                models_used=result.get("models_used", []),
                confidence=result.get("confidence", 0.95),
                execution_summary=result.get("execution_summary", []),
                visual_evidence=visual_ev,
                metrics=metrics_dict,
                primary_image_thumb=primary_thumb,
                secondary_image_thumb=secondary_thumb,
            )
            log_activity(
                action="ANALYSIS_EXECUTE",
                details=f"Analysis executed for task '{result.get('task')}' with query: \"{query[:50]}\"",
                user_id=user_id,
                username=current_user["username"] if current_user else "analyst",
            )
            logger.info("Saved analysis record %s for user %s", analysis_id, user_id)
        except Exception as e:
            logger.error("Failed to save analysis record to database: %s", e, exc_info=True)

    # Safety: never return internal secrets
    result.pop("_api_key", None)

    return result


# ─────────────────────────────────────────────────────────────
# Bhuvan / NRSC Historical Earth Observation Endpoints
# ─────────────────────────────────────────────────────────────
@app.get("/api/bhuvan/historical-imagery")
async def get_bhuvan_historical_imagery(query: str = "Mumbai Metropolitan Region"):
    """
    Search Bhuvan / NRSC satellite data source for historical scenes (5 epochs)
    for the exact same geographic Area of Interest (AOI).
    """
    from app.bhuvan_service import search_bhuvan_historical_scenes
    try:
        data = search_bhuvan_historical_scenes(query)
        return data
    except Exception as exc:
        logger.error("Bhuvan historical imagery search failed: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


