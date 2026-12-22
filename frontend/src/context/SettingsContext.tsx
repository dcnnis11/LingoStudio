import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';
import type { PlaybackSpeed, ThemeMode } from '../types';

interface SettingsContextValue {
  showStress: boolean;
  setShowStress: (v: boolean) => void;
  toggleStress: () => void;
  playbackSpeed: PlaybackSpeed;
  setPlaybackSpeed: (s: PlaybackSpeed) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  dueCount: number;
  refreshStats: () => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;
  formatRu: (text: string) => string;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function stripStress(text: string): string {
  return text.replace(/\u0301/g, '').replace(/\u0300/g, '');
}

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [showStress, setShowStress] = useState<boolean>(() => {
    const saved = localStorage.getItem('ls_show_stress');
    return saved === null ? true : saved === 'true';
  });
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(() => {
    const saved = Number(localStorage.getItem('ls_speed'));
    return saved === 0.75 || saved === 1.25 ? saved : 1.0;
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('ls_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [dueCount, setDueCount] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('ls_show_stress', String(showStress));
  }, [showStress]);

  useEffect(() => {
    localStorage.setItem('ls_speed', String(playbackSpeed));
  }, [playbackSpeed]);

  useEffect(() => {
    localStorage.setItem('ls_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0E1116' : '#F7F4EC');
  }, [theme]);

  const refreshStats = async () => {
    try {
      const s = await api.getStats();
      setDueCount(s.due_reviews || 0);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    refreshStats();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  const formatRu = (text: string) => (showStress ? text : stripStress(text));

  return (
    <SettingsContext.Provider
      value={{
        showStress,
        setShowStress,
        toggleStress: () => setShowStress((v) => !v),
        playbackSpeed,
        setPlaybackSpeed,
        theme,
        toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
        dueCount,
        refreshStats,
        toast,
        showToast,
        formatRu,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
