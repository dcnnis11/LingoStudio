from __future__ import annotations

import re
from abc import ABC, abstractmethod
from pathlib import Path

from backend.config import settings


class LanguageAdapter(ABC):
    """Extensible language adapter interface (prepared for adding Korean 'ko' etc.)."""

    language_code: str
    default_voices: dict[str, str]
    obsidian_export_dir: Path

    @abstractmethod
    def strip_accents(self, text: str) -> str:
        """Strip learning annotations (e.g. Russian stress marks) for display/matching."""

    @abstractmethod
    def normalize_for_tts(self, text: str) -> str:
        """Normalize text for neural TTS synthesis."""

    @abstractmethod
    def transliterate(self, text: str) -> str:
        """Produce searchable ASCII/Latin transliteration."""

    @abstractmethod
    def tokenize_words(self, text: str) -> list[str]:
        """Split text into word tokens for click-any-word lookup."""

    def normalize_search_key(self, text: str) -> str:
        return self.strip_accents(text).lower().strip()


_RU_TRANSLIT = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d",
    "е": "e", "ё": "yo", "ж": "zh", "з": "z", "и": "i",
    "й": "y", "к": "k", "л": "l", "м": "m", "н": "n",
    "о": "o", "п": "p", "р": "r", "с": "s", "т": "t",
    "у": "u", "ф": "f", "х": "kh", "ц": "ts", "ч": "ch",
    "ш": "sh", "щ": "shch", "ъ": "", "ы": "y", "ь": "",
    "э": "e", "ю": "yu", "я": "ya",
}

_RU_TRANSLIT_ALT = {
    "ё": "e", "ж": "j", "й": "j", "х": "h", "ц": "c",
    "ч": "tsch", "ш": "sch", "щ": "schtsch", "ы": "i",
    "ю": "ju", "я": "ja", "в": "w",
}


class RussianAdapter(LanguageAdapter):
    language_code = "ru"
    default_voices = {
        "male": "ru-RU-DmitryNeural",
        "female": "ru-RU-SvetlanaNeural",
    }
    obsidian_export_dir = settings.obsidian_vault_ru

    _COMBINING_ACUTE = "\u0301"
    _WORD_RE = re.compile(r"[А-Яа-яЁё\u0301]+(?:-[А-Яа-яЁё\u0301]+)*")

    def strip_accents(self, text: str) -> str:
        # Remove combining acute accent (U+0301) while keeping 'ё'/'Ё' intact!
        return text.replace(self._COMBINING_ACUTE, "").replace("\u0300", "")

    def normalize_for_tts(self, text: str) -> str:
        cleaned = self.strip_accents(text)
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        # Strip bracketed hints or markdown symbols for clean synthesis
        cleaned = cleaned.replace("___", " ")
        cleaned = re.sub(r"[*_`#]", "", cleaned)
        return cleaned

    def transliterate(self, text: str) -> str:
        plain = self.strip_accents(text).lower()
        return "".join(_RU_TRANSLIT.get(ch, ch) for ch in plain)

    def transliterate_de(self, text: str) -> str:
        plain = self.strip_accents(text).lower()
        return "".join(_RU_TRANSLIT_ALT.get(ch, _RU_TRANSLIT.get(ch, ch)) for ch in plain)

    def tokenize_words(self, text: str) -> list[str]:
        return self._WORD_RE.findall(text)

    def normalize_search_key(self, text: str) -> str:
        plain = self.strip_accents(text).lower().strip()
        return plain.replace("ё", "е")

    def candidate_stems(self, word: str) -> list[str]:
        """Generate stem candidates for Russian click-any-word lookup."""
        clean = self.strip_accents(word).lower().strip(".,!?;:\"'«»()—–-… ")
        if not clean:
            return []
        candidates = [clean]
        if "ё" in clean:
            candidates.append(clean.replace("ё", "е"))
        # Common Russian inflectional endings (ordered longest first)
        endings = (
            "ами", "ями", "ого", "его", "ому", "ему", "ыми", "ими",
            "ешь", "ёшь", "ишь", "ете", "ёте", "ите", "уют", "ают", "яют",
            "ать", "ять", "еть", "ить", "ова", "ева",
            "ом", "ем", "ой", "ей", "ам", "ям", "ах", "ях",
            "ов", "ев", "ий", "ый", "ая", "яя", "ое", "ее", "ые", "ие",
            "ую", "юю", "ть", "ся", "сь", "ла", "ло", "ли",
            "а", "я", "о", "е", "и", "ы", "у", "ю", "ь",
        )
        for end in endings:
            if clean.endswith(end) and len(clean) - len(end) >= 2:
                stem = clean[: -len(end)]
                if stem not in candidates:
                    candidates.append(stem)
        return candidates


_ADAPTERS: dict[str, LanguageAdapter] = {
    "ru": RussianAdapter(),
}


def register_adapter(adapter: LanguageAdapter) -> None:
    _ADAPTERS[adapter.language_code] = adapter


def get_adapter(lang: str = "ru") -> LanguageAdapter:
    adapter = _ADAPTERS.get(lang)
    if adapter is None:
        raise ValueError(f"Unsupported language code: {lang!r}")
    return adapter
