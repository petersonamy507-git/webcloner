"""
Background clone jobs: queued, run at most CLONE_SLOTS at a time, with live
progress read from the Node cloner, desktop/tablet/mobile screenshots of the
original site, and a validation scan of the result.
"""
import asyncio
import json
import os
import re
import urllib.request
import shutil
import time
from types import SimpleNamespace

from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import Principal, current_principal, log_activity, require_entity, sanitize_folder, sees_all_sites
from app.config import CLONED_DIR, WORKSPACE_DIR
from app.db import CloneJob, Project, SessionLocal, SiteSettings, User, get_db, utcnow
from app.services import github_push
from app.models import CloneRequest
from app.routes_versions import safe_record_version
from app.services.node_worker import TimeBudget, run_node_worker

router = APIRouter()

# Clones that run at the same time on this server (each one drives its own Chrome);
# more wait in the queue. Per workspace, up to MAX_ACTIVE can be queued or running.
CLONE_CONCURRENCY = max(1, int(os.environ.get("CLONE_CONCURRENCY", "4")))
CLONE_SLOTS = asyncio.Semaphore(CLONE_CONCURRENCY)
# needs_human: a site showed an "are you human?" check and a person has to complete it.
# paused: held by the user. Both still occupy a clone slot and count as active.
ACTIVE = ("queued", "running", "paused", "needs_human")
CLONE_TIMEOUT_SECONDS = int(os.environ.get("CLONE_TIMEOUT_SECONDS", "7200"))  # working time; paused / waiting time is not counted
# How long a person has to complete a check once the live view is open (bounded 30 s - 30 min).
VERIFY_TIMEOUT_SECONDS = max(30, min(1800, int(os.environ.get("CHALLENGE_TIMEOUT_SECONDS", "300"))))
VERIFY_CONFIRM_SECONDS = max(60, min(3600, int(os.environ.get("CHALLENGE_CONFIRM_TIMEOUT_SECONDS", "600"))))
VERIFY_EXTEND_SECONDS = max(30, min(1800, int(os.environ.get("CHALLENGE_EXTEND_SECONDS", "300"))))
CHALLENGE_WEBHOOK_URL = os.environ.get("CHALLENGE_WEBHOOK_URL", "").strip()

# What each failure means for the person reading it.
FAILURES = {
    "HUMAN_VERIFICATION_REQUIRED": "The site blocks automated tools with an \"are you human?\" check. Authorized access is required: ask the site owner to allowlist this server's IP address, or clone again and complete the check in the live view.",
    "VERIFICATION_TIMEOUT": "The check was not completed in time. Clone again and complete it within the time shown, or use \"Add 5 minutes\".",
    "AUTHORIZATION_REQUIRED": "Permission to clone this site was not confirmed, so the check was not shown. Clone again and confirm you own the site or have the owner's permission.",
    "VERIFICATION_CANCELLED": "The check was cancelled, so nothing was cloned.",
    "BROWSER_DISCONNECTED": "The cloner's browser closed or the live view lost its connection. Check the server is healthy and start the clone again.",
    "UNSUPPORTED_BROWSER": "The website refuses this browser outright (not a check a person can complete). Ask the owner to allow this server, or clone from a saved copy (Import).",
    "ACCESS_DENIED": "The website denies access to this server even after the check. Ask the owner to allowlist this server's IP, use an access key / session they give you, or import an export of the site.",
    "PAUSE_TIMEOUT": "The clone was paused for too long and was stopped. Start it again.",
}
MAX_ACTIVE_PER_WORKSPACE = max(1, int(os.environ.get("CLONE_MAX_ACTIVE_PER_WORKSPACE", "8")))
DEVICES = ("desktop", "tablet", "mobile")
SHOTS = DEVICES + ("desktop-popup",)  # desktop-popup: the page as it opened, popup still showing

_processes: dict[int, asyncio.subprocess.Process] = {}
_budgets: dict[int, TimeBudget] = {}
_cancelled: set[int] = set()
_tasks: set[asyncio.Task] = set()
# Session cookies waiting for their job to start. Memory only: never in the database or logs.
_sessions: dict[int, str] = {}
_access_headers: dict[int, dict] = {}
_builds: dict[int, dict] = {}  # AI website builder requests waiting for their job to start


def job_dir(entity_id: int, job_id: int):
    return WORKSPACE_DIR / "entities" / str(entity_id) / "clone-jobs" / str(job_id)


def previous_copy(folder: str):
    """Where a site's existing copy waits while it is cloned again."""
    return CLONED_DIR / f".{folder}.previous"


def put_back_previous(folder: str) -> bool:
    """A re-clone failed or was interrupted: bring the earlier copy back."""
    backup = previous_copy(folder)
    if not backup.is_dir():
        return False
    shutil.rmtree(CLONED_DIR / folder, ignore_errors=True)
    backup.rename(CLONED_DIR / folder)
    return True


def control_dir(job: CloneJob):
    """The job's folder for talking to its worker (pause flag, live view, human input)."""
    return job_dir(job.entity_id, job.id) / "control"


def read_state(job: CloneJob) -> dict:
    try:
        return json.loads((control_dir(job) / "state.json").read_text("utf-8"))
    except (OSError, ValueError):
        return {}


_public_ip: dict = {}


def server_public_ip() -> str:
    """The address sites see this server as, for allowlist requests (CLONER_PUBLIC_IP overrides)."""
    if os.environ.get("CLONER_PUBLIC_IP"):
        return os.environ["CLONER_PUBLIC_IP"].strip()
    if "ip" not in _public_ip or time.time() - _public_ip.get("at", 0) > 3600:
        ip = ""
        try:
            ip = urllib.request.urlopen("https://api.ipify.org", timeout=3).read().decode().strip()[:45]
        except Exception:  # noqa: BLE001 - best effort
            pass
        _public_ip.update(ip=ip, at=time.time())
    return _public_ip["ip"]


def notify_human_needed(job_id: int, url: str, reason: str) -> None:
    """Optional chat webhook (Slack-style). Best effort; the in-app alert always shows."""
    if not CHALLENGE_WEBHOOK_URL:
        return
    body = json.dumps({"text": f"Clone job #{job_id} is waiting for a person: {url} shows an \"are you human?\" check. "
                               f"Open Website Cloner and complete it in the live view."}).encode()

    def send():
        try:
            req = urllib.request.Request(CHALLENGE_WEBHOOK_URL, body, {"Content-Type": "application/json"})
            urllib.request.urlopen(req, timeout=8).read()
        except Exception as e:  # noqa: BLE001
            print(f"Challenge webhook failed: {e}")

    asyncio.get_running_loop().run_in_executor(None, send)


def iso(value):
    return value.isoformat() + "Z" if value else None


def folder_conflict(db: Session, entity_id: int, folder: str, principal: Principal | None = None) -> str | None:
    existing = db.execute(select(Project).where(Project.folder == folder)).scalar_one_or_none()
    if existing and existing.entity_id != entity_id:
        return "That folder name is already taken. Choose another."
    # A member may re-clone their own site, not overwrite a teammate's.
    if existing and principal and not sees_all_sites(principal) and existing.created_by != principal.user.id:
        return "That folder name is already taken. Choose another."
    if not existing and (CLONED_DIR / folder).exists():
        return "That folder name is already taken. Choose another."
    running = db.execute(
        select(CloneJob.id).where(CloneJob.folder == folder, CloneJob.status.in_(ACTIVE)).limit(1)
    ).first()
    if running:
        return "A clone into that folder is already in progress."
    return None


def github_repo_is_this_sites(db: Session, folder: str) -> bool:
    """Re-cloning a site that already pushed to its own repo is fine."""
    project = db.execute(select(Project).where(Project.folder == folder)).scalar_one_or_none()
    settings = db.get(SiteSettings, project.id) if project else None
    return bool(settings and settings.github_pushed_at)


def register_clone(db: Session, actor, entity_id: int, folder: str, url: str, mode: str, result: dict) -> Project:
    """Add (or refresh) the site in the workspace library after a successful clone."""
    project = db.execute(select(Project).where(Project.folder == folder)).scalar_one_or_none()
    if not project:
        project = Project(entity_id=entity_id, folder=folder, created_by=actor.user.id if actor else None)
        db.add(project)
    project.name = (result.get("title") or url)[:255]
    project.source_url = url[:1024]
    project.deleted_at = None
    log_activity(db, actor, "site.clone", folder, {"url": url, "mode": mode}, entity_id=entity_id)
    db.commit()
    safe_record_version(db, actor, project, "site.clone", f"Cloned from {url}"[:255])
    return project


def job_payload(job: CloneJob) -> dict:
    return {
        "id": job.id,
        "url": job.url,
        "folder": job.folder,
        "mode": job.mode,
        "status": job.status,
        "progress": job.progress,
        "stage": job.stage,
        "error": job.error,
        "result": job.result or {},
        "failure": _failure_view(job),
        "human": _human_view(job),
        "screenshots": {d: f"/api/clone-jobs/{job.id}/screenshot/{d}" for d in (job.screenshots or [])},
        "userEmail": job.user.email if job.user else None,
        "createdAt": iso(job.created_at),
        "startedAt": iso(job.started_at),
        "finishedAt": iso(job.finished_at),
    }


def _failure_view(job: CloneJob) -> dict | None:
    failure = (job.result or {}).get("failure")
    if failure and failure.get("code") in ("HUMAN_VERIFICATION_REQUIRED", "VERIFICATION_TIMEOUT", "ACCESS_DENIED", "UNSUPPORTED_BROWSER"):
        failure = {**failure, "serverIp": server_public_ip() or None}  # looked up now, so older jobs show it too
    return failure


def diagnose(job: CloneJob, state: dict) -> str:
    """One line saying where the problem is: connection, browser, input, or the website itself."""
    age = int(time.time() * 1000) - int(state.get("heartbeat") or 0)
    if job.id not in _processes:
        return "browser-worker-stopped"
    if age > 8000:
        return "browser-not-responding"
    if state.get("inputFailures", 0) and not state.get("inputs", 0):
        return "input-not-reaching-browser"
    if state.get("inputs", 0) and re.search(r"try again|not (a )?human|failed|denied|blocked|unable to verify", state.get("siteMessage", ""), re.I):
        return "site-rejected-input"
    if not state.get("authorized"):
        return "waiting-for-confirmation"
    if not state.get("ready"):
        return "waiting-for-live-view"
    return "ok"


def _human_view(job: CloneJob) -> dict | None:
    """What the dashboard needs while a person is wanted: timing, permission, and the live view."""
    if job.status not in ("needs_human", "paused"):
        return None
    state = read_state(job)
    if state.get("state") != "challenge":
        return None
    return {"url": state.get("url"), "reason": state.get("reason"), "deadline": state.get("deadline"),
            "authorized": bool(state.get("authorized")), "ready": bool(state.get("ready")), "viewport": state.get("viewport"),
            "extendSeconds": state.get("extendSeconds"), "confirmDeadline": state.get("confirmDeadline"),
            # Server clock and worker heartbeat: the page measures the countdown against these, not its own clock.
            "serverNow": int(time.time() * 1000), "workerAgeMs": int(time.time() * 1000) - int(state.get("heartbeat") or 0),
            "inputs": state.get("inputs", 0), "inputFailures": state.get("inputFailures", 0), "siteMessage": state.get("siteMessage", ""),
            "diagnosis": diagnose(job, state),
            "paused": job.status == "paused"}


def _update(job_id: int, **fields) -> None:
    with SessionLocal() as db:
        job = db.get(CloneJob, job_id)
        if job:
            for key, value in fields.items():
                setattr(job, key, value)
            db.commit()


def _validation_summary(audit: dict) -> dict:
    issues = audit.get("issues") or []
    by_severity: dict[str, int] = {}
    by_type: dict[str, int] = {}
    for issue in issues:
        by_severity[issue.get("severity", "other")] = by_severity.get(issue.get("severity", "other"), 0) + 1
        by_type[issue.get("type", "other")] = by_type.get(issue.get("type", "other"), 0) + 1
    return {"summary": audit.get("summary", ""), "pagesChecked": audit.get("pagesChecked"),
            "bySeverity": by_severity, "byType": by_type, "total": len(issues)}


async def run_job(job_id: int) -> None:
    async with CLONE_SLOTS:
        with SessionLocal() as db:
            job = db.get(CloneJob, job_id)
            if not job or job.status != "queued":
                return
            job.status, job.started_at, job.stage, job.progress = "running", utcnow(), "Starting", 2
            db.commit()
            entity_id, url, folder, mode, user_id = job.entity_id, job.url, job.folder, job.mode, job.user_id
        session_cookies = _sessions.pop(job_id, None)
        access_headers = _access_headers.pop(job_id, None)
        shots = job_dir(entity_id, job_id) / "screenshots"
        last = {"t": 0.0, "p": -1}

        def on_progress(event: dict) -> None:
            state = event.get("state")
            budget = _budgets.get(job_id)
            if budget and state == "challenge":
                budget.hold()
            elif budget and state == "running":
                budget.release()
            if state == "challenge":
                _update(job_id, status="needs_human", stage="Waiting for a person to complete the check")
                notify_human_needed(job_id, url, str(event.get("reason") or ""))
                return
            if state in ("running", "paused"):
                _update(job_id, status=state, **({"stage": str(event["stage"])[:255]} if event.get("stage") else {}))
                return
            percent = min(96, int(event.get("percent") or 0))
            now = time.monotonic()
            # Keep database writes modest: at most ~1/second unless the bar jumps.
            if now - last["t"] < 0.8 and percent - last["p"] < 5:
                return
            last.update(t=now, p=percent)
            _update(job_id, progress=percent, stage=str(event.get("stage") or "Working")[:255])

        # Cloning again over an existing site: keep the old copy until the new one is done.
        target, backup = CLONED_DIR / folder, previous_copy(folder)
        if target.is_dir():
            shutil.rmtree(backup, ignore_errors=True)
            target.rename(backup)

        try:
            budget = _budgets[job_id] = TimeBudget(CLONE_TIMEOUT_SECONDS)
            build = _builds.pop(job_id, None) if mode == "ai-build" else None
            result = await run_node_worker(
                "ai-build-site", on_progress=on_progress, budget=budget, log_tag=f"job{job_id}",
                on_start=lambda proc: _processes.__setitem__(job_id, proc),
                folder=folder, prompt=(build or {}).get("prompt", ""), pages=(build or {}).get("pages", "site"),
                designLink=(build or {}).get("designLink", ""), designImage=(build or {}).get("designImage", ""),
                figmaToken=(build or {}).get("figmaToken", ""),
                timeout=900,
            ) if mode == "ai-build" else await run_node_worker(
                "clone", on_progress=on_progress, budget=budget, log_tag=f"job{job_id}", on_start=lambda proc: _processes.__setitem__(job_id, proc),
                url=url, folderName=folder, mode=mode, screenshotDir=str(shots),
                controlDir=str(job_dir(entity_id, job_id) / "control"), timeout=CLONE_TIMEOUT_SECONDS,
                verifySeconds=VERIFY_TIMEOUT_SECONDS, confirmSeconds=VERIFY_CONFIRM_SECONDS, extendSeconds=VERIFY_EXTEND_SECONDS,
                **({"sessionCookies": session_cookies} if session_cookies else {}),
                **({"accessHeaders": access_headers} if access_headers else {}),
            )
        except RuntimeError as e:
            cancelled = job_id in _cancelled
            _cancelled.discard(job_id)
            if not put_back_previous(folder):
                with SessionLocal() as db:
                    if not db.execute(select(Project.id).where(Project.folder == folder)).first():
                        shutil.rmtree(CLONED_DIR / folder, ignore_errors=True)  # don't leave a half-cloned folder
            code = getattr(e, "code", None)
            failure = None if cancelled else {
                "code": code or "CLONE_FAILED", "message": str(e)[:600], "hint": FAILURES.get(code or ""),
                "serverIp": server_public_ip() if code in ("HUMAN_VERIFICATION_REQUIRED", "VERIFICATION_TIMEOUT") else None,
                "at": utcnow().isoformat() + "Z"}
            _update(job_id, status="cancelled" if cancelled else "failed", finished_at=utcnow(),
                    stage="Cancelled" if cancelled else "Failed",
                    error=None if cancelled else str(e)[:1000],
                    **({"result": {"failure": failure}} if failure else {}))
            if failure and code in FAILURES:
                with SessionLocal() as db:
                    user = db.get(User, user_id) if user_id else None
                    log_activity(db, SimpleNamespace(user=user, entity_id=entity_id) if user else None,
                                 "site.clone_blocked", folder, {"url": url, "job": job_id, "code": code}, entity_id=entity_id)
                    db.commit()
            shutil.rmtree(job_dir(entity_id, job_id) / "control", ignore_errors=True)
            return
        finally:
            _processes.pop(job_id, None)
            _budgets.pop(job_id, None)

        shutil.rmtree(backup, ignore_errors=True)  # the new copy replaces it
        shutil.rmtree(job_dir(entity_id, job_id) / "control", ignore_errors=True)
        final_folder = sanitize_folder(result.get("folder") or folder) or folder
        assets, validation = {}, {}
        if mode != "ai-build":  # a site the AI just wrote has nothing to download again or to compare with
            _update(job_id, progress=97, stage="Fixing broken images")
            try:
                from app.routes_asset_check import repair_folder
                repaired = await repair_folder(final_folder, url)
                ai_filled, ai_error = 0, ""
                if repaired.get("missing"):
                    # Broken on the original too: put a related AI image in each empty slot.
                    _update(job_id, progress=97, stage="Creating images for the missing ones")
                    try:
                        filled = await run_node_worker("fill-missing-images", folder=final_folder)
                        ai_filled, ai_error = filled.get("filled", 0), filled.get("error") or ""
                        recovered = repaired.get("recovered")
                        repaired = await repair_folder(final_folder, url)  # recount what is still empty
                        repaired["recovered"] = recovered
                    except RuntimeError as e:
                        ai_error = str(e)
                        print(f"AI image fill skipped for {final_folder}: {e}")
                assets = {k: repaired.get(k) for k in ("recovered", "missing", "stylesheetMissing", "pages")}
                assets.update(aiFilled=ai_filled, aiError=ai_error[:300])
            except Exception as e:  # noqa: BLE001 — a failed check must not fail the clone
                assets = {"error": str(e)[:300]}
            _update(job_id, progress=98, stage="Checking the cloned site")
            try:
                validation = _validation_summary(await run_node_worker(
                    "ai-audit", folder=final_folder, mode="audit", categories=["all"], useAI=False))
            except RuntimeError as e:
                validation = {"summary": f"Validation skipped: {e}", "total": None}

        with SessionLocal() as db:
            user = db.get(User, user_id) if user_id else None
            actor = SimpleNamespace(user=user, entity_id=entity_id) if user else None
            register_clone(db, actor, entity_id, final_folder, url, mode, result)
            job = db.get(CloneJob, job_id)
            job.folder = final_folder
            job.status, job.progress, job.stage, job.finished_at = "succeeded", 100, "Done", utcnow()
            job.screenshots = [d for d in SHOTS if (shots / f"{d}.jpg").is_file()]
            job.result = {k: result.get(k) for k in (
                "url", "folder", "pagesCloned", "filesDownloaded", "totalSize", "previewUrl", "downloadUrl", "fallback",
                "access", "imageNote")}
            job.result["validation"] = validation
            job.result["assets"] = assets
            db.commit()


def load_job(db: Session, principal: Principal, job_id: int) -> CloneJob:
    job = db.get(CloneJob, job_id)
    if not job or (not principal.is_super_admin and job.entity_id != principal.user.entity_id):
        raise HTTPException(404, "Clone job not found.")
    if not sees_all_sites(principal) and job.user_id != principal.user.id:
        raise HTTPException(404, "Clone job not found.")
    return job


@router.post("/api/clone-jobs")
async def start_clone_job(body: CloneRequest, request: Request,
                          principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    entity_id = require_entity(principal)
    folder = sanitize_folder(body.folderName or "") or f"clone_{int(time.time() * 1000)}"
    conflict = folder_conflict(db, entity_id, folder, principal)
    if conflict:
        raise HTTPException(409, conflict)
    if body.folderName and not github_repo_is_this_sites(db, folder):
        taken = await asyncio.to_thread(github_push.repo_name_taken, folder)
        if taken.get("taken"):
            raise HTTPException(409, f"A GitHub repository named \"{taken['repo'].split('/')[-1]}\" already exists "
                                     f"({taken['repo']}). Choose another folder name.")
    active = db.execute(
        select(func.count(CloneJob.id)).where(CloneJob.entity_id == entity_id, CloneJob.status.in_(ACTIVE))
    ).scalar_one()
    if active >= MAX_ACTIVE_PER_WORKSPACE:
        raise HTTPException(429, f"Your workspace already has {active} clones running. Wait for one to finish.")

    job = CloneJob(entity_id=entity_id, user_id=principal.user.id, url=body.url[:1024], folder=folder,
                   mode=body.mode, status="queued", stage="Waiting to start", progress=0)
    db.add(job)
    db.flush()
    log_activity(db, principal, "site.clone_started", folder,
                 {"url": body.url, "mode": body.mode, "job": job.id, "withSession": bool(body.sessionCookies),
                  "withAccessKey": bool(body.accessHeaders)},
                 request, entity_id=entity_id)
    db.commit()
    if body.sessionCookies and body.sessionCookies.strip():
        _sessions[job.id] = body.sessionCookies
    if body.accessHeaders:
        _access_headers[job.id] = body.accessHeaders
    task = asyncio.create_task(run_job(job.id))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)
    return {"success": True, "job": job_payload(job)}


@router.get("/api/clone-jobs")
def list_clone_jobs(principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    entity_id = principal.entity_id
    if not entity_id:
        return {"success": True, "jobs": []}
    query = select(CloneJob).where(CloneJob.entity_id == entity_id)
    if not sees_all_sites(principal):
        query = query.where(CloneJob.user_id == principal.user.id)
    jobs = db.execute(query.order_by(CloneJob.id.desc()).limit(15)).scalars().all()
    return {"success": True, "jobs": [job_payload(j) for j in jobs]}


@router.get("/api/clone-jobs/{job_id}")
def get_clone_job(job_id: int, principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    return {"success": True, "job": job_payload(load_job(db, principal, job_id))}


@router.post("/api/clone-jobs/{job_id}/cancel")
def cancel_clone_job(job_id: int, request: Request,
                     principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    job = load_job(db, principal, job_id)
    if job.user_id != principal.user.id and principal.user.role == "entity_user":
        raise HTTPException(403, "Only the person who started this clone, or an admin, can cancel it.")
    if job.status == "queued":
        job.status, job.stage, job.finished_at = "cancelled", "Cancelled", utcnow()
        _sessions.pop(job.id, None)
        _access_headers.pop(job.id, None)
        _builds.pop(job.id, None)
    elif job.status in ("running", "paused", "needs_human"):
        proc = _processes.get(job.id)
        if not proc:
            raise HTTPException(409, "This clone is finishing up and can't be cancelled now.")
        _cancelled.add(job.id)
        proc.kill()
    else:
        raise HTTPException(409, "This clone has already finished.")
    log_activity(db, principal, "site.clone_cancelled", job.folder, {"job": job.id}, request, entity_id=job.entity_id)
    db.commit()
    return {"success": True}


@router.get("/api/clone-jobs/{job_id}/screenshot/{device}")
def clone_job_screenshot(job_id: int, device: str,
                         principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    job = load_job(db, principal, job_id)
    if device not in SHOTS or device not in (job.screenshots or []):
        raise HTTPException(404, "Screenshot not found.")
    path = job_dir(job.entity_id, job.id) / "screenshots" / f"{device}.jpg"
    if not path.is_file():
        raise HTTPException(404, "Screenshot not found.")
    return FileResponse(path, media_type="image/jpeg",
                        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=86400"})


# ---- Human verification, pause and resume ----------------------------------

def _owned(job: CloneJob, principal: Principal) -> None:
    if job.user_id != principal.user.id and principal.user.role == "entity_user":
        raise HTTPException(403, "Only the person who started this clone, or an admin, can do this.")


class AuthorizeBody(BaseModel):
    confirm: bool = False


class HumanInput(BaseModel):
    type: Literal["click", "hold", "move", "scroll", "type", "key", "extend"]
    x: float = 0
    y: float = 0
    dy: float = 0
    ms: float = Field(default=0, ge=0, le=15000)
    text: Optional[str] = Field(default=None, max_length=200)
    key: Optional[str] = Field(default=None, max_length=20)


@router.post("/api/clone-jobs/{job_id}/authorize")
def authorize_verification(job_id: int, body: AuthorizeBody, request: Request,
                           principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    """The person confirms they own the site or have permission. Only then is the check shown."""
    job = load_job(db, principal, job_id)
    _owned(job, principal)
    if job.status not in ("needs_human", "paused"):
        raise HTTPException(409, "This clone is not waiting for a check.")
    if not body.confirm:
        raise HTTPException(400, "Confirm that you own this site or have the owner's permission.")
    (control_dir(job) / "authorized").write_text(utcnow().isoformat(), "utf-8")
    log_activity(db, principal, "site.clone_authorized", job.folder, {"job": job.id, "url": job.url},
                 request, entity_id=job.entity_id)
    db.commit()
    return {"success": True}


@router.post("/api/clone-jobs/{job_id}/ready")
def live_ready(job_id: int, principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    """The live view has loaded in the person's browser: only now does the check's countdown start."""
    job = load_job(db, principal, job_id)
    _owned(job, principal)
    if job.status not in ("needs_human", "paused") or not (control_dir(job) / "authorized").is_file():
        raise HTTPException(409, "This clone is not waiting for a check.")
    (control_dir(job) / "ready").write_text(utcnow().isoformat(), "utf-8")
    return {"success": True}


@router.get("/api/clone-jobs/{job_id}/events")
def verification_events(job_id: int, principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    """The detailed verification log for this job (owner / admin only)."""
    job = load_job(db, principal, job_id)
    _owned(job, principal)
    path = control_dir(job) / "events.log"
    lines = path.read_text("utf-8", errors="replace").splitlines()[-300:] if path.is_file() else []
    return {"success": True, "events": [json.loads(x) for x in lines if x.startswith("{")]}


@router.get("/api/clone-jobs/{job_id}/live")
def live_view(job_id: int, principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    job = load_job(db, principal, job_id)
    _owned(job, principal)
    path = control_dir(job) / "live.jpg"
    if job.status not in ("needs_human", "paused") or not (control_dir(job) / "authorized").is_file() or not path.is_file():
        raise HTTPException(404, "No live view right now.")
    try:
        data = path.read_bytes()
    except OSError:
        raise HTTPException(404, "No live view right now.")
    return Response(data, media_type="image/jpeg", headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})


@router.post("/api/clone-jobs/{job_id}/input")
def live_input(job_id: int, body: HumanInput, principal: Principal = Depends(current_principal),
               db: Session = Depends(get_db)):
    """A click, key press or scroll from the person completing the check."""
    job = load_job(db, principal, job_id)
    _owned(job, principal)
    inbox = control_dir(job) / "inbox"
    if job.status != "needs_human" or not (control_dir(job) / "authorized").is_file() or not inbox.is_dir():
        raise HTTPException(409, "This clone is not waiting for a check.")
    if len(list(inbox.iterdir())) >= 40:
        raise HTTPException(429, "Too many actions at once.")
    name = f"{time.time_ns()}.json"
    tmp = inbox / f".{name}"
    tmp.write_text(json.dumps(body.model_dump(exclude_none=True)), "utf-8")
    tmp.rename(inbox / name)
    return {"success": True}


@router.post("/api/clone-jobs/{job_id}/pause")
def pause_clone_job(job_id: int, request: Request, principal: Principal = Depends(current_principal),
                    db: Session = Depends(get_db)):
    job = load_job(db, principal, job_id)
    _owned(job, principal)
    if job.status not in ("running", "needs_human") or job.id not in _processes:
        raise HTTPException(409, "Only a clone that is running can be paused.")
    (control_dir(job) / "pause").write_text("1", "utf-8")
    if job.id in _budgets:
        _budgets[job.id].hold()
    job.status, job.stage = "paused", "Paused"
    log_activity(db, principal, "site.clone_paused", job.folder, {"job": job.id}, request, entity_id=job.entity_id)
    db.commit()
    return {"success": True}


@router.post("/api/clone-jobs/{job_id}/resume")
def resume_clone_job(job_id: int, request: Request, principal: Principal = Depends(current_principal),
                     db: Session = Depends(get_db)):
    job = load_job(db, principal, job_id)
    _owned(job, principal)
    if job.status != "paused":
        raise HTTPException(409, "This clone is not paused.")
    (control_dir(job) / "pause").unlink(missing_ok=True)
    waiting = read_state(job).get("state") == "challenge"
    if not waiting and job.id in _budgets:
        _budgets[job.id].release()
    job.status, job.stage = ("needs_human", "Waiting for a person to complete the check") if waiting else ("running", "Resuming")
    log_activity(db, principal, "site.clone_resumed", job.folder, {"job": job.id}, request, entity_id=job.entity_id)
    db.commit()
    return {"success": True}


class BuildSiteRequest(BaseModel):
    prompt: str = Field(default="", max_length=2000)
    folderName: Optional[str] = Field(default=None, max_length=60)
    pages: Literal["landing", "site"] = "site"
    # A design to follow: a Figma link, a link to a picture of a design, or an uploaded picture (data URL).
    designUrl: Optional[str] = Field(default=None, max_length=1000)
    designImage: Optional[str] = Field(default=None, max_length=9_000_000, repr=False)
    # Used for this build only; never stored or logged.
    figmaToken: Optional[str] = Field(default=None, max_length=300, repr=False)


@router.post("/api/ai-build-jobs")
async def start_ai_build(body: BuildSiteRequest, request: Request,
                         principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    """AI Website Builder: write a new multi-page site from a description, as a background job."""
    entity_id = require_entity(principal)
    design_url = (body.designUrl or "").strip()
    if design_url and not design_url.lower().startswith("https://"):
        raise HTTPException(422, "The design link must start with https://")
    if not (design_url or body.designImage) and len(body.prompt.strip()) < 15:
        raise HTTPException(422, "Describe the website in a sentence or two, or add a design link or image.")
    folder = sanitize_folder(body.folderName or "") or f"ai_site_{int(time.time())}"
    conflict = folder_conflict(db, entity_id, folder, principal)
    if conflict:
        raise HTTPException(409, conflict)
    active = db.execute(
        select(func.count(CloneJob.id)).where(CloneJob.entity_id == entity_id, CloneJob.status.in_(ACTIVE))
    ).scalar_one()
    if active >= MAX_ACTIVE_PER_WORKSPACE:
        raise HTTPException(429, f"Your workspace already has {active} jobs running. Wait for one to finish.")
    label = body.prompt.strip()[:120] or ("design " + (design_url[:100] or "image"))
    job = CloneJob(entity_id=entity_id, user_id=principal.user.id, url=f"AI website: {label}"[:1000],
                   folder=folder, mode="ai-build", status="queued", stage="Waiting to start", progress=0)
    db.add(job)
    db.flush()
    log_activity(db, principal, "site.ai_build_started", folder,
                 {"job": job.id, "pages": body.pages, "prompt": body.prompt[:300],
                  "design": "figma" if "figma.com" in design_url.lower() else ("link" if design_url else ("image" if body.designImage else None))},
                 request, entity_id=entity_id)
    db.commit()
    _builds[job.id] = {"prompt": body.prompt.strip(), "pages": body.pages, "designLink": design_url,
                       "designImage": body.designImage or "", "figmaToken": body.figmaToken or ""}
    task = asyncio.create_task(run_job(job.id))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)
    return {"success": True, "job": job_payload(job)}
