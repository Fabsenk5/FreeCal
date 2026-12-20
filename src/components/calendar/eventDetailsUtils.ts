import type { EventWithAttendees } from '@/lib/api';

export interface EventPersonInfo {
  id: string;
  displayName: string;
  color: string;
}

export interface GermanDateRange {
  dateLabel: string;
  timeLabel: string;
  durationLabel: string | null;
}

const WEEKDAY_SHORT_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'] as const;

const FULL_DATE_DE = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const SHORT_DATE_NO_YEAR_DE = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

const SHORT_DATE_WITH_YEAR_DE = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const TIME_DE = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getInclusiveDaySpan(start: Date, end: Date): number {
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const diffDays = Math.round((endDay.getTime() - startDay.getTime()) / (24 * 60 * 60 * 1000));
  return diffDays + 1;
}

export function formatDurationMinutes(totalMinutes: number): string | null {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return null;
  const rounded = Math.round(totalMinutes);
  if (rounded < 60) {
    return `${rounded} Min.`;
  }
  if (rounded >= 1440 && rounded % 1440 === 0) {
    const days = rounded / 1440;
    return days === 1 ? '1 Tag' : `${days} Tage`;
  }
  const days = Math.floor(rounded / 1440);
  const remainingAfterDays = rounded % 1440;
  const hours = Math.floor(remainingAfterDays / 60);
  const minutes = remainingAfterDays % 60;

  if (days > 0) {
    const parts = [days === 1 ? '1 Tag' : `${days} Tage`];
    if (hours > 0) parts.push(`${hours} Std.`);
    if (minutes > 0) parts.push(`${minutes} Min.`);
    return parts.join(' ');
  }

  if (minutes === 0) {
    return `${hours} Std.`;
  }
  return `${hours} Std. ${minutes} Min.`;
}

export function formatGermanDateRange(
  start: Date,
  end: Date,
  isAllDay: boolean,
): GermanDateRange {
  const sameDay = isSameCalendarDay(start, end);
  let dateLabel: string;

  if (sameDay) {
    dateLabel = FULL_DATE_DE.format(start);
  } else if (start.getFullYear() === end.getFullYear()) {
    dateLabel = `${SHORT_DATE_NO_YEAR_DE.format(start)} – ${SHORT_DATE_WITH_YEAR_DE.format(end)}`;
  } else {
    dateLabel = `${SHORT_DATE_WITH_YEAR_DE.format(start)} – ${SHORT_DATE_WITH_YEAR_DE.format(end)}`;
  }

  if (isAllDay) {
    const daySpan = getInclusiveDaySpan(start, end);
    return {
      dateLabel,
      timeLabel: 'Ganztägig',
      durationLabel: !sameDay && daySpan > 1 ? `${daySpan} Tage` : null,
    };
  }

  const diffMinutes = (end.getTime() - start.getTime()) / (60 * 1000);
  const timeLabel = `${TIME_DE.format(start)} – ${TIME_DE.format(end)} Uhr`;
  return {
    dateLabel,
    timeLabel,
    durationLabel: formatDurationMinutes(diffMinutes),
  };
}

export function formatRecurrenceGerman(
  event: Pick<
    EventWithAttendees,
    'recurrence_type' | 'recurrence_interval' | 'recurrence_days' | 'recurrence_end_date'
  >,
): string | null {
  const type = event.recurrence_type;
  if (!type || type === 'none') return null;

  const interval = event.recurrence_interval && event.recurrence_interval > 1
    ? event.recurrence_interval
    : 1;

  let text: string;
  switch (type) {
    case 'daily':
      text = interval > 1 ? `Alle ${interval} Tage` : 'Täglich';
      break;
    case 'weekly':
      text = interval > 1 ? `Alle ${interval} Wochen` : 'Wöchentlich';
      break;
    case 'monthly':
      text = interval > 1 ? `Alle ${interval} Monate` : 'Monatlich';
      break;
    case 'custom':
    default:
      text = 'Benutzerdefiniert';
      break;
  }

  if (event.recurrence_days && event.recurrence_days.length > 0) {
    const labels = event.recurrence_days
      .map((d) => Number.parseInt(d, 10))
      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      .map((d) => WEEKDAY_SHORT_DE[d]);
    if (labels.length > 0) {
      text += ` (${labels.join(', ')})`;
    }
  }

  if (event.recurrence_end_date) {
    const endDate = new Date(event.recurrence_end_date);
    if (!Number.isNaN(endDate.getTime())) {
      text += ` · bis ${endDate.toLocaleDateString('de-DE')}`;
    }
  }

  return text;
}

export function formatAlertMinutesGerman(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded <= 0) return 'Zur Startzeit';
  if (rounded < 60) return `${rounded} Min. vorher`;
  if (rounded < 1440) {
    const hours = Math.floor(rounded / 60);
    const rest = rounded % 60;
    return rest === 0 ? `${hours} Std. vorher` : `${hours} Std. ${rest} Min. vorher`;
  }
  const days = Math.round(rounded / 1440);
  return days === 1 ? '1 Tag vorher' : `${days} Tage vorher`;
}

export function parseAlertMinutesList(
  alerts: Record<string, unknown>[] | null | undefined,
): number[] {
  if (!alerts || alerts.length === 0) return [];
  const result: number[] = [];
  for (const alert of alerts) {
    const raw = alert?.minutes;
    if (raw === null || raw === undefined || raw === '') continue;
    const num = Number(raw);
    if (Number.isFinite(num) && num >= 0) {
      result.push(num);
    }
  }
  return result;
}

export function normalizeSafeUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function buildMapsUrl(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.trim())}`;
}

export function buildEventShareText(
  event: Pick<
    EventWithAttendees,
    | 'title'
    | 'start_time'
    | 'end_time'
    | 'is_all_day'
    | 'recurrence_type'
    | 'recurrence_interval'
    | 'recurrence_days'
    | 'recurrence_end_date'
    | 'location'
    | 'url'
    | 'description'
  >,
): string {
  const start = new Date(event.start_time);
  const end = new Date(event.end_time);
  const { dateLabel, timeLabel } = formatGermanDateRange(start, end, event.is_all_day);
  const recurrence = formatRecurrenceGerman(event);

  const lines: string[] = [
    event.title.trim() || 'Termin',
    `📅 ${dateLabel} · ${timeLabel}`,
  ];

  if (recurrence) {
    lines.push(`🔁 ${recurrence}`);
  }
  if (event.location?.trim()) {
    lines.push(`📍 ${event.location.trim()}`);
  }
  if (event.url?.trim()) {
    lines.push(`🔗 ${event.url.trim()}`);
  }
  if (event.description?.trim()) {
    lines.push('', event.description.trim());
  }

  return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback for older WebViews / non-secure contexts
    }
  }

  if (typeof document === 'undefined') return false;

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.readOnly = true;
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';

  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}
