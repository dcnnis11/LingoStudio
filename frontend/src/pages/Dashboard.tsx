import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  Lock,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { api } from '../api';
import { useSettings } from '../context/SettingsContext';
import type { LessonSummary, ModulesResponse } from '../types';

export const Dashboard: React.FC = () => {
  const { formatRu, showToast } = useSettings();
  const [data, setData] = useState<ModulesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getModules();
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fehler beim Laden');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleFreeAccess = async () => {
    if (!data) return;
    const next = !data.stats.free_access_mode;
    try {
      await api.updateSettings({ free_access_mode: next });
      showToast(next ? 'Lehrbuch-Modus aktiv: Alle 42 Lektionen offen' : 'Geführter Lernpfad aktiv');
      await load();
    } catch {
      showToast('Einstellung konnte nicht geändert werden');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-40 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] animate-pulse" />
        <div className="h-64 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="editorial-card p-6 text-center space-y-2">
        <div className="font-semibold text-[var(--crimson)]">Verbindungsfehler</div>
        <div className="text-sm text-[var(--text-muted)]">{error}</div>
      </div>
    );
  }

  const allLessons: LessonSummary[] = data.modules.flatMap((m) => m.lessons);
  const completedCount = allLessons.filter((l) => l.status === 'completed').length;
  const nextLesson =
    allLessons.find((l) => l.status === 'in_progress') ||
    allLessons.find((l) => l.status === 'available') ||
    allLessons[0];
  const overallPct = Math.round((completedCount / Math.max(1, allLessons.length)) * 100);

  return (
    <div className="space-y-8">
      {/* Hero Progress Banner */}
      <section className="editorial-card p-6 lg:p-8 relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[var(--accent-soft)] blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[var(--gold)]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Lehrbuch-Strenge · Audio-First · Zero-Typing</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">
              Dein Weg zum echten Alltagsrussisch
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              10 strukturierte Module, {allLessons.length} vollständige Lektionen mit nativer
              Sprachausgabe, interaktiven Lesetexten und FSRS-Wiederholung — von Kyrillisch (A0) bis
              zu echten Alltagsgesprächen (B1).
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {nextLesson && (
                <Link
                  to={`/lessons/${nextLesson.id}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-semibold text-sm hover:bg-[var(--accent-hover)] transition"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>
                    {completedCount > 0 ? 'Weiterlernen:' : 'Starten:'} Lektion {nextLesson.id}
                  </span>
                </Link>
              )}
              {data.stats.due_reviews > 0 && (
                <Link
                  to="/review"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm font-medium hover:border-[var(--accent)] transition"
                >
                  <RotateCcw className="w-4 h-4 text-[var(--accent)]" />
                  <span>{data.stats.due_reviews} Wiederholungen fällig</span>
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5 shrink-0 lg:w-48">
            <div className="editorial-elevated p-3 flex flex-col items-start lg:flex-row lg:items-center lg:justify-between gap-0.5 lg:gap-2 min-w-0">
              <div className="text-[0.7rem] lg:text-xs text-[var(--text-muted)] truncate">Fortschritt</div>
              <div className="text-base lg:text-lg font-bold text-[var(--sage)] whitespace-nowrap">{overallPct}%</div>
            </div>
            <div className="editorial-elevated p-3 flex flex-col items-start lg:flex-row lg:items-center lg:justify-between gap-0.5 lg:gap-2 min-w-0">
              <div className="text-[0.7rem] lg:text-xs text-[var(--text-muted)] flex items-center gap-1 whitespace-nowrap">
                <Flame className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                Streak
              </div>
              <div className="text-base lg:text-lg font-bold whitespace-nowrap">{data.stats.current_streak} T.</div>
            </div>
            <div className="editorial-elevated p-3 flex flex-col items-start lg:flex-row lg:items-center lg:justify-between gap-0.5 lg:gap-2 min-w-0">
              <div className="text-[0.7rem] lg:text-xs text-[var(--text-muted)] whitespace-nowrap">Gesamt-XP</div>
              <div className="text-base lg:text-lg font-bold text-[var(--gold)] whitespace-nowrap">{data.stats.total_xp}</div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-6 space-y-1.5">
          <div className="flex justify-between text-xs text-[var(--text-muted)]">
            <span>
              {completedCount} von {allLessons.length} Lektionen abgeschlossen
            </span>
            <span>A0 → B1</span>
          </div>
          <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
            <div
              className="h-full bg-[var(--sage)] transition-all duration-500"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Curriculum Roadmap Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Curriculum-Übersicht</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Alle 10 Module mit Lektionen, Grammatik-Briefings und Lese-Essays
          </p>
        </div>
        <button
          onClick={toggleFreeAccess}
          className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${
            data.stats.free_access_mode
              ? 'bg-[var(--gold-soft)] border-[var(--gold)]/40 text-[var(--gold)]'
              : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
          }`}
        >
          {data.stats.free_access_mode ? (
            <Unlock className="w-3.5 h-3.5" />
          ) : (
            <Lock className="w-3.5 h-3.5" />
          )}
          <span>
            {data.stats.free_access_mode
              ? 'Lehrbuch-Modus: Alle offen'
              : 'Alle Lektionen freischalten'}
          </span>
        </button>
      </div>

      {/* 10 Module Cards */}
      <div className="space-y-4">
        {data.modules.map((mod) => {
          const pct = Math.round((mod.completed_lessons / Math.max(1, mod.total_lessons)) * 100);
          return (
            <section key={mod.id} className="editorial-card p-5 lg:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[0.7rem] font-mono-code uppercase tracking-wider px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                      Modul {mod.id}
                    </span>
                    <span className="text-[0.7rem] font-semibold px-2 py-0.5 rounded-md bg-[var(--indigo-soft)] text-[var(--indigo)]">
                      {mod.level}
                    </span>
                    <span className="font-cyrillic text-xs text-[var(--text-muted)]">
                      {formatRu(mod.title_ru)}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold tracking-tight">{mod.title_de}</h3>
                  <p className="text-sm text-[var(--text-secondary)] max-w-3xl">{mod.summary_de}</p>
                </div>

                <Link
                  to={`/modules/${mod.id}`}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium transition self-start"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[var(--gold)]" />
                  <span>Lesetext & Essay</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Module Progress */}
              <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              {/* Lesson Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {mod.lessons.map((les) => {
                  const isDone = les.status === 'completed';
                  const isOpen = les.unlocked;
                  const inner = (
                    <div
                      className={`h-full p-3.5 rounded-xl border transition flex flex-col justify-between gap-2 ${
                        isDone
                          ? 'bg-[var(--sage-soft)] border-[var(--sage)]/35 hover:border-[var(--sage)]'
                          : isOpen
                          ? 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] hover:border-[var(--accent)]'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[0.7rem] font-mono-code text-[var(--text-muted)]">
                          L{String(les.id).padStart(2, '0')}
                        </span>
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--sage)] shrink-0" />
                        ) : isOpen ? (
                          <PlayCircle className="w-4 h-4 text-[var(--accent)] shrink-0" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-semibold leading-snug text-[var(--text-primary)]">
                          {les.title_de}
                        </div>
                        <div className="font-cyrillic text-xs text-[var(--text-muted)] mt-0.5">
                          {formatRu(les.title_ru)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[0.7rem] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]/60">
                        <span>{les.vocab_count} Wörter</span>
                        <span>{les.exercise_count} Übungen</span>
                        <span>{les.estimated_minutes} Min.</span>
                      </div>
                    </div>
                  );

                  return isOpen ? (
                    <Link key={les.id} to={`/lessons/${les.id}`} className="block h-full">
                      {inner}
                    </Link>
                  ) : (
                    <div key={les.id} className="h-full cursor-not-allowed">
                      {inner}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
