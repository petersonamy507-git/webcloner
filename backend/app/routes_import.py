"""
Import a saved copy of a website (a browser "Save page" export, a SingleFile .html, or a .zip of
a saved site). For sites that do not allow cloning: the owner or a permitted person saves the
site from their own browser and it is added here like any cloned site.
"""
import shutil
import time
import zipfile
from pathlib import Path, PurePosixPath
from types import SimpleNamespace

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy.orm import Session

from app.auth import Principal, current_principal, log_activity, require_entity, sanitize_folder
from app.config import CLONED_DIR
from app.db import get_db
from app.routes_clone_jobs import folder_conflict, register_clone

router = APIRouter()

MAX_UPLOAD = 100 * 1024 * 1024
MAX_UNZIPPED = 400 * 1024 * 1024
MAX_FILES = 8000
BLOCKED_EXT = {".php", ".phtml", ".phar", ".py", ".sh", ".exe", ".bat", ".cmd", ".jsp", ".asp", ".aspx", ".cgi"}


def _unzip(archive: Path, target: Path) -> None:
    with zipfile.ZipFile(archive) as zf:
        infos = [i for i in zf.infolist() if not i.is_dir() and not i.filename.startswith("__MACOSX/")]
        if len(infos) > MAX_FILES or sum(i.file_size for i in infos) > MAX_UNZIPPED:
            raise HTTPException(413, "That archive is too large to import.")
        for info in infos:
            rel = PurePosixPath(info.filename)
            if rel.is_absolute() or ".." in rel.parts or (info.external_attr >> 28) == 0xA:  # path escape / symlink
                raise HTTPException(400, "The archive contains unsafe paths.")
            if rel.suffix.lower() in BLOCKED_EXT or rel.name.startswith("."):
                continue  # server-side code and hidden files are not imported
            dest = target / Path(*rel.parts)
            dest.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info) as src, open(dest, "wb") as out:
                shutil.copyfileobj(src, out)


def _flatten_and_index(target: Path) -> None:
    """A zip often wraps everything in one folder; make index.html sit at the top."""
    entries = [p for p in target.iterdir() if not p.name.startswith(".")]
    if len(entries) == 1 and entries[0].is_dir():
        inner = entries[0]
        for child in list(inner.iterdir()):
            shutil.move(str(child), str(target / child.name))
        inner.rmdir()
    if not (target / "index.html").is_file():
        pages = sorted(p for p in target.glob("*.htm*") if p.is_file())
        if len(pages) == 1:
            pages[0].rename(target / "index.html")
        else:
            raise HTTPException(400, "No index.html found. Include the saved page's main HTML file.")


@router.post("/api/import-site")
async def import_site(request: Request, file: UploadFile = File(...), folderName: str = Form(""),
                      principal: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    entity_id = require_entity(principal)
    folder = sanitize_folder(folderName or "") or f"import_{int(time.time())}"
    conflict = folder_conflict(db, entity_id, folder, principal)
    if conflict:
        raise HTTPException(409, conflict)
    name = (file.filename or "").lower()
    if not name.endswith((".html", ".htm", ".zip")):
        raise HTTPException(400, "Upload a .html file or a .zip of a saved site.")
    data = await file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "The file is larger than 100 MB.")

    target = CLONED_DIR / folder
    try:
        target.mkdir(parents=True)
        if name.endswith(".zip"):
            archive = target / ".upload.zip"
            archive.write_bytes(data)
            try:
                _unzip(archive, target)
            except zipfile.BadZipFile:
                raise HTTPException(400, "That is not a valid zip file.")
            finally:
                archive.unlink(missing_ok=True)
            _flatten_and_index(target)
        else:
            (target / "index.html").write_bytes(data)
        title = ""
        try:
            import re
            m = re.search(r"<title[^>]*>(.*?)</title>", (target / "index.html").read_text("utf-8", errors="replace"), re.I | re.S)
            title = (m.group(1).strip() if m else "")[:200]
        except OSError:
            pass
        actor = SimpleNamespace(user=principal.user, entity_id=entity_id)
        register_clone(db, actor, entity_id, folder, f"import:{file.filename}"[:1000], "import", {"title": title or folder})
        log_activity(db, principal, "site.import", folder, {"file": file.filename, "bytes": len(data)}, request, entity_id=entity_id)
        db.commit()
    except Exception:
        shutil.rmtree(target, ignore_errors=True)  # never leave a half-imported folder
        raise
    return {"success": True, "folder": folder}
