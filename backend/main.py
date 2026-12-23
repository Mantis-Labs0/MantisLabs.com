"""Mantis Labs Corp — FastAPI Backend API (Vercel Serverless + Supabase Postgres).

Provides persistent contact brief ingestion (POST /api/contact) with server-side
validation, honeypot filtering, distributed Postgres rate limiting, admin listing
(GET /api/submissions), health telemetry (GET /api/health), and company metadata.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import tempfile
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Deque, Dict, List, Literal, Optional
from uuid import uuid4

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field, field_validator

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
COMPANY_DATA_PATH = DATA_DIR / "company_data.json"
SUBMISSIONS_PATH = DATA_DIR / "submissions.json"

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
CONTROL_CHARS_INLINE_RE = re.compile(r"[\x00-\x1f\x7f]")
CONTROL_CHARS_BODY_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
TICKET_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

ALLOWED_SCOPE = Literal[
    "AI & Autonomous Systems",
    "3D / Spatial Web",
    "High-Frequency Infra",
    "Embedded / Edge Firmware",
    "FatigueX Demo",
]

MAX_SUBMISSIONS_STORED = int(os.getenv("MAX_SUBMISSIONS_STORED", "1000"))
RATE_LIMIT_MAX_REQUESTS = int(os.getenv("CONTACT_RATE_LIMIT_MAX", "5"))
RATE_LIMIT_WINDOW_SECONDS = int(os.getenv("CONTACT_RATE_LIMIT_WINDOW_SEC", "600"))
ENABLE_API_DOCS = os.getenv("ENABLE_API_DOCS", "false").lower() == "true"

_submissions_lock = threading.Lock()
_rate_limit_lock = threading.Lock()
_contact_hits: Dict[str, Deque[float]] = defaultdict(deque)


# ---------- Config & Security Helpers ----------

def _supabase_config() -> Optional[tuple[str, str, str]]:
    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip()
    ingest = os.getenv("BACKEND_INGEST_TOKEN", "").strip()
    if url and key and ingest:
        return (url, key, ingest)
    return None


def _clean_inline(value: str) -> str:
    return CONTROL_CHARS_INLINE_RE.sub(" ", value).strip()


def _clean_body(value: str) -> str:
    return CONTROL_CHARS_BODY_RE.sub("", value).strip()


def _generate_ticket_id() -> str:
    return "ML-" + "".join(secrets.choice(TICKET_ALPHABET) for _ in range(6))


def _client_ip(request: Request) -> str:
    # Vercel sets x-vercel-forwarded-for / x-forwarded-for reliably at the edge
    if os.getenv("VERCEL") == "1" or os.getenv("TRUST_PROXY_HEADERS", "false").lower() == "true":
        for hdr in ("x-vercel-forwarded-for", "x-forwarded-for"):
            raw = request.headers.get(hdr, "")
            if raw:
                return raw.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _hash_ip(ip: str) -> str:
    salt = os.getenv("IP_HASH_SALT", "mantis-labs-default-salt").encode("utf-8")
    return hmac.new(salt, ip.encode("utf-8"), hashlib.sha256).hexdigest()


def _check_memory_rate_limit(ip_hash: str) -> None:
    now = time.monotonic()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS
    with _rate_limit_lock:
        hits = _contact_hits[ip_hash]
        while hits and hits[0] < cutoff:
            hits.popleft()
        if len(hits) >= RATE_LIMIT_MAX_REQUESTS:
            raise HTTPException(
                status_code=429,
                detail="Rate limit reached. Please wait a few minutes before transmitting again.",
            )
        hits.append(now)


def require_admin_key(x_admin_key: Optional[str] = Header(default=None, alias="X-Admin-Key")) -> None:
    configured = os.getenv("ADMIN_API_KEY", "").strip()
    if not configured:
        raise HTTPException(status_code=503, detail="Admin endpoint is disabled.")
    if not x_admin_key or not hmac.compare_digest(x_admin_key, configured):
        raise HTTPException(status_code=401, detail="Unauthorized.")


# ---------- Pydantic Models ----------

class Capability(BaseModel):
    index: str
    title: str
    summary: str
    items: List[str]


class ProjectItem(BaseModel):
    id: str
    name: str
    tag: str
    summary: str
    meta: List[str]


class TeamMember(BaseModel):
    id: str
    name: str
    badge: str
    discipline: Literal["fullstack", "entc", "design"]
    disciplineLabel: str
    role: str
    summary: str
    stack: List[str]


class ContactSubmissionIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    scope: ALLOWED_SCOPE = "AI & Autonomous Systems"
    brief: str = Field(..., min_length=5, max_length=2000)
    website: Optional[str] = Field(default="", max_length=200)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = _clean_inline(value)
        if len(cleaned) < 2:
            raise ValueError("Please provide a valid operator name.")
        return cleaned

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        cleaned = _clean_inline(value)
        if not EMAIL_RE.match(cleaned):
            raise ValueError("Please provide a valid return email address.")
        return cleaned

    @field_validator("brief")
    @classmethod
    def clean_brief(cls, value: str) -> str:
        cleaned = _clean_body(value)
        if len(cleaned) < 5:
            raise ValueError("Please describe your brief (at least 5 characters).")
        return cleaned


class ContactSubmissionOut(BaseModel):
    id: str
    ticket_id: str
    name: str
    email: str
    scope: ALLOWED_SCOPE
    brief_bytes: int
    status: str = "new"
    created_at: str
    storage: Literal["supabase", "local", "filtered"] = "supabase"


class AdminSubmissionRecord(BaseModel):
    id: str
    ticket_id: str
    name: str
    email: str
    scope: str
    brief: str
    status: str
    created_at: str


# ---------- Storage Helpers (Supabase Postgres Primary + Local Dev Fallback) ----------

def load_company_data() -> dict:
    if not COMPANY_DATA_PATH.exists():
        raise HTTPException(status_code=500, detail="Company data is unavailable.")
    return json.loads(COMPANY_DATA_PATH.read_text(encoding="utf-8"))


async def _supabase_submit_contact(
    cfg: tuple[str, str, str],
    *,
    ticket_id: str,
    payload: ContactSubmissionIn,
    ip_hash: str,
    user_agent: Optional[str],
) -> dict:
    sb_url, sb_key, ingest_token = cfg
    rpc_url = f"{sb_url}/rest/v1/rpc/submit_contact_brief"
    headers = {
        "apikey": sb_key,
        "Authorization": f"Bearer {sb_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    body = {
        "p_ingest_token": ingest_token,
        "p_ticket_id": ticket_id,
        "p_name": payload.name,
        "p_email": payload.email,
        "p_scope": payload.scope,
        "p_brief": payload.brief,
        "p_ip_hash": ip_hash,
        "p_user_agent": (user_agent or "")[:300] or None,
        "p_rate_limit_max": RATE_LIMIT_MAX_REQUESTS,
        "p_rate_limit_window_sec": RATE_LIMIT_WINDOW_SECONDS,
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(rpc_url, headers=headers, json=body)

    if resp.status_code >= 400:
        err_text = resp.text
        if "rate_limit_exceeded" in err_text:
            raise HTTPException(
                status_code=429,
                detail="Rate limit reached. Please wait a few minutes before transmitting again.",
            )
        if "unauthorized_backend_token" in err_text:
            raise HTTPException(status_code=503, detail="Backend storage authorization misconfigured.")
        raise HTTPException(status_code=502, detail="Could not persist transmission right now.")

    rows = resp.json()
    row = rows[0] if isinstance(rows, list) and rows else rows
    if not isinstance(row, dict) or "id" not in row:
        raise HTTPException(status_code=502, detail="Unexpected database response.")
    return row


async def _supabase_list_submissions(cfg: tuple[str, str, str], limit: int) -> List[dict]:
    sb_url, sb_key, ingest_token = cfg
    rpc_url = f"{sb_url}/rest/v1/rpc/list_contact_submissions"
    headers = {
        "apikey": sb_key,
        "Authorization": f"Bearer {sb_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            rpc_url,
            headers=headers,
            json={"p_ingest_token": ingest_token, "p_limit": limit},
        )
    if resp.status_code >= 400:
        raise HTTPException(status_code=502, detail="Could not read submissions from database.")
    data = resp.json()
    return data if isinstance(data, list) else []


def _load_local_submissions() -> List[dict]:
    if not SUBMISSIONS_PATH.exists():
        return []
    try:
        return json.loads(SUBMISSIONS_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []


def _save_local_submissions(entries: List[dict]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(dir=str(DATA_DIR), prefix=".submissions_", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as tmp_file:
            json.dump(entries, tmp_file, indent=2, ensure_ascii=False)
        os.replace(tmp_path, SUBMISSIONS_PATH)
    except Exception:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
        raise


def default_cors_origins() -> List[str]:
    env_origins = os.getenv("CORS_ORIGINS", "").strip()
    if env_origins:
        return [o.strip() for o in env_origins.split(",") if o.strip()]
    return [
        "https://mantislabscorp.vercel.app",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]


# ---------- FastAPI App ----------

app = FastAPI(
    title="Mantis Labs Corp API",
    version="2.0.0",
    description="Serverless FastAPI + Supabase Postgres backend for Mantis Labs Corp.",
    docs_url="/docs" if ENABLE_API_DOCS else None,
    redoc_url="/redoc" if ENABLE_API_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_API_DOCS else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=default_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Admin-Key"],
)


@app.middleware("http")
async def add_api_security_headers(request: Request, call_next) -> Response:
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Cross-Origin-Resource-Policy"] = "same-origin"
    response.headers["Cache-Control"] = "no-store"
    return response


# ---------- Endpoints ----------

@app.get("/api/health")
def health_check() -> dict:
    sb = _supabase_config()
    return {
        "status": "ok",
        "service": "Mantis Labs Corp API",
        "database": "supabase" if sb else "local-fallback",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/capabilities", response_model=List[Capability])
def get_capabilities() -> List[Capability]:
    data = load_company_data()
    return [Capability(**item) for item in data.get("capabilities", [])]


@app.get("/api/projects", response_model=List[ProjectItem])
def get_projects() -> List[ProjectItem]:
    data = load_company_data()
    return [ProjectItem(**item) for item in data.get("projects", [])]


@app.get("/api/team", response_model=List[TeamMember])
def get_team(
    discipline: Optional[Literal["all", "fullstack", "entc", "design"]] = Query(default="all")
) -> List[TeamMember]:
    data = load_company_data()
    members = [TeamMember(**m) for m in data.get("team", [])]
    if discipline and discipline != "all":
        return [m for m in members if m.discipline == discipline]
    return members


@app.post("/api/contact", response_model=ContactSubmissionOut, status_code=201)
async def create_submission(request: Request, payload: ContactSubmissionIn) -> ContactSubmissionOut:
    # Silent honeypot trap for automated form bots
    if payload.website and payload.website.strip():
        return ContactSubmissionOut(
            id=str(uuid4()),
            ticket_id=_generate_ticket_id(),
            name=payload.name,
            email=payload.email,
            scope=payload.scope,
            brief_bytes=len(payload.brief.encode("utf-8")),
            status="new",
            created_at=datetime.now(timezone.utc).isoformat(),
            storage="filtered",
        )

    ip_hash = _hash_ip(_client_ip(request))
    _check_memory_rate_limit(ip_hash)

    ticket_id = _generate_ticket_id()
    brief_bytes = len(payload.brief.encode("utf-8"))
    sb_cfg = _supabase_config()

    if sb_cfg:
        row = await _supabase_submit_contact(
            sb_cfg,
            ticket_id=ticket_id,
            payload=payload,
            ip_hash=ip_hash,
            user_agent=request.headers.get("user-agent"),
        )
        return ContactSubmissionOut(
            id=str(row["id"]),
            ticket_id=str(row["ticket_id"]),
            name=payload.name,
            email=payload.email,
            scope=payload.scope,
            brief_bytes=brief_bytes,
            status="new",
            created_at=str(row["created_at"]),
            storage="supabase",
        )

    # On Vercel without Supabase env vars configured, fail loudly instead of writing read-only disk
    if os.getenv("VERCEL") == "1":
        raise HTTPException(
            status_code=503,
            detail="Database uplink is not configured yet. Please check server environment variables.",
        )

    # Local dev JSON fallback when running uvicorn locally without Supabase env vars
    created_at = datetime.now(timezone.utc).isoformat()
    record = {
        "id": str(uuid4()),
        "ticket_id": ticket_id,
        "name": payload.name,
        "email": payload.email,
        "scope": payload.scope,
        "brief": payload.brief,
        "status": "new",
        "created_at": created_at,
    }
    with _submissions_lock:
        entries = _load_local_submissions()
        if len(entries) >= MAX_SUBMISSIONS_STORED:
            raise HTTPException(status_code=503, detail="Submission queue is temporarily full.")
        entries.append(record)
        _save_local_submissions(entries)

    return ContactSubmissionOut(
        id=record["id"],
        ticket_id=ticket_id,
        name=payload.name,
        email=payload.email,
        scope=payload.scope,
        brief_bytes=brief_bytes,
        status="new",
        created_at=created_at,
        storage="local",
    )


@app.get(
    "/api/submissions",
    response_model=List[AdminSubmissionRecord],
    dependencies=[Depends(require_admin_key)],
)
async def list_submissions(limit: int = Query(default=50, ge=1, le=200)) -> List[AdminSubmissionRecord]:
    sb_cfg = _supabase_config()
    if sb_cfg:
        rows = await _supabase_list_submissions(sb_cfg, limit)
        return [AdminSubmissionRecord(**r) for r in rows]

    with _submissions_lock:
        entries = _load_local_submissions()
        return [AdminSubmissionRecord(**item) for item in reversed(entries[-limit:])]
