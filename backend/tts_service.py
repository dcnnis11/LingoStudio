from __future__ import annotations

import asyncio
import hashlib
import logging
import random
import subprocess
import wave
from pathlib import Path
from typing import Any

import edge_tts

from backend.config import settings
from backend.language_adapter import get_adapter

logger = logging.getLogger(__name__)

_GLOBAL_SEMAPHORE = asyncio.Semaphore(4)
_KEY_LOCKS: dict[str, asyncio.Lock] = {}
_PIPER_VOICES: dict[str, Any] = {}
_PIPER_LOAD_LOCKS: dict[str, asyncio.Lock] = {}

_PIPER_MODELS_RU = {
    "male": "ru_RU-dmitri-medium.onnx",
    "female": "ru_RU-irina-medium.onnx",
}


def _get_lock(key: str) -> asyncio.Lock:
    lock = _KEY_LOCKS.get(key)
    if lock is None:
        lock = asyncio.Lock()
        _KEY_LOCKS[key] = lock
    return lock


def _get_piper_model_path(voice: str, lang: str) -> Path | None:
    if lang != "ru":
        return None
    filename = _PIPER_MODELS_RU.get(voice, _PIPER_MODELS_RU["female"])
    model_path = settings.data_dir / "piper_models" / filename
    return model_path if model_path.exists() and model_path.stat().st_size > 1_000_000 else None


def _synthesize_piper_sync(clean_text: str, model_path: Path, target_path: Path) -> None:
    from piper_tts import PiperVoice

    key = str(model_path)
    pv = _PIPER_VOICES.get(key)
    if pv is None:
        pv = PiperVoice.load(str(model_path))
        _PIPER_VOICES[key] = pv

    tmp_wav = target_path.with_suffix(".wav.tmp")
    tmp_mp3 = target_path.with_suffix(".mp3.tmp")
    try:
        with wave.open(str(tmp_wav), "wb") as wf:
            pv.synthesize_wav(clean_text, wf)
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-i",
                str(tmp_wav),
                "-codec:a",
                "libmp3lame",
                "-qscale:a",
                "4",
                "-f",
                "mp3",
                str(tmp_mp3),
            ],
            check=True,
        )
        if not tmp_mp3.exists() or tmp_mp3.stat().st_size <= 256:
            raise RuntimeError("Piper MP3 output was empty or too small")
        tmp_mp3.replace(target_path)
    finally:
        for p in (tmp_wav, tmp_mp3):
            if p.exists():
                try:
                    p.unlink()
                except OSError:
                    pass


async def _synthesize_piper_mp3(clean_text: str, voice: str, lang: str, target_path: Path) -> bool:
    model_path = _get_piper_model_path(voice, lang)
    if model_path is None:
        return False
    # Serialize first-time model load per voice to avoid duplicate RAM load
    load_key = str(model_path)
    lock = _PIPER_LOAD_LOCKS.get(load_key)
    if lock is None:
        lock = asyncio.Lock()
        _PIPER_LOAD_LOCKS[load_key] = lock
    if load_key not in _PIPER_VOICES:
        async with lock:
            if load_key not in _PIPER_VOICES:
                from piper_tts import PiperVoice

                _PIPER_VOICES[load_key] = await asyncio.to_thread(PiperVoice.load, str(model_path))

    await asyncio.to_thread(_synthesize_piper_sync, clean_text, model_path, target_path)
    return True


def compute_cache_path(text: str, voice: str = "female", lang: str = "ru") -> tuple[str, str, Path]:
    adapter = get_adapter(lang)
    voice_id = adapter.default_voices.get(voice, adapter.default_voices["female"])
    clean_text = adapter.normalize_for_tts(text)
    if not clean_text:
        raise ValueError("TTS text is empty after normalization")
    digest = hashlib.sha256(f"{voice_id}:{clean_text}".encode("utf-8")).hexdigest()[:24]
    out_dir = settings.audio_dir / lang
    out_dir.mkdir(parents=True, exist_ok=True)
    return clean_text, voice_id, out_dir / f"{digest}.mp3"


async def get_or_generate_audio(
    text: str,
    voice: str = "female",
    lang: str = "ru",
    timeout_s: float | None = None,
    engine: str = "auto",
) -> tuple[Path, bool]:
    """
    Returns (mp3_path, was_cached).
    engine:
      - 'auto': try edge-tts first (2 fast attempts), fall back automatically to local neural piper-tts.
      - 'edge': edge-tts only.
      - 'piper': local neural piper-tts directly (offline, zero rate limits).
    """
    clean_text, voice_id, target_path = compute_cache_path(text, voice=voice, lang=lang)
    if target_path.exists() and target_path.stat().st_size > 256:
        return target_path, True

    eff_timeout = timeout_s if timeout_s is not None else (15.0 if len(clean_text) > 180 else 8.0)
    lock = _get_lock(target_path.name)

    async with lock:
        if target_path.exists() and target_path.stat().st_size > 256:
            return target_path, True

        if engine == "piper":
            ok = await _synthesize_piper_mp3(clean_text, voice, lang, target_path)
            if not ok:
                raise RuntimeError(f"Piper model not available for lang={lang!r}, voice={voice!r}")
            return target_path, False

        tmp_path = target_path.with_suffix(".mp3.tmp")
        last_error: Exception | None = None
        async with _GLOBAL_SEMAPHORE:
            for attempt in range(1, 3):
                try:
                    communicate = edge_tts.Communicate(text=clean_text, voice=voice_id)
                    await asyncio.wait_for(communicate.save(str(tmp_path)), timeout=eff_timeout)
                    if not tmp_path.exists() or tmp_path.stat().st_size <= 256:
                        raise RuntimeError("Generated audio file was empty or too small")
                    tmp_path.replace(target_path)
                    return target_path, False
                except Exception as exc:
                    last_error = exc
                    if tmp_path.exists():
                        try:
                            tmp_path.unlink()
                        except OSError:
                            pass
                    logger.warning(
                        "edge-tts attempt %d/2 failed for voice=%s text=%r: %s",
                        attempt, voice_id, clean_text[:60], exc or type(exc).__name__,
                    )
                    if attempt < 2:
                        await asyncio.sleep(0.4 + random.uniform(0.1, 0.3))

        if engine == "auto":
            ok = await _synthesize_piper_mp3(clean_text, voice, lang, target_path)
            if ok:
                logger.info("Fell back to local Piper TTS for voice=%s text=%r", voice, clean_text[:50])
                return target_path, False

        raise RuntimeError(f"TTS generation failed: {last_error}")
