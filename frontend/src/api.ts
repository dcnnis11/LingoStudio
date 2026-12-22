import type {
  CustomVocabItem,
  GrammarChapter,
  LessonDetail,
  ModuleDetail,
  ModulesResponse,
  ReviewCard,
  RootFamily,
  UserStats,
  VocabItem,
  VokabelheftItem,
  VoiceType,
} from './types';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      msg = body.detail || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export function buildTtsUrl(text: string, voice: VoiceType = 'female', lang = 'ru'): string {
  const params = new URLSearchParams({ text, voice, lang });
  return `/api/tts?${params.toString()}`;
}

export const api = {
  getStats: () => fetchJson<UserStats>('/api/stats?lang=ru'),
  updateSettings: (payload: { free_access_mode: boolean }) =>
    fetchJson<{ free_access_mode: boolean }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ ...payload, lang: 'ru' }),
    }),
  getModules: () => fetchJson<ModulesResponse>('/api/modules?lang=ru'),
  getModule: (id: number) => fetchJson<ModuleDetail>(`/api/modules/${id}?lang=ru`),
  getLesson: (id: number) => fetchJson<LessonDetail>(`/api/lessons/${id}?lang=ru`),
  saveLessonNote: (id: number, user_note: string) =>
    fetchJson<{ lesson_id: number; user_note: string }>(`/api/lessons/${id}/note`, {
      method: 'PUT',
      body: JSON.stringify({ user_note, lang: 'ru' }),
    }),
  recordExerciseResult: (lessonId: number, exercise_id: string, correct: boolean) =>
    fetchJson<{ exercise_id: string; correct: boolean; enrolled_for_review: boolean }>(
      `/api/lessons/${lessonId}/exercise-result`,
      { method: 'POST', body: JSON.stringify({ exercise_id, correct, lang: 'ru' }) }
    ),
  completeLesson: (lessonId: number, score_pct: number, exercises_completed: number) =>
    fetchJson<{
      lesson_id: number;
      xp_awarded: number;
      total_xp: number;
      current_streak: number;
      next_lesson_id: number | null;
      next_unlocked: boolean;
      newly_unlocked_vocab_count: number;
      newly_unlocked_vocab: { id: string; word: string; german: string; pos: string }[];
      obsidian_synced: boolean;
    }>(`/api/lessons/${lessonId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ score_pct, exercises_completed, lang: 'ru' }),
    }),
  lookupWord: (word: string) =>
    fetchJson<{
      found: boolean;
      query: string;
      lesson_id?: number;
      module_id?: number;
      lesson_title_de?: string;
      in_vokabelheft?: boolean;
      bookmarked?: boolean;
      vocab?: VocabItem;
    }>(`/api/lookup?word=${encodeURIComponent(word)}&lang=ru`),
  getVokabelheft: (params: Record<string, string>) => {
    const qs = new URLSearchParams({ lang: 'ru', ...params }).toString();
    return fetchJson<{
      total_unlocked: number;
      filtered_count: number;
      items: VokabelheftItem[];
      custom_items: CustomVocabItem[];
    }>(`/api/vokabelheft?${qs}`);
  },
  unlockVocab: (payload: { vocab_id?: string; word?: string; source?: string; bookmarked?: boolean }) =>
    fetchJson<{ vocab_id: string; word: string; bookmarked: boolean; status: string }>(
      '/api/vokabelheft/unlock',
      { method: 'POST', body: JSON.stringify({ ...payload, lang: 'ru' }) }
    ),
  updateVocab: (vocabId: string, payload: { bookmarked?: boolean; user_note?: string }) =>
    fetchJson<{ vocab_id: string; bookmarked: boolean; user_note: string }>(
      `/api/vokabelheft/${encodeURIComponent(vocabId)}`,
      { method: 'PATCH', body: JSON.stringify({ ...payload, lang: 'ru' }) }
    ),
  getReviewQueue: (limit = 30) =>
    fetchJson<{ due_total: number; total_cards: number; returned: number; cards: ReviewCard[] }>(
      `/api/review?lang=ru&limit=${limit}`
    ),
  answerReview: (card_id: number, rating: 1 | 2 | 3 | 4) =>
    fetchJson<{
      card_id: number;
      rating: number;
      next_interval: string;
      scheduled_days: number;
      mastery: string;
      xp_gained: number;
      total_xp: number;
    }>('/api/review/answer', {
      method: 'POST',
      body: JSON.stringify({ card_id, rating, lang: 'ru' }),
    }),
  getGrammar: () => fetchJson<{ chapters: GrammarChapter[] }>('/api/grammar?lang=ru'),
  getRoots: () => fetchJson<{ roots: RootFamily[] }>('/api/roots?lang=ru'),
  syncObsidian: () =>
    fetchJson<{
      ok: boolean;
      vault_dir: string;
      grammar_files: number;
      lesson_files: number;
      essay_files: number;
      sync_imported: Record<string, number>;
    }>('/api/obsidian/sync?lang=ru', { method: 'POST' }),
};
