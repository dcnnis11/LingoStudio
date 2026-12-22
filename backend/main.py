from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.config import settings
from backend.curriculum_loader import load_curriculum
from backend.database import init_db
from backend.routers import lessons, reference, review, vokabelheft

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db()
    load_curriculum(settings.default_lang, force=True)
    logger.info("LingoStudio backend ready on http://%s:%d", settings.host, settings.port)
    yield


app = FastAPI(
    title="LingoStudio API",
    version="1.0.0",
    description="High-density textbook-grade language learning platform (first language: Russian)",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(lessons.router)
app.include_router(vokabelheft.router)
app.include_router(review.router)
app.include_router(reference.router)


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "lingostudio", "version": "1.0.0"}


# Serve built frontend statically from FastAPI (single port over Tailscale)
dist_dir: Path = settings.frontend_dist
if (dist_dir / "assets").exists():
    app.mount("/assets", StaticFiles(directory=dist_dir / "assets"), name="assets")


@app.get("/{full_path:path}")
async def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found")
    if dist_dir.exists():
        candidate = (dist_dir / full_path).resolve()
        if (
            full_path
            and candidate.is_file()
            and str(candidate).startswith(str(dist_dir.resolve()))
        ):
            return FileResponse(candidate)
        index_file = dist_dir / "index.html"
        if index_file.exists():
            return FileResponse(index_file)
    return {
        "service": "LingoStudio",
        "message": "Frontend not built yet. Run `cd frontend && npm run build`.",
    }
