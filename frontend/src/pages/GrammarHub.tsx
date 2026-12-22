import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookText } from 'lucide-react';
import { api } from '../api';
import { MarkdownLite } from '../components/MarkdownLite';
import { MerkkastenCard } from '../components/Merkkasten';
import { useSettings } from '../context/SettingsContext';
import type { GrammarChapter } from '../types';

export const GrammarHub: React.FC = () => {
  const { formatRu } = useSettings();
  const [chapters, setChapters] = useState<GrammarChapter[]>([]);
  const [activeSlug, setActiveSlug] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getGrammar()
      .then((res) => {
        setChapters(res.chapters);
        if (res.chapters.length > 0) setActiveSlug(res.chapters[0].slug);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="h-96 editorial-card animate-pulse" />;

  const active = chapters.find((c) => c.slug === activeSlug) || chapters[0];

  return (
    <div className="space-y-6">
      <header>
        <div className="text-xs uppercase tracking-wider font-semibold text-[var(--indigo)] flex items-center gap-1.5">
          <BookText className="w-3.5 h-3.5" />
          <span>Grammatik-Kompendium</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight mt-0.5">
          Nachschlagewerk & Tabellen
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Alle 11 Referenzkapitel mit Deklinationstabellen, Verbalaspekt-Matrizen, Verben der
          Fortbewegung und Merkkästen.
        </p>
      </header>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Chapter Selector */}
        <aside className="lg:w-72 shrink-0 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
          {chapters.map((ch) => (
            <button
              key={ch.slug}
              onClick={() => setActiveSlug(ch.slug)}
              className={`shrink-0 lg:w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition cursor-pointer ${
                active?.slug === ch.slug
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)] font-semibold'
                  : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">{ch.title_de}</span>
                <span className="text-[0.65rem] font-mono-code opacity-75 shrink-0">
                  {ch.level_range}
                </span>
              </div>
            </button>
          ))}
        </aside>

        {/* Chapter Content */}
        {active && (
          <div className="flex-1 min-w-0 space-y-6">
            <section className="editorial-card p-6 lg:p-8 space-y-2">
              <span className="text-xs font-mono-code px-2 py-0.5 rounded bg-[var(--indigo-soft)] text-[var(--indigo)]">
                {active.level_range}
              </span>
              <h2 className="text-2xl font-bold tracking-tight pt-1">{active.title_de}</h2>
              <p className="text-sm text-[var(--text-secondary)]">{active.summary_de}</p>
            </section>

            {active.sections.map((sec, si) => (
              <section key={si} className="editorial-card p-5 lg:p-7 space-y-4">
                <h3 className="text-lg font-bold">{sec.heading_de}</h3>
                <MarkdownLite content={sec.body_md} />

                {sec.tables.map((tbl, ti) => (
                  <div key={ti} className="space-y-1.5 pt-2">
                    <div className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                      {tbl.caption_de}
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                      <table className="w-full text-sm">
                        <thead className="bg-[var(--bg-elevated)]">
                          <tr>
                            {tbl.headers.map((h, hi) => (
                              <th
                                key={hi}
                                className="text-left px-3.5 py-2.5 font-semibold text-[var(--text-primary)] whitespace-nowrap"
                              >
                                {formatRu(h)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {tbl.rows.map((row, ri) => (
                            <tr key={ri} className="border-t border-[var(--border-subtle)]">
                              {row.map((cell, ci) => (
                                <td
                                  key={ci}
                                  className="px-3.5 py-2 text-[var(--text-secondary)] whitespace-nowrap"
                                >
                                  {formatRu(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </section>
            ))}

            {active.merkkaesten.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {active.merkkaesten.map((mk, i) => (
                  <MerkkastenCard key={i} item={mk} />
                ))}
              </div>
            )}

            {active.related_lessons.length > 0 && (
              <section className="editorial-card p-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[var(--text-muted)] mr-1">
                  Zugehörige Lektionen:
                </span>
                {active.related_lessons.map((lid) => (
                  <Link
                    key={lid}
                    to={`/lessons/${lid}`}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs font-mono-code transition"
                  >
                    L{String(lid).padStart(2, '0')}
                  </Link>
                ))}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
