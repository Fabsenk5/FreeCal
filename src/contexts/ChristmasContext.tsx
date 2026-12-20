import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ChristmasOverride = 'auto' | 'on' | 'off';

export const CHRISTMAS_OVERRIDE_STORAGE_KEY = 'freecal_christmas_override';

interface ChristmasContextValue {
  isChristmasMode: boolean;
  isInSeason: boolean;
  override: ChristmasOverride;
  toggleChristmasMode: () => void;
  resetOverride: () => void;
}

const ChristmasContext = createContext<ChristmasContextValue | undefined>(undefined);

/** Automatic Christmas season: Dec 1 through Dec 26 (inclusive) every year. */
export function isInChristmasSeason(date: Date): boolean {
  const month = date.getMonth(); // 11 = December
  const day = date.getDate();
  return month === 11 && day >= 1 && day <= 26;
}

function readStoredOverride(): ChristmasOverride {
  try {
    const raw = typeof window !== 'undefined'
      ? window.localStorage.getItem(CHRISTMAS_OVERRIDE_STORAGE_KEY)
      : null;
    if (raw === 'on' || raw === 'off' || raw === 'auto') return raw;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

function getNextSeasonBoundaryMs(now: Date): number | null {
  const year = now.getFullYear();
  const candidates = [
    new Date(year, 11, 1, 0, 0, 0, 0).getTime(),
    new Date(year, 11, 27, 0, 0, 0, 0).getTime(),
    new Date(year + 1, 11, 1, 0, 0, 0, 0).getTime(),
  ];
  const nowMs = now.getTime();
  const next = candidates.find((t) => t > nowMs);
  if (next === undefined) return null;
  const diff = next - nowMs;
  // Only schedule a timer when the boundary is within 24 hours.
  return diff <= 24 * 60 * 60 * 1000 ? diff : null;
}

export function ChristmasProvider({ children }: { children: ReactNode }) {
  const [override, setOverride] = useState<ChristmasOverride>(readStoredOverride);
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  const isInSeason = isInChristmasSeason(currentTime);
  const isChristmasMode = override === 'on' ? true : override === 'off' ? false : isInSeason;

  // Schedule a single re-evaluation when a season boundary is <24h away.
  useEffect(() => {
    const delay = getNextSeasonBoundaryMs(currentTime);
    if (delay === null) return;
    const timer = setTimeout(() => setCurrentTime(new Date()), delay + 50);
    return () => clearTimeout(timer);
  }, [currentTime]);

  // Toggle global CSS class (button snow caps) and tab favicon for Christmas mode.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('christmas-mode', isChristmasMode);

    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/x-icon"]');
    if (iconLink) {
      iconLink.href = isChristmasMode ? '/favicon/favicon.ico' : '/favicon/favicon-default.ico';
    }

    return () => {
      document.documentElement.classList.remove('christmas-mode');
    };
  }, [isChristmasMode]);

  const persistOverride = useCallback((next: ChristmasOverride) => {
    setOverride(next);
    try {
      if (next === 'auto') {
        window.localStorage.removeItem(CHRISTMAS_OVERRIDE_STORAGE_KEY);
      } else {
        window.localStorage.setItem(CHRISTMAS_OVERRIDE_STORAGE_KEY, next);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleChristmasMode = useCallback(() => {
    persistOverride(isChristmasMode ? 'off' : 'on');
  }, [isChristmasMode, persistOverride]);

  const resetOverride = useCallback(() => {
    persistOverride('auto');
  }, [persistOverride]);

  const value = useMemo<ChristmasContextValue>(
    () => ({ isChristmasMode, isInSeason, override, toggleChristmasMode, resetOverride }),
    [isChristmasMode, isInSeason, override, toggleChristmasMode, resetOverride],
  );

  return <ChristmasContext.Provider value={value}>{children}</ChristmasContext.Provider>;
}

export function useChristmas(): ChristmasContextValue {
  const ctx = useContext(ChristmasContext);
  if (ctx === undefined) {
    throw new Error('useChristmas must be used within a ChristmasProvider');
  }
  return ctx;
}
