import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  BookText,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Globe2,
  MessageSquare,
  Play,
  Save,
  Square,
} from 'lucide-react';
import { api } from '../api';
import { AudioPlayer } from '../components/AudioPlayer';
import { ExerciseRunner } from '../components/exercises/ExerciseRunner';
import { GrammarBadges } from '../components/GrammarBadges';
import { MarkdownLite } from '../components/MarkdownLite';
import { MerkkastenCard } from '../components/Merkkasten';
import { RussianText } from '../components/RussianText';
import { WordPopover } from '../components/WordPopover';
import { useSettings } from '../context/SettingsContext';
import type { Dialogue, LessonDetail } from '../types';
import { playRussianAudio, stopCurrentAudio } from '../utils/audioManager';

type Tab = 'grammar' | 'vocab' | 'dialogue' | 'exercises';

export const LessonView: React.FC = () => {
  const { id } = useParams();
  const { formatRu, playbackSpeed, showToast } = useSettings();
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('grammar');
  const [showTranslations, setShowTranslations] = useState(true);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [playingDialogueId, setPlayingDialogueId] = useState<string | null>(null);
  const [activeLineIdx, setActiveLineIdx] = useState<number>(-1);
  const [clickedWord, setClickedWord] = useState<{ word: string; rect: DOMRect } | null>(null);
  const [showReadingDe, setShowReadingDe] = useState(false);

  const loadLesson = async (lid: number) => {
    setLoading(true);
    stopCurrentAudio();
    setPlayingDialogueId(null);
    setActiveLineIdx(-1);
    try {
      const data = await api.getLesson(lid);
      setLesson(data);
      setNoteDraft(data.user_note || '');
      setTab('grammar');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) loadLesson(Number(id));
    return () => stopCurrentAudio();
  }, [id]);

  const handleSaveNote = async () => {
    if (!lesson) return;
    setSavingNote(true);
    try {
      await api.saveLessonNote(lesson.id, noteDraft);
      showToast('Lektionsnotiz gespeichert (wird beim Obsidian-Sync übernommen)');
    } catch {
      showToast('Notiz konnte nicht gespeichert werden');
    } finally {
      setSavingNote(false);
    }
  };

  const playDialogueSequence = (dlg: Dialogue) => {
    if (playingDialogueId === dlg.id) {
      stopCurrentAudio();
      setPlayingDialogueId(null);
      setActiveLineIdx(-1);
      return;
    }
    setPlayingDialogueId(dlg.id);
    const playAt = (i: number) => {
      if (i >= dlg.lines.length) {
        setPlayingDialogueId(null);
        setActiveLineIdx(-1);
        return;
      }
      setActiveLineIdx(i);
      const ln = dlg.lines[i];
      playRussianAudio(ln.ru, ln.voice, playbackSpeed, () => {
        window.setTimeout(() => playAt(i + 1), 350);
      });
    };
    playAt(0);
  };

  if (loading) {
    return <div className="h-96 editorial-card animate-pulse" />;
  }
  if (!lesson) {
    return <div className="editorial-card p-6">Lektion nicht gefunden.</div>;
  }

  const tabs: { key: Tab; label: string; Icon: React.FC<{ className?: string }>; count?: number }[] = [
    { key: 'grammar', label: 'Grammatik', Icon: BookText },
    { key: 'vocab', label: 'Wortschatz', Icon: BookOpen, count: lesson.vocabulary.length },
    { key: 'dialogue', label: 'Dialog & Text', Icon: MessageSquare },
    { key: 'exercises', label: 'Übungen', Icon: Dumbbell, count: lesson.exercises.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Zurück zum Lernpfad
        </Link>
        <Link
          to={`/modules/${lesson.module_id}`}
          className="text-xs text-[var(--gold)] hover:underline"
        >
          Modul {lesson.module_id} Lesetext & Essay →
        </Link>
      </div>

      {/* Lesson Header */}
      <header className="editorial-card p-5 lg:p-7 space-y-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-mono-code px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            Modul {lesson.module_id} · Lektion {lesson.id}
          </span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--indigo-soft)] text-[var(--indigo)]">
            {lesson.level}
          </span>
          <span className="text-xs text-[var(--text-muted)]">
            ca. {lesson.estimated_minutes} Min. · +{lesson.xp_reward} XP
          </span>
          {lesson.progress.status === 'completed' && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--sage)] bg-[var(--sage-soft)] px-2 py-0.5 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Abgeschlossen ({lesson.progress.score_pct}%)
            </span>
          )}
        </div>
        <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">{lesson.title_de}</h1>
        <div className="font-cyrillic text-lg text-[var(--accent)]">{formatRu(lesson.title_ru)}</div>
        <p className="text-sm text-[var(--text-secondary)] max-w-3xl">{lesson.summary_de}</p>
      </header>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 border-b border-[var(--border-subtle)]">
        {tabs.map(({ key, label, Icon, count }) => (
          <button
            key={key}
            onClick={() => {
              stopCurrentAudio();
              setPlayingDialogueId(null);
              setTab(key);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-medium whitespace-nowrap border-b-2 transition cursor-pointer ${
              tab === key
                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-soft)]/50'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
            {count !== undefined && (
              <span className="text-[0.7rem] px-1.5 py-0.5 rounded-md bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: Einführung & Grammatik */}
      {tab === 'grammar' && (
        <div className="space-y-6">
          {lesson.grammar_sections.map((sec, i) => (
            <section key={i} className="editorial-card p-5 lg:p-7 space-y-4 min-w-0 max-w-full overflow-hidden">
              <h2 className="text-xl font-bold tracking-tight">{sec.heading_de}</h2>
              <MarkdownLite content={sec.body_md} />

              {sec.examples.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)]">
                    Gesprochene Beispiele
                  </div>
                  <div className="space-y-2">
                    {sec.examples.map((ex, ei) => (
                      <div
                        key={ei}
                        className="editorial-elevated p-3.5 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-cyrillic text-lg text-[var(--text-primary)]">
                            {formatRu(ex.ru)}
                          </div>
                          <div className="text-sm text-[var(--text-secondary)]">{ex.de}</div>
                          {ex.note_de && (
                            <div className="text-xs text-[var(--text-muted)] italic">
                              <MarkdownLite content={ex.note_de} className="text-xs inline-block [&_p]:m-0" />
                            </div>
                          )}
                        </div>
                        <AudioPlayer text={ex.ru} voice={ex.voice} compact />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          ))}

          {/* Merkkästen */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {lesson.merkkaesten.map((mk, i) => (
              <MerkkastenCard key={i} item={mk} />
            ))}
          </div>

          {/* Cultural Insight */}
          <section className="rounded-2xl border border-[var(--border-subtle)] border-l-4 border-l-[var(--gold)] bg-[var(--gold-soft)] p-5 lg:p-6 space-y-2">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[var(--gold)]">
              <Globe2 className="w-4 h-4" />
              <span>Kultur & Geschichte</span>
            </div>
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              {formatRu(lesson.cultural_note.title_de)}
            </h3>
            <MarkdownLite content={lesson.cultural_note.body_md} />
          </section>

          {/* Personal Note synced with Obsidian */}
          <section className="editorial-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold">Eigene Notizen (Obsidian-Sync)</div>
              <button
                onClick={handleSaveNote}
                disabled={savingNote}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs font-medium cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingNote ? 'Speichere …' : 'Speichern'}
              </button>
            </div>
            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              rows={3}
              placeholder="Eigene Eselsbrücken, Fragen oder Beobachtungen zur Lektion …"
              className="w-full rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </section>

          <div className="flex justify-end">
            <button
              onClick={() => setTab('vocab')}
              className="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-semibold text-sm hover:bg-[var(--accent-hover)] transition cursor-pointer"
            >
              Weiter zum Wortschatz ({lesson.vocabulary.length}) →
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Wortschatz */}
      {tab === 'vocab' && (
        <div className="space-y-4">
          <div className="text-sm text-[var(--text-muted)]">
            Alle {lesson.vocabulary.length} Einträge werden beim Abschluss automatisch in dein{' '}
            <Link to="/vokabelheft" className="text-[var(--accent)] hover:underline">
              Vokabelheft
            </Link>{' '}
            übernommen und für FSRS eingeplant.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {lesson.vocabulary.map((v) => (
              <div key={v.id} className="editorial-card p-4 space-y-2.5 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-cyrillic text-xl font-bold text-[var(--text-primary)]">
                        {formatRu(v.word)}
                      </div>
                      <div className="text-[0.72rem] font-mono-code text-[var(--text-muted)]">
                        /{v.transliteration}/
                      </div>
                    </div>
                    <AudioPlayer text={v.word} voice={v.voice} compact />
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">{v.german}</div>
                  <GrammarBadges item={v} />
                  {(v.grammar.genitive_sg || v.grammar.aspect_pair || v.grammar.form_1sg || v.grammar.notes) && (
                    <div className="text-xs text-[var(--text-muted)] pt-0.5">
                      {v.pos === 'noun' && (
                        <>
                          Gen. <span className="font-cyrillic text-[var(--text-secondary)]">{formatRu(v.grammar.genitive_sg || '—')}</span>
                          {' · '}
                          Pl. <span className="font-cyrillic text-[var(--text-secondary)]">{formatRu(v.grammar.nominative_pl || '—')}</span>
                        </>
                      )}
                      {v.pos === 'verb' && (
                        <>
                          {v.grammar.aspect_pair && (
                            <>
                              Paar: <span className="font-cyrillic text-[var(--text-secondary)]">{formatRu(v.grammar.aspect_pair)}</span> ·{' '}
                            </>
                          )}
                          <span className="font-cyrillic text-[var(--text-secondary)]">{formatRu(v.grammar.form_1sg || '—')}</span> /{' '}
                          <span className="font-cyrillic text-[var(--text-secondary)]">{formatRu(v.grammar.form_3pl || '—')}</span>
                          {v.grammar.case_government && <> · {v.grammar.case_government}</>}
                        </>
                      )}
                      {v.pos !== 'noun' && v.pos !== 'verb' && v.grammar.notes && (
                        <span>{v.grammar.notes}</span>
                      )}
                    </div>
                  )}
                </div>

                {/* i+1 Example Sentence */}
                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-start justify-between gap-2">
                  <div className="text-xs min-w-0">
                    <div className="font-cyrillic text-sm text-[var(--text-primary)]">
                      {formatRu(v.example_ru)}
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5">{v.example_de}</div>
                  </div>
                  <AudioPlayer text={v.example_ru} voice={v.voice} compact />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={() => setTab('dialogue')}
              className="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-semibold text-sm hover:bg-[var(--accent-hover)] transition cursor-pointer"
            >
              Weiter zu Dialog & Lesetext →
            </button>
          </div>
        </div>
      )}

      {/* Tab 3: Dialog & Lesetext */}
      {tab === 'dialogue' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs text-[var(--text-muted)]">
              Tippe auf ein beliebiges russisches Wort zum Nachschlagen und Speichern.
            </span>
            <button
              onClick={() => setShowTranslations((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-xs font-medium cursor-pointer"
            >
              {showTranslations ? 'Übersetzungen ausblenden' : 'Übersetzungen einblenden'}
            </button>
          </div>

          {lesson.dialogues.map((dlg) => {
            const isPlayingAll = playingDialogueId === dlg.id;
            return (
              <section key={dlg.id} className="editorial-card p-5 lg:p-7 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">{dlg.title_de}</h2>
                    <div className="font-cyrillic text-sm text-[var(--text-muted)]">
                      {formatRu(dlg.title_ru)}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">{dlg.context_de}</p>
                  </div>
                  <button
                    onClick={() => playDialogueSequence(dlg)}
                    className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                      isPlayingAll
                        ? 'bg-[var(--crimson-soft)] text-[var(--crimson)] border border-[var(--crimson)]/40'
                        : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
                    }`}
                  >
                    {isPlayingAll ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                    <span>{isPlayingAll ? 'Stoppen' : 'Dialog abspielen'}</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {dlg.lines.map((ln, idx) => {
                    const isActive = isPlayingAll && activeLineIdx === idx;
                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-xl border transition flex items-start justify-between gap-3 ${
                          isActive
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)]/50'
                            : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)]'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--gold)]">
                              {formatRu(ln.speaker)}
                            </span>
                            <span className="text-[0.65rem] text-[var(--text-muted)] font-cyrillic">
                              {ln.voice === 'male' ? '♂ Дмитрий' : '♀ Светлана'}
                            </span>
                          </div>
                          <div className="text-lg leading-relaxed text-[var(--text-primary)]">
                            <RussianText
                              text={ln.ru}
                              clickable
                              onWordClick={(word, rect) => setClickedWord({ word, rect })}
                            />
                          </div>
                          {showTranslations && (
                            <div className="text-sm text-[var(--text-secondary)]">{formatRu(ln.de)}</div>
                          )}
                          {ln.note_de && (
                            <div className="text-xs text-[var(--text-muted)] italic">
                              <MarkdownLite content={ln.note_de} className="text-xs [&_p]:m-0" />
                            </div>
                          )}
                        </div>
                        <AudioPlayer text={ln.ru} voice={ln.voice} compact />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {lesson.reading_passage && (
            <section className="editorial-card p-5 lg:p-7 space-y-4">
              <div className="space-y-1">
                <div className="text-xs uppercase tracking-wider font-semibold text-[var(--sage)]">
                  Lesetext zur Lektion
                </div>
                <h2 className="text-xl font-bold">{lesson.reading_passage.title_de}</h2>
                <div className="font-cyrillic text-sm text-[var(--text-muted)]">
                  {formatRu(lesson.reading_passage.title_ru)}
                </div>
              </div>

              <AudioPlayer text={lesson.reading_passage.text_ru} voice="male" label="Text vorlesen" showScrubber />

              <div className="editorial-elevated p-5 text-[1.12rem] leading-[1.9] text-[var(--text-primary)]">
                <RussianText
                  text={lesson.reading_passage.text_ru}
                  clickable
                  onWordClick={(word, rect) => setClickedWord({ word, rect })}
                />
              </div>

              {lesson.reading_passage.notes_de && (
                <div className="text-xs text-[var(--text-muted)] bg-[var(--bg-elevated)] rounded-xl p-3 border border-[var(--border-subtle)]">
                  <span className="font-semibold text-[var(--text-secondary)] block mb-1">Sprachhinweise:</span>
                  <MarkdownLite content={lesson.reading_passage.notes_de} className="text-xs" />
                </div>
              )}

              <div>
                <button
                  onClick={() => setShowReadingDe((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showReadingDe ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  {showReadingDe ? 'Übersetzung ausblenden' : 'Übersetzung anzeigen'}
                </button>
                {showReadingDe && (
                  <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed editorial-elevated p-4">
                    {lesson.reading_passage.translation_de}
                  </p>
                )}
              </div>
            </section>
          )}

          <div className="flex justify-end">
            <button
              onClick={() => setTab('exercises')}
              className="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-semibold text-sm hover:bg-[var(--accent-hover)] transition cursor-pointer"
            >
              Zu den Übungen ({lesson.exercises.length}) →
            </button>
          </div>
        </div>
      )}

      {/* Tab 4: Übungen */}
      {tab === 'exercises' && (
        <ExerciseRunner
          lessonId={lesson.id}
          exercises={lesson.exercises}
          onLessonCompleted={() => {
            api.getLesson(lesson.id).then(setLesson).catch(() => {});
          }}
        />
      )}

      <WordPopover
        queryWord={clickedWord?.word || null}
        anchorRect={clickedWord?.rect || null}
        onClose={() => setClickedWord(null)}
      />
    </div>
  );
};
