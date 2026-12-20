import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  CHRISTMAS_OVERRIDE_STORAGE_KEY,
  ChristmasProvider,
  isInChristmasSeason,
  useChristmas,
} from './ChristmasContext';

const wrapper = ({ children }: { children: ReactNode }) => (
  <ChristmasProvider>{children}</ChristmasProvider>
);

describe('ChristmasContext', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('christmas-mode');
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('detects the December 1–26 season window accurately', () => {
    expect(isInChristmasSeason(new Date(2026, 10, 30))).toBe(false);
    expect(isInChristmasSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isInChristmasSeason(new Date(2026, 11, 20))).toBe(true);
    expect(isInChristmasSeason(new Date(2026, 11, 26))).toBe(true);
    expect(isInChristmasSeason(new Date(2026, 11, 27))).toBe(false);
  });

  it('enables automatically in December and lets admin deactivate it', () => {
    vi.setSystemTime(new Date(2026, 11, 20, 10, 0, 0));
    const { result } = renderHook(() => useChristmas(), { wrapper });

    expect(result.current.isChristmasMode).toBe(true);
    expect(result.current.override).toBe('auto');
    expect(document.documentElement.classList.contains('christmas-mode')).toBe(true);

    act(() => result.current.toggleChristmasMode());
    expect(result.current.isChristmasMode).toBe(false);
    expect(result.current.override).toBe('off');
    expect(localStorage.getItem(CHRISTMAS_OVERRIDE_STORAGE_KEY)).toBe('off');
    expect(document.documentElement.classList.contains('christmas-mode')).toBe(false);

    act(() => result.current.resetOverride());
    expect(result.current.isChristmasMode).toBe(true);
    expect(result.current.override).toBe('auto');
    expect(localStorage.getItem(CHRISTMAS_OVERRIDE_STORAGE_KEY)).toBeNull();
  });

  it('stays off outside season until admin activates it', () => {
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
    const { result } = renderHook(() => useChristmas(), { wrapper });

    expect(result.current.isChristmasMode).toBe(false);
    expect(document.documentElement.classList.contains('christmas-mode')).toBe(false);

    act(() => result.current.toggleChristmasMode());
    expect(result.current.isChristmasMode).toBe(true);
    expect(result.current.override).toBe('on');
    expect(localStorage.getItem(CHRISTMAS_OVERRIDE_STORAGE_KEY)).toBe('on');
    expect(document.documentElement.classList.contains('christmas-mode')).toBe(true);
  });
});
