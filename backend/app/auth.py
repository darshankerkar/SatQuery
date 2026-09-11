"""
SatQuery AI — Authentication & Security & Persistence Subsystem
SIH26167: Interactive Vision-Language Assistant for Multimodal Remote Sensing Image Analysis

Features:
  - JWT Token generation and cryptographic verification (HS256)
  - Bcrypt password hashing and salting (no plaintext storage)
  - Role-based authorization: standard 'user' vs privileged 'admin'
  - Embedded persistent SQLite storage:
      * users table (authentication, roles, status)
      * analyses table (user-specific persistent history with visual evidence)
      * activity_logs table (audit trail for admin observability)
  - FastAPI security dependencies for protected routes and admin enforcement
"""
from __future__ import annotations

import json
import logging
import os
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

load_dotenv()

logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────────────────────
# Cryptographic & JWT Configuration
# ─────────────────────────────────────────────────────────────

JWT_SECRET = os.getenv("JWT_SECRET", "satquery-sih26167-jwt-secret-key-2026-prod-grade")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24 * 30  # 30 days persistent session

# Path for SQLite storage
DB_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "satquery_users.db")

http_bearer_scheme = HTTPBearer(auto_error=False)


# ─────────────────────────────────────────────────────────────
# Database Initialization & Helpers
# ─────────────────────────────────────────────────────────────

def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create all required tables (users, analyses, activity_logs) and seed initial accounts."""
    with get_db_connection() as conn:
        cursor = conn.cursor()

        # 1. Users Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                username TEXT UNIQUE NOT NULL,
                hashed_password TEXT NOT NULL,
                full_name TEXT,
                role TEXT NOT NULL DEFAULT 'user',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            )
        """)

        # 2. Analyses Table (Persistent User-Specific Analysis History)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS analyses (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                query TEXT NOT NULL,
                input_mode TEXT NOT NULL,
                task TEXT NOT NULL,
                summary TEXT,
                findings TEXT,
                models_used TEXT,
                confidence REAL,
                execution_summary TEXT,
                visual_evidence TEXT,
                metrics TEXT,
                primary_image_thumb TEXT,
                secondary_image_thumb TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )
        """)

        # 3. Activity Logs Table (Admin Security & Usage Observability)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS activity_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                username TEXT,
                action TEXT NOT NULL,
                details TEXT,
                created_at TEXT NOT NULL
            )
        """)

        conn.commit()

        # Check if users table is empty, seed demo accounts
        cursor.execute("SELECT COUNT(*) as count FROM users")
        count = cursor.fetchone()["count"]
        if count == 0:
            logger.info("Initializing demo user accounts (Admin and Analyst)...")
            now = datetime.now(timezone.utc).isoformat()
            
            admin_id = str(uuid.uuid4())
            admin_pw_hash = hash_password("Admin@SatQuery2026!")
            cursor.execute("""
                INSERT INTO users (id, email, username, hashed_password, full_name, role, is_active, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                admin_id,
                "admin@satquery.ai",
                "admin",
                admin_pw_hash,
                "SatQuery Administrator",
                "admin",
                1,
                now,
            ))

            analyst_id = str(uuid.uuid4())
            analyst_pw_hash = hash_password("Analyst@SatQuery2026!")
            cursor.execute("""
                INSERT INTO users (id, email, username, hashed_password, full_name, role, is_active, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                analyst_id,
                "analyst@satquery.ai",
                "analyst",
                analyst_pw_hash,
                "Geospatial Analyst",
                "user",
                1,
                now,
            ))

            # Seed an initial activity log
            cursor.execute("""
                INSERT INTO activity_logs (id, user_id, username, action, details, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (
                str(uuid.uuid4()),
                admin_id,
                "admin",
                "SYSTEM_INIT",
                "System initialized with default secure Administrator and Analyst accounts.",
                now,
            ))

            conn.commit()
            logger.info("Demo user accounts and initialization log seeded successfully.")


# ─────────────────────────────────────────────────────────────
# Password Hashing Utilities
# ─────────────────────────────────────────────────────────────

def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt with automatic salt generation."""
    pw_bytes = plain_password.encode("utf-8")
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(pw_bytes, salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    try:
        pw_bytes = plain_password.encode("utf-8")
        hash_bytes = hashed_password.encode("utf-8")
        return bcrypt.checkpw(pw_bytes, hash_bytes)
    except Exception as e:
        logger.error("Password verification error: %s", e)
        return False


# ─────────────────────────────────────────────────────────────
# JWT Token Utilities
# ─────────────────────────────────────────────────────────────

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token containing user identity and role."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)

    to_encode.update({"exp": int(expire.timestamp())})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return encoded_jwt


def decode_access_token(token: str) -> Optional[dict]:
    """Decode and cryptographically verify a JWT access token."""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        logger.warning("Access token has expired.")
        return None
    except jwt.InvalidTokenError as e:
        logger.warning("Invalid access token: %s", e)
        return None


# ─────────────────────────────────────────────────────────────
# Pydantic Schemas
# ─────────────────────────────────────────────────────────────

class UserRegisterRequest(BaseModel):
    email: str
    username: str
    password: str
    full_name: Optional[str] = None
    role: Optional[str] = "user"


class UserLoginRequest(BaseModel):
    email_or_username: Optional[str] = None
    identifier: Optional[str] = None
    username: Optional[str] = None
    email: Optional[str] = None
    password: str

    def get_login_identifier(self) -> str:
        return self.email_or_username or self.identifier or self.username or self.email or ""



class UserResponse(BaseModel):
    id: str
    email: str
    username: str
    full_name: Optional[str] = None
    role: str
    is_active: bool
    created_at: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class HistoryItemResponse(BaseModel):
    id: str
    user_id: str
    query: str
    input_mode: str
    task: str
    summary: Optional[str] = None
    findings: List[str] = []
    models_used: List[str] = []
    confidence: Optional[float] = None
    execution_summary: List[str] = []
    visual_evidence: Optional[Dict[str, Any]] = None
    metrics: Optional[Dict[str, Any]] = None
    primary_image_thumb: Optional[str] = None
    secondary_image_thumb: Optional[str] = None
    created_at: str


class AdminOverviewResponse(BaseModel):
    total_users: int
    total_analyses: int
    active_users: int
    task_distribution: Dict[str, int]
    recent_activity: List[Dict[str, Any]]
    recent_analyses: List[Dict[str, Any]]


class AdminUserListItem(BaseModel):
    id: str
    email: str
    username: str
    full_name: Optional[str] = None
    role: str
    is_active: bool
    created_at: str
    analyses_count: int
    last_active: Optional[str] = None


# ─────────────────────────────────────────────────────────────
# Activity Logging
# ─────────────────────────────────────────────────────────────

def log_activity(
    action: str,
    details: str,
    user_id: Optional[str] = None,
    username: Optional[str] = None,
):
    """Record an audit trail log entry for admin observability."""
    now = datetime.now(timezone.utc).isoformat()
    try:
        with get_db_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO activity_logs (id, user_id, username, action, details, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (
                str(uuid.uuid4()),
                user_id,
                username or "System/Guest",
                action,
                details,
                now,
            ))
            conn.commit()
    except Exception as e:
        logger.error("Failed to log activity: %s", e)


# ─────────────────────────────────────────────────────────────
# User Repository Functions
# ─────────────────────────────────────────────────────────────

def get_user_by_id(user_id: str) -> Optional[dict]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
        row = cursor.fetchone()
        return dict(row) if row else None


def get_user_by_email_or_username(identifier: str) -> Optional[dict]:
    identifier_clean = identifier.strip().lower()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT * FROM users 
            WHERE lower(email) = ? OR lower(username) = ?
        """, (identifier_clean, identifier_clean))
        row = cursor.fetchone()
        return dict(row) if row else None


def create_user(
    email: str,
    username: str,
    plain_password: str,
    full_name: Optional[str] = None,
    role: str = "user",
) -> dict:
    email_clean = email.strip().lower()
    username_clean = username.strip()

    if get_user_by_email_or_username(email_clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email or username already exists.",
        )
    if get_user_by_email_or_username(username_clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this username already exists.",
        )

    if role not in ("user", "admin"):
        role = "user"

    user_id = str(uuid.uuid4())
    hashed_pw = hash_password(plain_password)
    now = datetime.now(timezone.utc).isoformat()

    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO users (id, email, username, hashed_password, full_name, role, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            user_id,
            email_clean,
            username_clean,
            hashed_pw,
            full_name or username_clean,
            role,
            1,
            now,
        ))
        conn.commit()

    log_activity(
        action="USER_REGISTERED",
        details=f"New user account '{username_clean}' registered with role [{role}].",
        user_id=user_id,
        username=username_clean,
    )

    return {
        "id": user_id,
        "email": email_clean,
        "username": username_clean,
        "full_name": full_name or username_clean,
        "role": role,
        "is_active": True,
        "created_at": now,
    }


# ─────────────────────────────────────────────────────────────
# Persistent Analysis History Repository
# ─────────────────────────────────────────────────────────────

def save_analysis_record(
    analysis_id: str,
    user_id: str,
    query: str,
    input_mode: str,
    task: str,
    summary: Optional[str],
    findings: List[str],
    models_used: List[str],
    confidence: Optional[float],
    execution_summary: List[str],
    visual_evidence: Dict[str, Any],
    metrics: Dict[str, Any],
    primary_image_thumb: Optional[str] = None,
    secondary_image_thumb: Optional[str] = None,
) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    with get_db_connection() as conn:
        cursor = conn.cursor()

        # Check for immediate duplicate submissions within 15 seconds or matching query
        cursor.execute("""
            SELECT id, created_at FROM analyses 
            WHERE user_id = ? AND query = ?
            ORDER BY created_at DESC LIMIT 1
        """, (user_id, query))
        last_rec = cursor.fetchone()
        if last_rec and last_rec["created_at"]:
            try:
                last_time = datetime.fromisoformat(last_rec["created_at"])
                diff_seconds = (datetime.now(timezone.utc) - last_time).total_seconds()
                if diff_seconds < 15.0:
                    logger.info("Debouncing duplicate analysis save for user %s (diff=%.2fs)", user_id, diff_seconds)
                    existing = get_analysis_by_id(last_rec["id"])
                    if existing:
                        return existing
            except Exception:
                pass

        cursor.execute("""
            INSERT INTO analyses (
                id, user_id, query, input_mode, task, summary, findings,
                models_used, confidence, execution_summary, visual_evidence,
                metrics, primary_image_thumb, secondary_image_thumb, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            analysis_id,
            user_id,
            query,
            input_mode,
            task,
            summary or "",
            json.dumps(findings),
            json.dumps(models_used),
            confidence or 0.95,
            json.dumps(execution_summary),
            json.dumps(visual_evidence),
            json.dumps(metrics),
            primary_image_thumb,
            secondary_image_thumb,
            now,
        ))
        conn.commit()

    return {
        "id": analysis_id,
        "user_id": user_id,
        "query": query,
        "input_mode": input_mode,
        "task": task,
        "summary": summary,
        "findings": findings,
        "models_used": models_used,
        "confidence": confidence,
        "execution_summary": execution_summary,
        "visual_evidence": visual_evidence,
        "metrics": metrics,
        "primary_image_thumb": primary_image_thumb,
        "secondary_image_thumb": secondary_image_thumb,
        "created_at": now,
    }


def get_user_history(user_id: str, limit: int = 50) -> List[dict]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT * FROM analyses 
            WHERE user_id = ? 
            ORDER BY created_at DESC 
            LIMIT ?
        """, (user_id, limit))
        rows = cursor.fetchall()
        results = []
        for r in rows:
            d = dict(r)
            d["findings"] = json.loads(d["findings"]) if d["findings"] else []
            d["models_used"] = json.loads(d["models_used"]) if d["models_used"] else []
            d["execution_summary"] = json.loads(d["execution_summary"]) if d["execution_summary"] else []
            d["visual_evidence"] = json.loads(d["visual_evidence"]) if d["visual_evidence"] else {}
            d["metrics"] = json.loads(d["metrics"]) if d["metrics"] else {}
            results.append(d)
        return results


def get_analysis_by_id(analysis_id: str) -> Optional[dict]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM analyses WHERE id = ?", (analysis_id,))
        row = cursor.fetchone()
        if not row:
            return None
        d = dict(row)
        d["findings"] = json.loads(d["findings"]) if d["findings"] else []
        d["models_used"] = json.loads(d["models_used"]) if d["models_used"] else []
        d["execution_summary"] = json.loads(d["execution_summary"]) if d["execution_summary"] else []
        d["visual_evidence"] = json.loads(d["visual_evidence"]) if d["visual_evidence"] else {}
        d["metrics"] = json.loads(d["metrics"]) if d["metrics"] else {}
        return d


def delete_analysis_record(analysis_id: str, user_id: str, is_admin: bool = False) -> bool:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        if is_admin:
            cursor.execute("DELETE FROM analyses WHERE id = ?", (analysis_id,))
        else:
            cursor.execute("DELETE FROM analyses WHERE id = ? AND user_id = ?", (analysis_id, user_id))
        conn.commit()
        return cursor.rowcount > 0


# ─────────────────────────────────────────────────────────────
# Admin Metrics & Management
# ─────────────────────────────────────────────────────────────

def get_admin_overview() -> dict:
    with get_db_connection() as conn:
        cursor = conn.cursor()

        # Total Users
        cursor.execute("SELECT COUNT(*) as count FROM users")
        total_users = cursor.fetchone()["count"]

        # Total Analyses
        cursor.execute("SELECT COUNT(*) as count FROM analyses")
        total_analyses = cursor.fetchone()["count"]

        # Active Users (with activity or created)
        cursor.execute("SELECT COUNT(*) as count FROM users WHERE is_active = 1")
        active_users = cursor.fetchone()["count"]

        # Task Distribution
        cursor.execute("SELECT task, COUNT(*) as count FROM analyses GROUP BY task")
        task_rows = cursor.fetchall()
        task_dist = {r["task"]: r["count"] for r in task_rows} if task_rows else {"vqa": 0, "change-detection": 0, "optical-sar-fusion": 0, "captioning": 0}

        # Recent Activity Logs (last 15)
        cursor.execute("""
            SELECT id, user_id, username, action, details, created_at 
            FROM activity_logs 
            ORDER BY created_at DESC 
            LIMIT 15
        """)
        recent_activity = [dict(r) for r in cursor.fetchall()]

        # Recent Analyses (last 10) with user attribution
        cursor.execute("""
            SELECT a.id, a.user_id, u.username, a.query, a.input_mode, a.task, 
                   a.models_used, a.confidence, a.created_at, a.primary_image_thumb
            FROM analyses a
            LEFT JOIN users u ON a.user_id = u.id
            ORDER BY a.created_at DESC
            LIMIT 10
        """)
        raw_analyses = cursor.fetchall()
        recent_analyses = []
        for r in raw_analyses:
            item = dict(r)
            item["models_used"] = json.loads(item["models_used"]) if item["models_used"] else []
            recent_analyses.append(item)

        return {
            "total_users": total_users,
            "total_analyses": total_analyses,
            "active_users": active_users,
            "task_distribution": task_dist,
            "recent_activity": recent_activity,
            "recent_analyses": recent_analyses,
        }


def get_admin_users_list() -> List[dict]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT 
                u.id, u.email, u.username, u.full_name, u.role, u.is_active, u.created_at,
                COUNT(a.id) as analyses_count,
                MAX(a.created_at) as last_active
            FROM users u
            LEFT JOIN analyses a ON u.id = a.user_id
            GROUP BY u.id
            ORDER BY u.created_at DESC
        """)
        return [dict(r) for r in cursor.fetchall()]


def toggle_user_active_status(user_id: str) -> dict:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT is_active, username FROM users WHERE id = ?", (user_id,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found.")

        new_status = 0 if row["is_active"] else 1
        cursor.execute("UPDATE users SET is_active = ? WHERE id = ?", (new_status, user_id))
        conn.commit()

        action_name = "USER_ACTIVATED" if new_status else "USER_DEACTIVATED"
        log_activity(
            action=action_name,
            details=f"User '{row['username']}' active status changed to {bool(new_status)}.",
            user_id=user_id,
            username=row["username"],
        )

        return {"id": user_id, "is_active": bool(new_status)}


def get_admin_recent_uploads(limit: int = 20) -> List[dict]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT a.id, a.user_id, u.username, a.query, a.input_mode, a.task,
                   a.primary_image_thumb, a.secondary_image_thumb, a.created_at
            FROM analyses a
            LEFT JOIN users u ON a.user_id = u.id
            WHERE a.primary_image_thumb IS NOT NULL
            ORDER BY a.created_at DESC
            LIMIT ?
        """, (limit,))
        return [dict(r) for r in cursor.fetchall()]


# ─────────────────────────────────────────────────────────────
# Authentication Dependencies (Guards)
# ─────────────────────────────────────────────────────────────

async def get_current_user(
    auth: Optional[HTTPAuthorizationCredentials] = Depends(http_bearer_scheme),
) -> dict:
    """Dependency: Extract Bearer token, verify, and return the active user profile."""
    if not auth or not auth.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is missing. Please sign in.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(auth.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account no longer exists.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated.",
        )

    return user


async def get_optional_current_user(
    auth: Optional[HTTPAuthorizationCredentials] = Depends(http_bearer_scheme),
) -> Optional[dict]:
    """Dependency: Return user if valid token provided, else None without raising error."""
    if not auth or not auth.credentials:
        return None
    payload = decode_access_token(auth.credentials)
    if not payload or not payload.get("sub"):
        return None
    return get_user_by_id(payload["sub"])


async def get_current_active_user(
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Dependency: Return active user."""
    return current_user


async def get_current_admin_user(
    current_user: dict = Depends(get_current_active_user),
) -> dict:
    """Dependency: Strict Guard ensuring user possesses 'admin' privileges."""
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: Administrator privileges required.",
        )
    return current_user
