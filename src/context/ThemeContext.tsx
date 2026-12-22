import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeMode = 'dark' | 'light';
export type ThemePreference = 'dark' | 'light' | 'system';

const THEME_STORAGE_KEY = 'govshield_theme_mode';
const LEGACY_THEME_KEYS = [
  'govshield_command_theme_mode',
  'govshield_command_theme',
  'govshield_console_theme',
  'govshield_corporate_theme',
] as const;
const THEME_LOCK_KEY = 'govshield_theme_user_locked';

interface ThemeContextValue {
  theme: ThemeMode;
  preference: ThemePreference;
  userLocked: boolean;
  setTheme: (next: ThemeMode, options?: { lockPreference?: boolean }) => void;
  setPreference: (next: ThemePreference) => void;
  toggleTheme: () => void;
  applyPortalDefaultTheme: (portalDefault: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readSystemTheme(): ThemeMode {
  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'dark';
  }
}

function readInitialPreference(): ThemePreference {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    for (const legacyKey of LEGACY_THEME_KEYS) {
      const legacyVal = window.localStorage.getItem(legacyKey);
      if (legacyVal === 'light' || legacyVal === 'dark' || legacyVal === 'system') {
        window.localStorage.setItem(THEME_STORAGE_KEY, legacyVal);
        return legacyVal;
      }
    }
  } catch {
    // Ignore restricted storage contexts
  }
  return 'dark';
}

function readInitialLocked(): boolean {
  try {
    if (window.localStorage.getItem(THEME_LOCK_KEY) === 'true') return true;
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return true;
    for (const legacyKey of LEGACY_THEME_KEYS) {
      const legacyVal = window.localStorage.getItem(legacyKey);
      if (legacyVal === 'light' || legacyVal === 'dark' || legacyVal === 'system') return true;
    }
    return false;
  } catch {
    return false;
  }
}

function applyThemeToDocument(theme: ThemeMode): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#080C14' : '#F8FAFC');
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreferenceState] = useState<ThemePreference>(readInitialPreference);
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(readSystemTheme);
  const [userLocked, setUserLocked] = useState<boolean>(readInitialLocked);

  const resolvedTheme: ThemeMode = preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
    if (userLocked) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, preference);
      } catch {
        // Ignore restricted storage contexts
      }
    }
  }, [preference, resolvedTheme, userLocked]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    setUserLocked(true);
    try {
      window.localStorage.setItem(THEME_LOCK_KEY, 'true');
    } catch {
      // Ignore restricted storage contexts
    }
  }, []);

  const setTheme = useCallback((next: ThemeMode, options?: { lockPreference?: boolean }) => {
    setPreferenceState(next);
    if (options?.lockPreference !== false) {
      setUserLocked(true);
      try {
        window.localStorage.setItem(THEME_LOCK_KEY, 'true');
      } catch {
        // Ignore restricted storage contexts
      }
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setPreferenceState((prev) => {
      const currentResolved = prev === 'system' ? readSystemTheme() : prev;
      return currentResolved === 'dark' ? 'light' : 'dark';
    });
    setUserLocked(true);
    try {
      window.localStorage.setItem(THEME_LOCK_KEY, 'true');
    } catch {
      // Ignore restricted storage contexts
    }
  }, []);

  const applyPortalDefaultTheme = useCallback(
    (portalDefault: ThemeMode) => {
      if (!userLocked && preference !== 'system') {
        setPreferenceState(portalDefault);
      }
    },
    [userLocked, preference],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: resolvedTheme,
      preference,
      userLocked,
      setTheme,
      setPreference,
      toggleTheme,
      applyPortalDefaultTheme,
    }),
    [resolvedTheme, preference, userLocked, setTheme, setPreference, toggleTheme, applyPortalDefaultTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
