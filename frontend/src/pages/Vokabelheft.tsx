import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookOpen, Save, Search } from 'lucide-react';
import { api } from '../api';
import { AudioPlayer } from '../components/AudioPlayer';
import { GrammarBadges } from '../components/GrammarBadges';
import { useSettings } from '../context/SettingsContext';
import type { CustomVocabItem, VokabelheftItem } from '../types';

export const Vokabelheft: React.FC = () => {
  const { formatRu, showToast } = useSettings();
  const [items, setItems] = useState<VokabelheftItem[]>([]);
  const [customItems, setCustomItems] = useState<CustomVocabItem[]>([]);
  const [totalUnlocked, setTotalUnlocked] = useState(0);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [posFilter, setPosFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [aspectFilter, setAspectFilter] = useState('');
  const [masteryFilter, setMasteryFilter] = useState('');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const load = async () => {
    setLoading(true);
    const params: Record<string, string> = {};
    if (q.trim()) params.q = q.trim();
    if (moduleFilter) params.module_id = moduleFilter;
    if (posFilter) params.pos = posFilter;
    if (genderFilter) params.gender = genderFilter;
    if (aspectFilter) params.aspect = aspectFilter;
    if (masteryFilter) params.mastery = masteryFilter;
    if (onlyBookmarked) params.bookmarked = 'true';
    try {
      const res = await api.getVokabelheft(params);
      setItems(res.items);
      setCustomItems(res.custom_items);
      setTotalUnlocked(res.total_unlocked);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(load, 160);
    return () => window.clearTimeout(t);
  }, [q, moduleFilter, posFilter, genderFilter, aspectFilter, masteryFilter, onlyBookmarked]);

  const toggleBookmark = async (item: VokabelheftItem) => {
    const next = !item.bookmarked;
    try {
      await api.updateVocab(item.vocab_id, { bookmarked: next });
      setItems((prev) =>
        prev.map((x) => (x.vocab_id === item.vocab_id ? { ...x, bookmarked: next } : x))
      );
    } catch {
      showToast('Lesezeichen konnte nicht aktualisiert werden');
    }
  };

  const saveNote = async (vocabId: string) => {
    try {
      await api.updateVocab(vocabId, { user_note: noteDraft });
      setItems((prev) =>
        prev.map((x) => (x.vocab_id === vocabId ? { ...x, user_note: noteDraft } : x))
      );
      setEditingNoteId(null);
      showToast('Notiz gespeichert & nach Obsidian synchronisiert');
    } catch {
      showToast('Notiz konnte nicht gespeichert werden');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-wider font-semibold text-[var(--gold)] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Automatisch synchronisiertes Vokabelheft</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">Vokabelheft</h1>
        </div>
        <div className="text-xs text-[var(--text-muted)]">
          Freigeschaltet: <strong className="text-[var(--text-primary)]">{totalUnlocked}</strong>
          {' · '}Treffer: <strong className="text-[var(--text-primary)]">{items.length}</strong>
        </div>
      </header>

      {/* Search & Filters */}
      <div className="editorial-card p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Suche auf Kyrillisch, Transliteration (z. B. privet, moloko) oder Deutsch …"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          >
            <option value="">Alle Module</option>
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i} value={String(i)}>
                Modul {i}
              </option>
            ))}
          </select>

          <select
            value={posFilter}
            onChange={(e) => setPosFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          >
            <option value="">Alle Wortarten</option>
            <option value="noun">Substantiv</option>
            <option value="verb">Verb</option>
            <option value="adjective">Adjektiv</option>
            <option value="adverb">Adverb</option>
            <option value="preposition">Präposition</option>
            <option value="pronoun">Pronomen</option>
            <option value="particle">Partikel</option>
            <option value="phrase">Wendung</option>
          </select>

          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          >
            <option value="">Alle Genera</option>
            <option value="m">Maskulin (m)</option>
            <option value="f">Feminin (f)</option>
            <option value="n">Neutrum (n)</option>
            <option value="pl">Plural (pl)</option>
          </select>

          <select
            value={aspectFilter}
            onChange={(e) => setAspectFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          >
            <option value="">Alle Aspekte</option>
            <option value="impf">НСВ (unvollendet)</option>
            <option value="pf">СВ (vollendet)</option>
          </select>

          <select
            value={masteryFilter}
            onChange={(e) => setMasteryFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          >
            <option value="">Alle FSRS-Stufen</option>
            <option value="Neu">Neu</option>
            <option value="Lernphase">Lernphase</option>
            <option value="In Übung">In Übung</option>
            <option value="Gefestigt">Gefestigt</option>
            <option value="Gemeistert">Gemeistert</option>
          </select>

          <button
            onClick={() => setOnlyBookmarked((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition ${
              onlyBookmarked
                ? 'bg-[var(--gold-soft)] border-[var(--gold)]/40 text-[var(--gold)]'
                : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Gemerkt
          </button>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="h-48 editorial-card animate-pulse" />
      ) : totalUnlocked === 0 && customItems.length === 0 ? (
        <div className="editorial-card p-8 text-center space-y-3">
          <div className="text-lg font-bold">Dein Vokabelheft ist noch leer</div>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
            Sobald du eine Lektion abschließt oder ein Wort in einem Lesetext anklickst und speicherst,
            erscheint es hier automatisch — inklusive Grammatikdaten, Audio und Obsidian-Export.
          </p>
          <Link
            to="/lessons/1"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white text-sm font-semibold hover:bg-[var(--accent-hover)] transition"
          >
            Zu Lektion 1 starten
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((entry) => {
            const v = entry.vocab;
            const isEditing = editingNoteId === entry.vocab_id;
            return (
              <article key={entry.vocab_id} className="editorial-card p-4 lg:p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-cyrillic text-xl font-bold text-[var(--text-primary)]">
                        {formatRu(v.word)}
                      </span>
                      <span className="text-xs font-mono-code text-[var(--text-muted)]">
                        /{v.transliteration}/
                      </span>
                      <span className="text-[0.68rem] px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                        {entry.mastery}
                      </span>
                      <span className="text-[0.68rem] text-[var(--text-muted)]">
                        M{entry.module_id} · L{entry.lesson_id}
                      </span>
                    </div>
                    <div className="text-base font-semibold text-[var(--text-primary)]">
                      {v.german}
                    </div>
                    <GrammarBadges item={v} />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <AudioPlayer text={v.word} voice={v.voice} compact />
                    <button
                      onClick={() => toggleBookmark(entry)}
                      className={`p-1.5 rounded-full border transition cursor-pointer ${
                        entry.bookmarked
                          ? 'bg-[var(--gold-soft)] border-[var(--gold)]/40 text-[var(--gold)]'
                          : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                      title="Merken"
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${entry.bookmarked ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Rich Grammatical Metadata */}
                {(v.pos === 'noun' || v.pos === 'verb' || v.grammar.notes) && (
                  <div className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] rounded-lg px-3 py-2 border border-[var(--border-subtle)] flex flex-wrap gap-x-4 gap-y-1">
                    {v.pos === 'noun' && (
                      <>
                        <span>
                          Gen. Sg.: <strong className="font-cyrillic">{formatRu(v.grammar.genitive_sg || '—')}</strong>
                        </span>
                        <span>
                          Nom. Pl.: <strong className="font-cyrillic">{formatRu(v.grammar.nominative_pl || '—')}</strong>
                        </span>
                        <span>Belebtheit: {v.grammar.animate ? 'belebt' : 'unbelebt'}</span>
                      </>
                    )}
                    {v.pos === 'verb' && (
                      <>
                        {v.grammar.aspect_pair && (
                          <span>
                            Aspektpaar: <strong className="font-cyrillic">{formatRu(v.grammar.aspect_pair)}</strong>
                          </span>
                        )}
                        <span>
                          1. Sg.: <strong className="font-cyrillic">{formatRu(v.grammar.form_1sg || '—')}</strong>
                        </span>
                        <span>
                          3. Pl.: <strong className="font-cyrillic">{formatRu(v.grammar.form_3pl || '—')}</strong>
                        </span>
                        {v.grammar.case_government && (
                          <span>Rektion: {v.grammar.case_government}</span>
                        )}
                      </>
                    )}
                    {v.pos !== 'noun' && v.pos !== 'verb' && v.grammar.notes && (
                      <span>{v.grammar.notes}</span>
                    )}
                  </div>
                )}

                {/* Example Sentence */}
                <div className="flex items-start justify-between gap-2 pt-1">
                  <div className="text-xs">
                    <span className="font-cyrillic text-sm text-[var(--text-primary)]">
                      {formatRu(v.example_ru)}
                    </span>
                    <div className="text-[var(--text-muted)]">{v.example_de}</div>
                  </div>
                  <AudioPlayer text={v.example_ru} voice={v.voice} compact />
                </div>

                {/* Inline Note */}
                <div className="pt-2 border-t border-[var(--border-subtle)]">
                  {isEditing ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Persönliche Notiz / Eselsbrücke …"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--accent)] text-xs text-[var(--text-primary)] focus:outline-none"
                      />
                      <button
                        onClick={() => saveNote(entry.vocab_id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-medium cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Speichern
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingNoteId(entry.vocab_id);
                        setNoteDraft(entry.user_note || '');
                      }}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer text-left"
                    >
                      {entry.user_note ? `Notiz: ${entry.user_note}` : '+ Persönliche Notiz hinzufügen'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}

          {/* Custom Vocab imported from Obsidian */}
          {customItems.length > 0 && (
            <section className="space-y-2 pt-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--gold)]">
                Eigene Vokabeln aus Obsidian
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {customItems.map((cv) => (
                  <div key={cv.id} className="editorial-card p-4 flex items-start justify-between gap-2">
                    <div>
                      <div className="font-cyrillic text-lg font-bold">{formatRu(cv.word)}</div>
                      <div className="text-sm">{cv.german}</div>
                      {cv.grammar_note && (
                        <div className="text-xs text-[var(--text-muted)] mt-0.5">{cv.grammar_note}</div>
                      )}
                      {cv.user_note && (
                        <div className="text-xs text-[var(--text-secondary)] italic mt-1">{cv.user_note}</div>
                      )}
                    </div>
                    <AudioPlayer text={cv.word} voice="female" compact />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
