from __future__ import annotations

from pathlib import Path
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    base_dir: Path = Path(__file__).resolve().parent.parent
    curriculum_dir: Path = base_dir / "curriculum"
    data_dir: Path = base_dir / "data"
    audio_dir: Path = base_dir / "data" / "audio"
    db_path: Path = base_dir / "data" / "lingostudio.db"
    frontend_dist: Path = base_dir / "frontend" / "dist"
    obsidian_vault_ru: Path = Path(
        "/home/dennis/Nextcloud/VMSachen/Obsidian Stuff - Kali/D's vault/Self-Learning/Lingo/Russisch"
    )
    host: str = "0.0.0.0"
    port: int = 8765
    default_lang: str = "ru"

    model_config = {"env_prefix": "LINGOSTUDIO_"}


settings = Settings()

# Ensure runtime directories exist
settings.data_dir.mkdir(parents=True, exist_ok=True)
(settings.audio_dir / "ru").mkdir(parents=True, exist_ok=True)
