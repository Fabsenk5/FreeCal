import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  formatDurationMinutes,
  formatGermanDateRange,
  formatRecurrenceGerman,
  formatAlertMinutesGerman,
  parseAlertMinutesList,
  normalizeSafeUrl,
  buildMapsUrl,
  buildEventShareText,
  copyTextToClipboard,
} from './eventDetailsUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('formatDurationMinutes', () => {
  it('returns null for zero or negative durations', () => {
    expect(formatDurationMinutes(0)).toBeNull();
    expect(formatDurationMinutes(-15)).toBeNull();
    expect(formatDurationMinutes(Number.NaN)).toBeNull();
  });

  it('formats minutes, hours, mixed, and days in German', () => {
    expect(formatDurationMinutes(30)).toBe('30 Min.');
    expect(formatDurationMinutes(60)).toBe('1 Std.');
    expect(formatDurationMinutes(120)).toBe('2 Std.');
    expect(formatDurationMinutes(90)).toBe('1 Std. 30 Min.');
    expect(formatDurationMinutes(1440)).toBe('1 Tag');
    expect(formatDurationMinutes(2880)).toBe('2 Tage');
    expect(formatDurationMinutes(1530)).toBe('1 Tag 1 Std. 30 Min.');
  });
});

describe('formatGermanDateRange', () => {
  it('formats same-day timed event', () => {
    const start = new Date(2026, 11, 20, 14, 0);
    const end = new Date(2026, 11, 20, 16, 30);
    const result = formatGermanDateRange(start, end, false);
    expect(result.dateLabel).toContain('2026');
    expect(result.dateLabel).toContain('20.');
    expect(result.timeLabel).toBe('14:00 – 16:30 Uhr');
    expect(result.durationLabel).toBe('2 Std. 30 Min.');
  });

  it('formats same-day all-day event', () => {
    const start = new Date(2026, 11, 20, 0, 0);
    const end = new Date(2026, 11, 20, 23, 59);
    const result = formatGermanDateRange(start, end, true);
    expect(result.timeLabel).toBe('Ganztägig');
    expect(result.durationLabel).toBeNull();
  });

  it('formats multi-day all-day event with inclusive day span', () => {
    const start = new Date(2026, 11, 20, 0, 0);
    const end = new Date(2026, 11, 22, 23, 59);
    const result = formatGermanDateRange(start, end, true);
    expect(result.dateLabel).toContain('–');
    expect(result.timeLabel).toBe('Ganztägig');
    expect(result.durationLabel).toBe('3 Tage');
  });

  it('includes both years for cross-year multi-day events', () => {
    const start = new Date(2026, 11, 30, 18, 0);
    const end = new Date(2027, 0, 2, 12, 0);
    const result = formatGermanDateRange(start, end, false);
    expect(result.dateLabel).toContain('2026');
    expect(result.dateLabel).toContain('2027');
  });
});

describe('formatRecurrenceGerman', () => {
  it('returns null when recurrence is none', () => {
    expect(
      formatRecurrenceGerman({
        recurrence_type: 'none',
        recurrence_interval: null,
        recurrence_days: null,
        recurrence_end_date: null,
      }),
    ).toBeNull();
  });

  it('formats daily, weekly with weekdays, monthly with interval, and end date', () => {
    expect(
      formatRecurrenceGerman({
        recurrence_type: 'daily',
        recurrence_interval: 1,
        recurrence_days: null,
        recurrence_end_date: null,
      }),
    ).toBe('Täglich');

    expect(
      formatRecurrenceGerman({
        recurrence_type: 'weekly',
        recurrence_interval: 1,
        recurrence_days: ['1', '3', 'invalid'],
        recurrence_end_date: '2026-12-31T00:00:00.000Z',
      }),
    ).toMatch(/^Wöchentlich \(Mo, Mi\) · bis 31\.12\.2026$/);

    expect(
      formatRecurrenceGerman({
        recurrence_type: 'monthly',
        recurrence_interval: 2,
        recurrence_days: null,
        recurrence_end_date: null,
      }),
    ).toBe('Alle 2 Monate');
  });
});

describe('formatAlertMinutesGerman & parseAlertMinutesList', () => {
  it('formats alert offsets in German', () => {
    expect(formatAlertMinutesGerman(0)).toBe('Zur Startzeit');
    expect(formatAlertMinutesGerman(15)).toBe('15 Min. vorher');
    expect(formatAlertMinutesGerman(60)).toBe('1 Std. vorher');
    expect(formatAlertMinutesGerman(90)).toBe('1 Std. 30 Min. vorher');
    expect(formatAlertMinutesGerman(1440)).toBe('1 Tag vorher');
    expect(formatAlertMinutesGerman(2880)).toBe('2 Tage vorher');
  });

  it('parses valid alert minutes and skips invalid entries', () => {
    expect(
      parseAlertMinutesList([{ minutes: 0 }, { minutes: '15' }, { minutes: null }, { minutes: '' }, { minutes: -5 }]),
    ).toEqual([0, 15]);
    expect(parseAlertMinutesList(null)).toEqual([]);
  });
});

describe('normalizeSafeUrl', () => {
  it('allows http/https and prepends https when scheme is omitted', () => {
    expect(normalizeSafeUrl('https://example.com/path')).toBe('https://example.com/path');
    expect(normalizeSafeUrl('http://example.com')).toBe('http://example.com/');
    expect(normalizeSafeUrl('example.com/meeting')).toBe('https://example.com/meeting');
  });

  it('rejects empty and dangerous URL schemes', () => {
    expect(normalizeSafeUrl('')).toBeNull();
    expect(normalizeSafeUrl('   ')).toBeNull();
    expect(normalizeSafeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeSafeUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(normalizeSafeUrl('vbscript:msgbox(1)')).toBeNull();
  });
});

describe('buildMapsUrl', () => {
  it('encodes addresses properly', () => {
    const url = buildMapsUrl('Alexanderplatz 1, 10178 Berlin & Mitte');
    expect(url).toBe(
      'https://www.google.com/maps/search/?api=1&query=Alexanderplatz%201%2C%2010178%20Berlin%20%26%20Mitte',
    );
  });
});

describe('buildEventShareText', () => {
  it('formats a full German summary with optional fields', () => {
    const text = buildEventShareText({
      title: 'Weihnachtsmarkt',
      start_time: new Date(2026, 11, 20, 17, 0).toISOString(),
      end_time: new Date(2026, 11, 20, 20, 0).toISOString(),
      is_all_day: false,
      recurrence_type: 'weekly',
      recurrence_interval: 1,
      recurrence_days: ['0'],
      recurrence_end_date: null,
      location: 'Gendarmenmarkt, Berlin',
      url: 'https://example.com/markt',
      description: 'Glühwein trinken\nWarm anziehen!',
    });

    expect(text).toContain('Weihnachtsmarkt');
    expect(text).toContain('17:00 – 20:00 Uhr');
    expect(text).toContain('🔁 Wöchentlich (So)');
    expect(text).toContain('📍 Gendarmenmarkt, Berlin');
    expect(text).toContain('🔗 https://example.com/markt');
    expect(text).toContain('Glühwein trinken\nWarm anziehen!');
  });
});

describe('copyTextToClipboard', () => {
  it('uses navigator.clipboard.writeText when available', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    await expect(copyTextToClipboard('Hallo')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('Hallo');
  });

  it('falls back to document.execCommand when clipboard API rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const execCommand = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      value: execCommand,
      configurable: true,
    });
    await expect(copyTextToClipboard('Fallback')).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
  });
});
