import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe2,
  PlayCircle,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import { AudioPlayer } from '../components/AudioPlayer';
import { MarkdownLite } from '../components/MarkdownLite';
import { RussianText } from '../components/RussianText';
import { WordPopover } from '../components/WordPopover';
import { useSettings } from '../context/SettingsContext';
import type { ModuleDetail } from '../types';

export const ModuleView: React.FC = () => {
  const { id } = useParams();
  const { formatRu } = useSettings();
  const [mod, setMod] = useState<ModuleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTranslation, setShowTranslation] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [clickedWord, setClickedWord] = useState<{ word: string; rect: DOMRect } | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setAnswers({});
    api
      .getModule(Number(id))
      .then(setMod)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="h-64 editorial-card animate-pulse" />;
  }
  if (!mod) {
    return <div className="editorial-card p-6">Modul nicht gefunden.</div>;
  }

  const essay = mod.reading_essay;
  const paragraphsRu = essay.text_ru.split(/\n\n+/).filter(Boolean);
  const paragraphsDe = essay.translation_de.split(/\n\n+/).filter(Boolean);

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Zurück zum Lernpfad
      </Link>

      <header className="editorial-card p-6 lg:p-8 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono-code px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            Modul {mod.id}
          </span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--indigo-soft)] text-[var(--indigo)]">
            {mod.level}
          </span>
        </div>
        <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">{mod.title_de}</h1>
        <div className="font-cyrillic text-lg text-[var(--text-muted)]">{formatRu(mod.title_ru)}</div>
        <p className="text-sm text-[var(--text-secondary)] max-w-3xl">{mod.summary_de}</p>

        <div className="pt-2">
          <div className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-1.5">
            Lernziele
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm text-[var(--text-secondary)]">
            {mod.learning_goals.map((g, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--sage)] shrink-0 mt-0.5" />
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </div>
      </header>

      {/* Graded Reading & Cultural Essay */}
      <section className="editorial-card p-6 lg:p-8 space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-[var(--gold)]">
            <Globe2 className="w-3.5 h-3.5" />
            <span>Lesetext & Kultur-Essay · Tippe auf jedes Wort</span>
          </div>
          <h2 className="text-xl font-bold">{essay.title_de}</h2>
          <div className="font-cyrillic text-base text-[var(--text-muted)]">{formatRu(essay.title_ru)}</div>
        </div>

        <div className="space-y-4">
          {paragraphsRu.map((para, i) => (
            <div key={i} className="editorial-elevated p-4 lg:p-5 space-y-3">
              <div className="text-[1.12rem] leading-[1.9] text-[var(--text-primary)]">
                <RussianText
                  text={para}
                  clickable
                  onWordClick={(word, rect) => setClickedWord({ word, rect })}
                />
              </div>
              <div className="flex items-center justify-end">
                <AudioPlayer text={para} voice={i % 2 === 0 ? 'female' : 'male'} compact />
              </div>
            </div>
          ))}
        </div>

        <div>
          <button
            onClick={() => setShowTranslation((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-sm font-medium hover:border-[var(--border-strong)] cursor-pointer"
          >
            {showTranslation ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>{showTranslation ? 'Deutsche Übersetzung ausblenden' : 'Deutsche Übersetzung anzeigen'}</span>
          </button>
          {showTranslation && (
            <div className="mt-3 editorial-elevated p-4 space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
              {paragraphsDe.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}
        </div>

        {/* Cultural Context */}
        <div className="rounded-xl border border-[var(--border-subtle)] border-l-4 border-l-[var(--gold)] bg-[var(--gold-soft)] p-4">
          <div className="text-xs uppercase tracking-wider font-semibold text-[var(--gold)] mb-1">
            Kultur & Geschichte
          </div>
          <MarkdownLite content={essay.cultural_context_de} />
        </div>

        {/* Glossary */}
        <div className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Glossar zum Lesetext
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-elevated)]">
                <tr>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Wort</th>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Deutsch</th>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Hinweis</th>
                  <th className="px-3.5 py-2.5 w-12" />
                </tr>
              </thead>
              <tbody>
                {essay.glossary.map((g, i) => (
                  <tr key={i} className="border-t border-[var(--border-subtle)]">
                    <td className="px-3.5 py-2 font-cyrillic font-semibold">{formatRu(g.word)}</td>
                    <td className="px-3.5 py-2 text-[var(--text-secondary)]">{g.german}</td>
                    <td className="px-3.5 py-2 text-xs text-[var(--text-muted)]">{g.note}</td>
                    <td className="px-3.5 py-2 text-right">
                      <AudioPlayer text={g.word} voice="female" compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Comprehension Quiz */}
        <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
          <h3 className="text-base font-bold">Verständnisfragen</h3>
          {essay.comprehension_questions.map((q, qi) => {
            const chosen = answers[qi];
            const answered = chosen !== undefined;
            return (
              <div key={qi} className="editorial-elevated p-4 space-y-3">
                <div className="font-medium text-sm">
                  {qi + 1}. {q.question_de}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oi) => {
                    const isTarget = oi === q.correct_index;
                    const isChosen = oi === chosen;
                    let cls = 'bg-[var(--bg-card)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]';
                    if (answered) {
                      if (isTarget) cls = 'bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--sage)]';
                      else if (isChosen) cls = 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--crimson)]';
                      else cls = 'bg-[var(--bg-card)] border-[var(--border-subtle)] opacity-55';
                    }
                    return (
                      <button
                        key={oi}
                        disabled={answered}
                        onClick={() => setAnswers((p) => ({ ...p, [qi]: oi }))}
                        className={`px-3.5 py-2.5 rounded-xl border text-left text-sm flex items-center justify-between gap-2 transition cursor-pointer ${cls}`}
                      >
                        <span>{opt}</span>
                        {answered && isTarget && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                        {answered && isChosen && !isTarget && <XCircle className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {answered && (
                  <p className="text-xs text-[var(--text-secondary)] pt-1">{q.explanation_de}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Module Lessons List */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Lektionen in diesem Modul</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {mod.lessons.map((l) => (
            <Link
              key={l.id}
              to={`/lessons/${l.id}`}
              className="editorial-card p-4 hover:border-[var(--accent)] transition flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs font-mono-code text-[var(--text-muted)]">Lektion {l.id}</div>
                <div className="font-semibold text-sm">{l.title_de}</div>
                <div className="font-cyrillic text-xs text-[var(--text-muted)]">{formatRu(l.title_ru)}</div>
              </div>
              {l.status === 'completed' ? (
                <CheckCircle2 className="w-5 h-5 text-[var(--sage)] shrink-0" />
              ) : (
                <PlayCircle className="w-5 h-5 text-[var(--accent)] shrink-0" />
              )}
            </Link>
          ))}
        </div>
      </section>

      <WordPopover
        queryWord={clickedWord?.word || null}
        anchorRect={clickedWord?.rect || null}
        onClose={() => setClickedWord(null)}
      />
    </div>
  );
};
