from __future__ import annotations

from typing import Annotated, Literal, Union
from pydantic import BaseModel, Field, field_validator


VoiceType = Literal["male", "female"]
PosType = Literal[
    "noun",
    "verb",
    "adjective",
    "adverb",
    "preposition",
    "pronoun",
    "conjunction",
    "particle",
    "numeral",
    "phrase",
]
MerkkastenKind = Literal["merksatz", "achtung", "eselsbruecke", "kultur"]
LevelType = Literal["A0", "A0–A1", "A1", "A1–A2", "A2", "A2–B1", "B1"]


class ModuleMeta(BaseModel):
    id: int = Field(ge=0, le=9)
    slug: str
    title_de: str
    title_ru: str
    level: str
    lesson_ids: list[int]


class LanguageMeta(BaseModel):
    language_code: str = "ru"
    name_de: str
    native_name: str
    level_range: str
    voices: dict[VoiceType, str]
    modules: list[ModuleMeta]


class GrammarExample(BaseModel):
    ru: str
    de: str
    note_de: str = ""
    voice: VoiceType = "female"


class GrammarSection(BaseModel):
    heading_de: str
    body_md: str
    examples: list[GrammarExample] = Field(default_factory=list)


class Merkkasten(BaseModel):
    kind: MerkkastenKind
    title_de: str
    body_md: str


class CulturalNote(BaseModel):
    title_de: str
    body_md: str


class VocabGrammar(BaseModel):
    # Noun fields
    gender: Literal["m", "f", "n", "pl"] | None = None
    genitive_sg: str | None = None
    nominative_pl: str | None = None
    animate: bool | None = None
    # Verb fields
    aspect: Literal["impf", "pf", "biaspectual"] | None = None
    aspect_pair: str | None = None
    conjugation: Literal["I", "II", "irreg"] | None = None
    form_1sg: str | None = None
    form_3pl: str | None = None
    case_government: str | None = None
    # Adjective / preposition / other fields
    cases: list[str] | None = None
    notes: str | None = None


class VocabItem(BaseModel):
    id: str
    word: str
    plain: str
    transliteration: str
    german: str
    pos: PosType
    grammar: VocabGrammar = Field(default_factory=VocabGrammar)
    example_ru: str
    example_de: str
    voice: VoiceType = "female"


class DialogueLine(BaseModel):
    speaker: str
    voice: VoiceType = "female"
    ru: str
    de: str
    note_de: str = ""


class Dialogue(BaseModel):
    id: str
    title_de: str
    title_ru: str
    context_de: str
    lines: list[DialogueLine]


class ReadingPassage(BaseModel):
    id: str
    title_de: str
    title_ru: str
    text_ru: str
    translation_de: str
    notes_de: str = ""


# --- Strictly Zero-Typing Exercise Models (6 types) ---

class AudioComprehensionExercise(BaseModel):
    id: str
    type: Literal["audio_comprehension"] = "audio_comprehension"
    subtype: Literal["meaning", "transcript", "logical_reply"] = "meaning"
    prompt_de: str
    audio_text_ru: str
    voice: VoiceType = "female"
    options: list[str] = Field(min_length=3, max_length=5)
    correct_index: int = Field(ge=0)
    explanation_de: str

    @field_validator("correct_index")
    @classmethod
    def check_index(cls, v: int, info):
        opts = info.data.get("options")
        if opts is not None and v >= len(opts):
            raise ValueError(f"correct_index {v} out of range for {len(opts)} options")
        return v


class WordBankExercise(BaseModel):
    id: str
    type: Literal["word_bank"] = "word_bank"
    prompt_de: str
    target_tokens: list[str] = Field(min_length=2)
    distractors: list[str] = Field(min_length=1)
    translation_ru: str
    voice: VoiceType = "female"
    explanation_de: str


class GrammarClozeExercise(BaseModel):
    id: str
    type: Literal["grammar_cloze"] = "grammar_cloze"
    prompt_de: str
    sentence_ru: str
    sentence_de: str
    options: list[str] = Field(min_length=3, max_length=5)
    correct_index: int = Field(ge=0)
    voice: VoiceType = "female"
    explanation_de: str

    @field_validator("correct_index")
    @classmethod
    def check_index(cls, v: int, info):
        opts = info.data.get("options")
        if opts is not None and v >= len(opts):
            raise ValueError(f"correct_index {v} out of range for {len(opts)} options")
        return v


class ReadingComprehensionExercise(BaseModel):
    id: str
    type: Literal["reading_comprehension"] = "reading_comprehension"
    prompt_de: str
    passage_ru: str
    question_de: str
    options: list[str] = Field(min_length=3, max_length=5)
    correct_index: int = Field(ge=0)
    explanation_de: str

    @field_validator("correct_index")
    @classmethod
    def check_index(cls, v: int, info):
        opts = info.data.get("options")
        if opts is not None and v >= len(opts):
            raise ValueError(f"correct_index {v} out of range for {len(opts)} options")
        return v


class MinimalPairOption(BaseModel):
    ru: str
    plain: str
    german: str


class MinimalPairExercise(BaseModel):
    id: str
    type: Literal["minimal_pair"] = "minimal_pair"
    prompt_de: str
    audio_text_ru: str
    voice: VoiceType = "female"
    phonetic_focus_de: str
    options: list[MinimalPairOption] = Field(min_length=2, max_length=4)
    correct_index: int = Field(ge=0)
    explanation_de: str

    @field_validator("correct_index")
    @classmethod
    def check_index(cls, v: int, info):
        opts = info.data.get("options")
        if opts is not None and v >= len(opts):
            raise ValueError(f"correct_index {v} out of range for {len(opts)} options")
        return v


class MatchingPair(BaseModel):
    left: str
    right: str
    audio_ru: str | None = None


class MatchingPairsExercise(BaseModel):
    id: str
    type: Literal["matching_pairs"] = "matching_pairs"
    mode: Literal["audio_cyrillic", "cyrillic_german", "nom_case"] = "cyrillic_german"
    prompt_de: str
    pairs: list[MatchingPair] = Field(min_length=3, max_length=6)
    voice: VoiceType = "female"
    explanation_de: str


Exercise = Annotated[
    Union[
        AudioComprehensionExercise,
        WordBankExercise,
        GrammarClozeExercise,
        ReadingComprehensionExercise,
        MinimalPairExercise,
        MatchingPairsExercise,
    ],
    Field(discriminator="type"),
]


class Lesson(BaseModel):
    id: int = Field(ge=1, le=42)
    module_id: int = Field(ge=0, le=9)
    language_code: str = "ru"
    title_de: str
    title_ru: str
    subtitle_de: str
    level: str
    estimated_minutes: int = Field(ge=10, le=60)
    xp_reward: int = Field(ge=50, le=300)
    summary_de: str
    grammar_sections: list[GrammarSection] = Field(min_length=1)
    merkkaesten: list[Merkkasten] = Field(min_length=2)
    cultural_note: CulturalNote
    vocabulary: list[VocabItem] = Field(min_length=30)
    dialogues: list[Dialogue] = Field(min_length=1)
    reading_passage: ReadingPassage | None = None
    exercises: list[Exercise] = Field(min_length=12)


class GlossaryEntry(BaseModel):
    word: str
    plain: str
    german: str
    note: str = ""


class EssayQuestion(BaseModel):
    question_de: str
    options: list[str] = Field(min_length=3, max_length=5)
    correct_index: int = Field(ge=0)
    explanation_de: str

    @field_validator("correct_index")
    @classmethod
    def check_index(cls, v: int, info):
        opts = info.data.get("options")
        if opts is not None and v >= len(opts):
            raise ValueError(f"correct_index {v} out of range for {len(opts)} options")
        return v


class ReadingEssay(BaseModel):
    id: str
    title_de: str
    title_ru: str
    theme: str
    text_ru: str
    translation_de: str
    cultural_context_de: str
    glossary: list[GlossaryEntry] = Field(min_length=4)
    comprehension_questions: list[EssayQuestion] = Field(min_length=3)


class Module(BaseModel):
    id: int = Field(ge=0, le=9)
    language_code: str = "ru"
    slug: str
    title_de: str
    title_ru: str
    level: str
    summary_de: str
    learning_goals: list[str] = Field(min_length=2)
    lesson_ids: list[int] = Field(min_length=1)
    reading_essay: ReadingEssay


class GrammarTable(BaseModel):
    caption_de: str
    headers: list[str]
    rows: list[list[str]]


class GrammarChapterSection(BaseModel):
    heading_de: str
    body_md: str
    tables: list[GrammarTable] = Field(default_factory=list)


class GrammarChapter(BaseModel):
    id: int
    slug: str
    filename: str
    title_de: str
    level_range: str
    summary_de: str
    sections: list[GrammarChapterSection] = Field(min_length=1)
    merkkaesten: list[Merkkasten] = Field(default_factory=list)
    related_lessons: list[int] = Field(default_factory=list)


class RootDerivation(BaseModel):
    prefix: str
    word_ru: str
    plain: str
    aspect: str
    german: str
    nuance_de: str
    example_ru: str
    example_de: str
    voice: VoiceType = "female"


class RootFamily(BaseModel):
    id: str
    root_ru: str
    core_meaning_de: str
    explanation_de: str
    derivations: list[RootDerivation] = Field(min_length=4)
