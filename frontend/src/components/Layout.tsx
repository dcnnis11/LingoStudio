import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Blocks,
  BookOpen,
  BookText,
  GraduationCap,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { api } from '../api';
import { useSettings } from '../context/SettingsContext';
import type { PlaybackSpeed } from '../types';

const NAV_ITEMS = [
  { to: '/', label: 'Lernpfad', shortLabel: 'Lernpfad', Icon: GraduationCap, end: true },
  { to: '/review', label: 'Wiederholung', shortLabel: 'Review', Icon: RotateCcw, end: false, badge: true },
  { to: '/vokabelheft', label: 'Vokabelheft', shortLabel: 'Vokabeln', Icon: BookOpen, end: false },
  { to: '/grammatik', label: 'Grammatik', shortLabel: 'Grammatik', Icon: BookText, end: false },
  { to: '/wortbaukasten', label: 'Wortbaukasten', shortLabel: 'Wurzeln', Icon: Blocks, end: false },
];

export const Layout: React.FC = () => {
  const {
    showStress,
    toggleStress,
    playbackSpeed,
    setPlaybackSpeed,
    theme,
    toggleTheme,
    dueCount,
    toast,
    showToast,
  } = useSettings();
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await api.syncObsidian();
      showToast(
        `Obsidian sync OK: ${res.lesson_files} Lektionen, ${res.grammar_files} Grammatik`
      );
    } catch {
      showToast('Obsidian-Sync fehlgeschlagen');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Editorial Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-card)] sticky top-0 h-screen">
        <div className="px-5 py-6 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] flex items-center justify-center font-cyrillic text-lg font-bold text-[var(--text-primary)] relative">
              Л
              <span className="absolute top-1 right-1.5 w-1.5 h-0.5 bg-[var(--accent)] -rotate-35 rounded-full" />
            </div>
            <div>
              <div className="font-bold tracking-tight text-base leading-tight">LingoStudio</div>
              <div className="text-[0.72rem] text-[var(--text-muted)] tracking-wide">
                Russisch · A0 → B1
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ to, label, Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] border border-transparent'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4" />
                {label}
              </span>
              {badge && dueCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[0.7rem] font-semibold bg-[var(--accent)] text-white">
                  {dueCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-[var(--border-subtle)] space-y-3">
          <button
            onClick={handleSync}
            disabled={syncing}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Synchronisiere …' : 'Obsidian Sync'}</span>
          </button>
          <div className="text-[0.7rem] text-[var(--text-muted)] text-center">
            Zero-Typing · Neural TTS · FSRS
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-clip">
        {/* Persistent Top Toolbar */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-8 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/90 backdrop-blur-md flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 lg:hidden">
            <span className="font-cyrillic font-bold text-lg text-[var(--accent)]">Л</span>
            <span className="font-semibold text-sm tracking-tight">LingoStudio</span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>Aktives Sprachmodul:</span>
            <span className="text-[var(--text-primary)] font-medium font-cyrillic">
              Ру́сский язы́к
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Global Stress-Mark / Real-World Mode Toggle */}
            <button
              onClick={toggleStress}
              title={
                showStress
                  ? 'Real-World Mode aktivieren (Betonungszeichen ausblenden)'
                  : 'Betonungszeichen (Ударение) einblenden'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                showStress
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)]/35 text-[var(--accent)]'
                  : 'bg-[var(--bg-elevated)] border-[var(--border-strong)] text-[var(--text-secondary)]'
              }`}
            >
              <span className="font-cyrillic font-bold text-sm leading-none">
                {showStress ? 'а́' : 'а'}
              </span>
              <span className="hidden sm:inline">
                {showStress ? 'Ударение an' : 'Real-World'}
              </span>
            </button>

            {/* Playback Speed Toggle */}
            <div className="hidden sm:flex items-center bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg p-0.5">
              {([0.75, 1.0, 1.25] as PlaybackSpeed[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setPlaybackSpeed(s)}
                  className={`px-2 py-1 text-[0.7rem] font-mono-code rounded-md transition cursor-pointer ${
                    playbackSpeed === s
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] font-semibold shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {s === 1 ? '1.0x' : `${s}x`}
                </button>
              ))}
            </div>

            {/* Mobile Obsidian sync */}
            <button
              onClick={handleSync}
              disabled={syncing}
              className="lg:hidden p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] cursor-pointer"
              aria-label="Obsidian synchronisieren"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            </button>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
              title={theme === 'dark' ? 'Helles Papier-Theme' : 'Dunkles Editorial-Theme'}
              aria-label="Theme wechseln"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl min-w-0 mx-auto px-4 lg:px-8 py-6 pb-24 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur-md pb-safe">
        <div className="grid grid-cols-5 h-15">
          {NAV_ITEMS.map(({ to, shortLabel, Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[0.65rem] font-medium relative transition ${
                  isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`
              }
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {badge && dueCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-[var(--accent)] text-white text-[0.6rem] font-bold flex items-center justify-center">
                    {dueCount > 99 ? '99+' : dueCount}
                  </span>
                )}
              </div>
              <span className="truncate max-w-full px-1">{shortLabel}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)] shadow-[var(--shadow-card)]">
          {toast}
        </div>
      )}
    </div>
  );
};
