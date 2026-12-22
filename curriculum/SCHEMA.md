# LingoStudio Canonical Curriculum JSON Schema (`ru`)

All JSON files under `curriculum/ru/` are strictly validated against Pydantic v2 models in `backend/models.py`.

## Stress Mark Rules (CRITICAL)
- Put the Unicode combining acute accent `\u0301` immediately AFTER the stressed vowel in every multi-syllable Russian word (e.g. `молоко́`, `приве́т`, `чита́ть`, `говори́ть`).
- Do NOT put `\u0301` on `ё` (it is always stressed: `её`, `идёт`, `хорошо́` — wait: `о` in `хорошо́` gets `\u0301`, `ё` in `идёт` does NOT).
- Monosyllabic words generally do not need `\u0301`.
- `plain` MUST be the exact unstressed Cyrillic word (keep `ё`, strip `\u0301`).
- Explanations, titles, notes, prompts, and translations are in **German** (academic-editorial, crisp, textbook-grade).

## 1. `curriculum/ru/meta.json`
```json
{
  "language_code": "ru",
  "name_de": "Russisch",
  "native_name": "Русский язык",
  "level_range": "A0 → B1",
  "voices": {
    "male": "ru-RU-DmitryNeural",
    "female": "ru-RU-SvetlanaNeural"
  },
  "modules": [
    { "id": 0, "slug": "kyrillisch-phonetik", "title_de": "...", "title_ru": "...", "level": "A0", "lesson_ids": [1, 2, 3] }
  ]
}
```

## 2. `curriculum/ru/modules/module_XX.json` (`XX` = `00`..`09`)
```json
{
  "id": 0,
  "language_code": "ru",
  "slug": "kyrillisch-phonetik",
  "title_de": "...",
  "title_ru": "...",
  "level": "A0",
  "summary_de": "...",
  "learning_goals": ["...", "..."],
  "lesson_ids": [1, 2, 3],
  "reading_essay": {
    "id": "ru_m00_essay",
    "title_de": "...",
    "title_ru": "...",
    "theme": "...",
    "text_ru": "Absatz 1...\n\nAbsatz 2...",
    "translation_de": "Absatz 1 DE...\n\nAbsatz 2 DE...",
    "cultural_context_de": "...",
    "glossary": [
      { "word": "сло́во", "plain": "слово", "german": "Wort", "note": "n., Gen. сло́ва" }
    ],
    "comprehension_questions": [
      { "question_de": "...", "options": ["A", "B", "C", "D"], "correct_index": 0, "explanation_de": "..." }
    ]
  }
}
```

## 3. `curriculum/ru/lessons/lesson_XX.json` (`XX` = `01`..`42`)
- **vocabulary**: **38–44 items** per lesson (validator requires >= 30, target >= 38; total unique >= 1,600).
- **exercises**: **12–18 items** per lesson (ONLY the 6 zero-typing types below! NO typing questions ever!).
- **merkkaesten**: 2–4 items (`kind`: `"merksatz"` | `"achtung"` | `"eselsbruecke"` | `"kultur"`).
- **dialogues**: 1–2 dialogues (each 6–12 lines).
- **reading_passage**: strongly recommended on >= half of all lessons.

```json
{
  "id": 1,
  "module_id": 0,
  "language_code": "ru",
  "title_de": "...",
  "title_ru": "...",
  "subtitle_de": "...",
  "level": "A0",
  "estimated_minutes": 25,
  "xp_reward": 120,
  "summary_de": "...",
  "grammar_sections": [
    {
      "heading_de": "...",
      "body_md": "Markdown mit Tabellen und Fett-/Kursivschrift...",
      "examples": [
        { "ru": "Это молоко́.", "de": "Das ist Milch.", "note_de": "Null-Kopula im Präsens", "voice": "female" }
      ]
    }
  ],
  "merkkaesten": [
    { "kind": "merksatz", "title_de": "...", "body_md": "..." },
    { "kind": "achtung", "title_de": "...", "body_md": "..." }
  ],
  "cultural_note": { "title_de": "...", "body_md": "..." },
  "vocabulary": [
    {
      "id": "ru_l01_v01",
      "word": "молоко́",
      "plain": "молоко",
      "transliteration": "moloko",
      "german": "Milch",
      "pos": "noun",
      "grammar": { "gender": "n", "genitive_sg": "молока́", "nominative_pl": "-", "animate": false },
      "example_ru": "Я пью тёплое молоко́.",
      "example_de": "Ich trinke warme Milch.",
      "voice": "female"
    },
    {
      "id": "ru_l01_v02",
      "word": "чита́ть",
      "plain": "читать",
      "transliteration": "chitat'",
      "german": "lesen",
      "pos": "verb",
      "grammar": { "aspect": "impf", "aspect_pair": "прочита́ть", "conjugation": "I", "form_1sg": "чита́ю", "form_3pl": "чита́ют", "case_government": "что? (Akk.)" },
      "example_ru": "Ве́чером я чита́ю кни́гу.",
      "example_de": "Abends lese ich ein Buch.",
      "voice": "male"
    },
    {
      "id": "ru_l01_v03",
      "word": "о́коло",
      "plain": "около",
      "transliteration": "okolo",
      "german": "in der Nähe von, neben",
      "pos": "preposition",
      "grammar": { "cases": ["Gen."], "notes": "Ortsangabe" },
      "example_ru": "Кафе́ о́коло ста́нции метро́.",
      "example_de": "Das Café ist in der Nähe der Metrostation.",
      "voice": "female"
    }
  ],
  "dialogues": [
    {
      "id": "ru_l01_d01",
      "title_de": "...",
      "title_ru": "...",
      "context_de": "...",
      "lines": [
        { "speaker": "А́нна", "voice": "female", "ru": "Приве́т!", "de": "Hallo!", "note_de": "informell (ты)" }
      ]
    }
  ],
  "reading_passage": {
    "id": "ru_l01_r01",
    "title_de": "...",
    "title_ru": "...",
    "text_ru": "...",
    "translation_de": "...",
    "notes_de": "..."
  },
  "exercises": [
    {
      "id": "ru_l01_e01",
      "type": "audio_comprehension",
      "subtype": "meaning",
      "prompt_de": "Höre den Satz und wähle die richtige Bedeutung.",
      "audio_text_ru": "...",
      "voice": "female",
      "options": ["...", "...", "...", "..."],
      "correct_index": 0,
      "explanation_de": "..."
    },
    {
      "id": "ru_l01_e02",
      "type": "word_bank",
      "prompt_de": "Baue den russischen Satz: ...",
      "target_tokens": ["Я", "чита́ю", "кни́гу."],
      "distractors": ["чита́ет", "кни́га"],
      "translation_ru": "Я чита́ю кни́гу.",
      "voice": "male",
      "explanation_de": "..."
    },
    {
      "id": "ru_l01_e03",
      "type": "grammar_cloze",
      "prompt_de": "Wähle die korrekte Form.",
      "sentence_ru": "Я живу́ в ___.",
      "sentence_de": "Ich wohne in Moskau.",
      "options": ["Москве́", "Москву́", "Москвы́", "Москва́"],
      "correct_index": 0,
      "voice": "female",
      "explanation_de": "..."
    },
    {
      "id": "ru_l01_e04",
      "type": "reading_comprehension",
      "prompt_de": "Lies den Text und beantworte die Frage.",
      "passage_ru": "...",
      "question_de": "...",
      "options": ["...", "...", "...", "..."],
      "correct_index": 0,
      "explanation_de": "..."
    },
    {
      "id": "ru_l01_e05",
      "type": "minimal_pair",
      "prompt_de": "Welches Wort hörst du?",
      "audio_text_ru": "мать",
      "voice": "female",
      "phonetic_focus_de": "Harter vs. weicher Auslaut: т / ть",
      "options": [
        { "ru": "мат", "plain": "мат", "german": "Schachmatt" },
        { "ru": "мать", "plain": "мать", "german": "Mutter" }
      ],
      "correct_index": 1,
      "explanation_de": "..."
    },
    {
      "id": "ru_l01_e06",
      "type": "matching_pairs",
      "mode": "cyrillic_german",
      "prompt_de": "Ordne die Paare richtig zu.",
      "pairs": [
        { "left": "приве́т", "right": "hallo" },
        { "left": "спаси́бо", "right": "danke" },
        { "left": "пока́", "right": "tschüss" },
        { "left": "да", "right": "ja" }
      ],
      "voice": "female",
      "explanation_de": "..."
    }
  ]
}
```
Note for `matching_pairs`: when `mode == "audio_cyrillic"`, set `left` to a short label like `"Audio 1"` or the Cyrillic word (UI hides left text and plays `audio_ru` button), `right` to Cyrillic, and MUST set `audio_ru` on every pair!

## 4. `curriculum/ru/grammar/XX_<slug>.json` (`01`..`11`)
Exact 11 files:
1. `01_cyrillic_phonetics.json` (`filename`: `"01_Kyrillisch_und_Phonetik"`)
2. `02_case_system_overview.json` (`filename`: `"02_Kasussystem_Ueberblick"`)
3. `03_nominative_accusative.json` (`filename`: `"03_Nominativ_und_Akkusativ"`)
4. `04_genitive.json` (`filename`: `"04_Genitiv"`)
5. `05_dative.json` (`filename`: `"05_Dativ"`)
6. `06_instrumental.json` (`filename`: `"06_Instrumental"`)
7. `07_prepositional.json` (`filename`: `"07_Praepositiv"`)
8. `08_verb_aspects.json` (`filename`: `"08_Verbalaspekt"`)
9. `09_verbs_of_motion.json` (`filename`: `"09_Verben_der_Fortbewegung"`)
10. `10_prefixes_word_formation.json` (`filename`: `"10_Praefixe_und_Wortbildung"`)
11. `11_numbers_time_modals.json` (`filename`: `"11_Zahlen_Zeit_und_Modalverben"`)

Fields: `id`, `slug`, `filename`, `title_de`, `level_range`, `summary_de`, `sections` (`[{heading_de, body_md, tables: [{caption_de, headers, rows}]}]`), `merkkaesten`, `related_lessons`.

## 5. `curriculum/ru/roots.json`
JSON array of 20 objects:
```json
[
  {
    "id": "root_pis",
    "root_ru": "-пис-",
    "core_meaning_de": "schreiben",
    "explanation_de": "...",
    "derivations": [
      {
        "prefix": "на-",
        "word_ru": "написа́ть",
        "plain": "написать",
        "aspect": "pf.",
        "german": "aufschreiben, fertig schreiben",
        "nuance_de": "...",
        "example_ru": "Я уже́ написа́л письмо́.",
        "example_de": "Ich habe den Brief schon geschrieben.",
        "voice": "male"
      }
    ]
  }
]
```
