"""Mantis Labs Corp — FastAPI Backend API (Vercel Serverless + Supabase Postgres).

Provides persistent contact brief ingestion (POST /api/contact) with server-side
validation, honeypot filtering, distributed Postgres rate limiting, admin listing
(GET /api/submissions), health telemetry (GET /api/health), and company metadata.
"""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import html
import json
import logging
import os
import re
import secrets
import smtplib
import ssl
import tempfile
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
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
logger = logging.getLogger("mantis.api")

IST_TZ = timezone(timedelta(hours=5, minutes=30))


# ---------- Config & Security Helpers ----------

def _supabase_config() -> Optional[tuple[str, str, str]]:
    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip()
    ingest = os.getenv("BACKEND_INGEST_TOKEN", "").strip()
    if url and key and ingest:
        return (url, key, ingest)
    return None


def _resend_config() -> Optional[tuple[str, str, str]]:
    api_key = os.getenv("RESEND_API_KEY", "").strip()
    from_addr = os.getenv("RESEND_FROM_EMAIL", "Mantis Labs Uplink <onboarding@resend.dev>").strip()
    notify_to = os.getenv("CONTACT_NOTIFY_EMAIL", "mantislabs01@gmail.com").strip()
    if api_key and notify_to:
        return (api_key, from_addr, notify_to)
    return None


def _gmail_config() -> Optional[tuple[str, str, str]]:
    gmail_user = os.getenv("GMAIL_USER", "").strip()
    # Strip spaces Google displays between 4-char blocks in App Passwords
    app_password = os.getenv("GMAIL_APP_PASSWORD", "").replace(" ", "").strip()
    notify_to = os.getenv("CONTACT_NOTIFY_EMAIL", gmail_user or "mantislabs01@gmail.com").strip()
    if gmail_user and app_password and notify_to:
        return (gmail_user, app_password, notify_to)
    return None


def _safe_header(value: str) -> str:
    return value.replace("\r", " ").replace("\n", " ").strip()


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
    email_sent: bool = False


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


def _build_notification_content(
    *,
    record_id: str,
    ticket_id: str,
    payload: ContactSubmissionIn,
    created_at_iso: str,
) -> tuple[str, str, str, str]:
    try:
        dt_utc = datetime.fromisoformat(created_at_iso.replace("Z", "+00:00"))
    except ValueError:
        dt_utc = datetime.now(timezone.utc)
    ts_ist = dt_utc.astimezone(IST_TZ).strftime("%d %b %Y, %I:%M %p IST")
    ts_utc = dt_utc.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    safe_name = _safe_header(payload.name)
    safe_email = _safe_header(payload.email)
    safe_scope = _safe_header(payload.scope)
    safe_ticket = _safe_header(ticket_id)

    subject = f"[Mantis Labs] New Brief {safe_ticket} — {safe_scope} ({safe_name})"

    plain_body = (
        f"MANTIS LABS CORP — NEW CLIENT TRANSMISSION\n"
        f"{'=' * 48}\n\n"
        f"Ticket ID      : {safe_ticket}\n"
        f"Received       : {ts_ist} ({ts_utc})\n"
        f"Operator Name  : {safe_name}\n"
        f"Return Email   : {safe_email}\n"
        f"Mission Scope  : {safe_scope}\n"
        f"Database ID    : {record_id}\n\n"
        f"REQUIREMENTS / PAYLOAD BRIEF:\n"
        f"{'-' * 48}\n"
        f"{payload.brief}\n"
        f"{'-' * 48}\n\n"
        f"Reply directly to this email to respond to {safe_name} ({safe_email}).\n"
    )

    esc_ticket = html.escape(safe_ticket)
    esc_name = html.escape(safe_name)
    esc_email = html.escape(safe_email)
    esc_scope = html.escape(safe_scope)
    esc_id = html.escape(record_id)
    esc_brief = html.escape(payload.brief).replace("\n", "<br>")

    html_body = f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#0a0c0a;color:#e2e8e2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:620px;margin:0 auto;background:#0e1410;border:1px solid #22c55e;border-radius:10px;overflow:hidden;">
    <div style="padding:16px 22px;background:#122016;border-bottom:1px solid #1f3d28;">
      <div style="font-family:monospace;font-size:11px;letter-spacing:0.14em;color:#4ade80;font-weight:700;">MANTIS LABS CORP // SECURE CHANNEL</div>
      <div style="font-size:20px;font-weight:800;color:#ffffff;margin-top:4px;">New Transmission · {esc_ticket}</div>
    </div>
    <div style="padding:22px;">
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:18px;">
        <tr><td style="padding:6px 0;color:#8d948d;width:140px;font-family:monospace;font-size:12px;">OPERATOR_NAME</td><td style="padding:6px 0;color:#ffffff;font-weight:700;">{esc_name}</td></tr>
        <tr><td style="padding:6px 0;color:#8d948d;font-family:monospace;font-size:12px;">RETURN_ADDRESS</td><td style="padding:6px 0;"><a href="mailto:{esc_email}" style="color:#4ade80;text-decoration:none;font-weight:600;">{esc_email}</a></td></tr>
        <tr><td style="padding:6px 0;color:#8d948d;font-family:monospace;font-size:12px;">MISSION_SCOPE</td><td style="padding:6px 0;color:#fde68a;font-weight:700;">{esc_scope}</td></tr>
        <tr><td style="padding:6px 0;color:#8d948d;font-family:monospace;font-size:12px;">RECEIVED</td><td style="padding:6px 0;color:#cbd5cb;">{html.escape(ts_ist)} <span style="color:#788278;font-size:12px;">({html.escape(ts_utc)})</span></td></tr>
      </table>
      <div style="font-family:monospace;font-size:12px;color:#4ade80;letter-spacing:0.08em;margin-bottom:8px;">&gt; PAYLOAD_BRIEF</div>
      <div style="background:#070a08;border:1px solid #1f3d28;border-left:3px solid #22c55e;border-radius:6px;padding:14px 16px;color:#f0f5f0;font-size:14px;line-height:1.6;">{esc_brief}</div>
      <div style="margin-top:18px;padding-top:12px;border-top:1px dashed #1f3d28;font-family:monospace;font-size:11px;color:#788278;">
        DB_ID: {esc_id} · Hit Reply in Gmail to respond directly to {esc_name}.
      </div>
    </div>
  </div>
</body>
</html>"""

    return subject, safe_email, plain_body, html_body


async def _send_resend_notification(
    cfg: tuple[str, str, str],
    *,
    subject: str,
    reply_to: str,
    plain_body: str,
    html_body: str,
) -> None:
    api_key, from_addr, notify_to = cfg
    async with httpx.AsyncClient(timeout=8.0) as client:
        resp = await client.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": from_addr,
                "to": [notify_to],
                "reply_to": reply_to,
                "subject": subject,
                "text": plain_body,
                "html": html_body,
            },
        )
    if resp.status_code >= 400:
        raise RuntimeError(f"Resend HTTP {resp.status_code}: {resp.text[:240]}")


def _send_gmail_notification_sync(
    cfg: tuple[str, str, str],
    *,
    subject: str,
    reply_to: str,
    plain_body: str,
    html_body: str,
) -> None:
    gmail_user, app_password, notify_to = cfg

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"Mantis Labs Uplink <{_safe_header(gmail_user)}>"
    msg["To"] = _safe_header(notify_to)
    msg["Reply-To"] = reply_to
    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    ssl_ctx = ssl.create_default_context()
    last_exc: Optional[Exception] = None

    # Try STARTTLS on port 587 first (best compatibility on cloud/serverless egress), then SSL 465
    try:
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=8) as smtp:
            smtp.ehlo()
            smtp.starttls(context=ssl_ctx)
            smtp.ehlo()
            smtp.login(gmail_user, app_password)
            smtp.send_message(msg)
        return
    except smtplib.SMTPAuthenticationError:
        raise
    except Exception as exc587:
        last_exc = exc587
        logger.warning("Gmail STARTTLS:587 failed (%s: %s); trying SSL:465", type(exc587).__name__, exc587)

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=8, context=ssl_ctx) as smtp:
            smtp.ehlo()
            smtp.login(gmail_user, app_password)
            smtp.send_message(msg)
        return
    except Exception as exc465:
        raise RuntimeError(
            f"587={type(last_exc).__name__}({last_exc}); 465={type(exc465).__name__}({exc465})"
        ) from exc465


async def _try_send_email_alert(
    *,
    record_id: str,
    ticket_id: str,
    payload: ContactSubmissionIn,
    created_at_iso: str,
) -> bool:
    resend_cfg = _resend_config()
    gmail_cfg = _gmail_config()
    if not resend_cfg and not gmail_cfg:
        return False

    subject, reply_to, plain_body, html_body = _build_notification_content(
        record_id=record_id,
        ticket_id=ticket_id,
        payload=payload,
        created_at_iso=created_at_iso,
    )

    # Prefer Resend HTTPS API (port 443 — never blocked on Vercel serverless egress)
    if resend_cfg:
        try:
            await _send_resend_notification(
                resend_cfg,
                subject=subject,
                reply_to=reply_to,
                plain_body=plain_body,
                html_body=html_body,
            )
            return True
        except Exception as exc:
            logger.error("Resend alert failed for ticket %s: %s", ticket_id, exc)

    if gmail_cfg:
        try:
            await asyncio.to_thread(
                _send_gmail_notification_sync,
                gmail_cfg,
                subject=subject,
                reply_to=reply_to,
                plain_body=plain_body,
                html_body=html_body,
            )
            return True
        except Exception as exc:
            logger.error("Gmail SMTP alert failed for ticket %s: %s", ticket_id, exc)

    return False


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
    rs = _resend_config()
    gm = _gmail_config()
    email_mode = "resend" if rs else ("gmail_smtp" if gm else "not_configured")
    return {
        "status": "ok",
        "service": "Mantis Labs Corp API",
        "database": "supabase" if sb else "local-fallback",
        "email_notifications": email_mode,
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
        record_id = str(row["id"])
        final_ticket = str(row["ticket_id"])
        created_at = str(row["created_at"])
        email_sent = await _try_send_email_alert(
            record_id=record_id,
            ticket_id=final_ticket,
            payload=payload,
            created_at_iso=created_at,
        )
        return ContactSubmissionOut(
            id=record_id,
            ticket_id=final_ticket,
            name=payload.name,
            email=payload.email,
            scope=payload.scope,
            brief_bytes=brief_bytes,
            status="new",
            created_at=created_at,
            storage="supabase",
            email_sent=email_sent,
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

    email_sent = await _try_send_email_alert(
        record_id=record["id"],
        ticket_id=ticket_id,
        payload=payload,
        created_at_iso=created_at,
    )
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
        email_sent=email_sent,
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
