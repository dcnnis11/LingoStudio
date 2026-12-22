export type VoiceType = 'male' | 'female';
export type PlaybackSpeed = 0.75 | 1.0 | 1.25;
export type ThemeMode = 'dark' | 'light';

export interface UserStats {
  total_xp: number;
  current_streak: number;
  longest_streak: number;
  last_study_date?: string | null;
  free_access_mode: boolean;
  due_reviews: number;
  completed_lessons?: number;
  total_lessons?: number;
  unlocked_vocab?: number;
  total_unique_vocab?: number;
}

export interface LessonSummary {
  id: number;
  module_id?: number;
  title_de: string;
  title_ru: string;
  subtitle_de: string;
  level: string;
  estimated_minutes: number;
  xp_reward: number;
  vocab_count: number;
  exercise_count: number;
  has_reading?: boolean;
  status: 'locked' | 'available' | 'in_progress' | 'completed';
  unlocked: boolean;
  score_pct: number;
}

export interface ModuleSummary {
  id: number;
  slug: string;
  title_de: string;
  title_ru: string;
  level: string;
  summary_de: string;
  learning_goals: string[];
  completed_lessons: number;
  total_lessons: number;
  reading_essay_title_de: string;
  lessons: LessonSummary[];
}

export interface ModulesResponse {
  language_code: string;
  stats: UserStats;
  modules: ModuleSummary[];
}

export interface Merkkasten {
  kind: 'merksatz' | 'achtung' | 'eselsbruecke' | 'kultur';
  title_de: string;
  body_md: string;
}

export interface GrammarExample {
  ru: string;
  de: string;
  note_de: string;
  voice: VoiceType;
}

export interface GrammarSection {
  heading_de: string;
  body_md: string;
  examples: GrammarExample[];
}

export interface VocabGrammar {
  gender?: 'm' | 'f' | 'n' | 'pl' | null;
  genitive_sg?: string | null;
  nominative_pl?: string | null;
  animate?: boolean | null;
  aspect?: 'impf' | 'pf' | 'biaspectual' | null;
  aspect_pair?: string | null;
  conjugation?: 'I' | 'II' | 'irreg' | null;
  form_1sg?: string | null;
  form_3pl?: string | null;
  case_government?: string | null;
  cases?: string[] | null;
  notes?: string | null;
}

export interface VocabItem {
  id: string;
  word: string;
  plain: string;
  transliteration: string;
  german: string;
  pos: string;
  grammar: VocabGrammar;
  example_ru: string;
  example_de: string;
  voice: VoiceType;
}

export interface DialogueLine {
  speaker: string;
  voice: VoiceType;
  ru: string;
  de: string;
  note_de: string;
}

export interface Dialogue {
  id: string;
  title_de: string;
  title_ru: string;
  context_de: string;
  lines: DialogueLine[];
}

export interface ReadingPassage {
  id: string;
  title_de: string;
  title_ru: string;
  text_ru: string;
  translation_de: string;
  notes_de: string;
}

export type Exercise =
  | {
      id: string;
      type: 'audio_comprehension';
      subtype: 'meaning' | 'transcript' | 'logical_reply';
      prompt_de: string;
      audio_text_ru: string;
      voice: VoiceType;
      options: string[];
      correct_index: number;
      explanation_de: string;
    }
  | {
      id: string;
      type: 'word_bank';
      prompt_de: string;
      target_tokens: string[];
      distractors: string[];
      translation_ru: string;
      voice: VoiceType;
      explanation_de: string;
    }
  | {
      id: string;
      type: 'grammar_cloze';
      prompt_de: string;
      sentence_ru: string;
      sentence_de: string;
      options: string[];
      correct_index: number;
      voice: VoiceType;
      explanation_de: string;
    }
  | {
      id: string;
      type: 'reading_comprehension';
      prompt_de: string;
      passage_ru: string;
      question_de: string;
      options: string[];
      correct_index: number;
      explanation_de: string;
    }
  | {
      id: string;
      type: 'minimal_pair';
      prompt_de: string;
      audio_text_ru: string;
      voice: VoiceType;
      phonetic_focus_de: string;
      options: { ru: string; plain: string; german: string }[];
      correct_index: number;
      explanation_de: string;
    }
  | {
      id: string;
      type: 'matching_pairs';
      mode: 'audio_cyrillic' | 'cyrillic_german' | 'nom_case';
      prompt_de: string;
      pairs: { left: string; right: string; audio_ru?: string | null }[];
      voice: VoiceType;
      explanation_de: string;
    };

export interface LessonDetail {
  id: number;
  module_id: number;
  title_de: string;
  title_ru: string;
  subtitle_de: string;
  level: string;
  estimated_minutes: number;
  xp_reward: number;
  summary_de: string;
  grammar_sections: GrammarSection[];
  merkkaesten: Merkkasten[];
  cultural_note: { title_de: string; body_md: string };
  vocabulary: VocabItem[];
  dialogues: Dialogue[];
  reading_passage?: ReadingPassage | null;
  exercises: Exercise[];
  progress: {
    status: string;
    score_pct: number;
    xp_earned: number;
    exercises_completed: number;
  };
  user_note: string;
  unlocked_vocab_ids: string[];
}

export interface ModuleDetail {
  id: number;
  slug: string;
  title_de: string;
  title_ru: string;
  level: string;
  summary_de: string;
  learning_goals: string[];
  reading_essay: {
    id: string;
    title_de: string;
    title_ru: string;
    theme: string;
    text_ru: string;
    translation_de: string;
    cultural_context_de: string;
    glossary: { word: string; plain: string; german: string; note: string }[];
    comprehension_questions: {
      question_de: string;
      options: string[];
      correct_index: number;
      explanation_de: string;
    }[];
  };
  lessons: LessonSummary[];
}

export interface VokabelheftItem {
  vocab_id: string;
  module_id: number;
  lesson_id: number;
  lesson_title_de: string;
  source: string;
  bookmarked: boolean;
  user_note: string;
  unlocked_at: string | null;
  mastery: string;
  fsrs: {
    state: number;
    reps: number;
    lapses: number;
    scheduled_days: number;
    due_at: string | null;
  };
  vocab: VocabItem;
}

export interface CustomVocabItem {
  id: number;
  word: string;
  plain: string;
  german: string;
  pos: string;
  grammar_note: string;
  user_note: string;
}

export interface ReviewCard {
  card_id: number;
  item_type: 'vocab' | 'exercise';
  item_id: string;
  lesson_id: number;
  state: number;
  reps: number;
  lapses: number;
  scheduled_days: number;
  mastery: string;
  intervals: Record<string, string>;
  payload: {
    vocab?: VocabItem;
    exercise?: Exercise;
    lesson_id: number;
    module_id?: number;
    lesson_title_de?: string;
  };
}

export interface GrammarChapter {
  id: number;
  slug: string;
  filename: string;
  title_de: string;
  level_range: string;
  summary_de: string;
  sections: {
    heading_de: string;
    body_md: string;
    tables: { caption_de: string; headers: string[]; rows: string[][] }[];
  }[];
  merkkaesten: Merkkasten[];
  related_lessons: number[];
}

export interface RootFamily {
  id: string;
  root_ru: string;
  core_meaning_de: string;
  explanation_de: string;
  derivations: {
    prefix: string;
    word_ru: string;
    plain: string;
    aspect: string;
    german: string;
    nuance_de: string;
    example_ru: string;
    example_de: string;
    voice: VoiceType;
  }[];
}
