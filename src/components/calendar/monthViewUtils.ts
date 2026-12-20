import type { CalendarEvent } from '@/data/mockData';

/** Format a local Date as a YYYY-MM-DD lookup key. */
export function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Index events into a Map keyed by local YYYY-MM-DD once per month/events
 * change instead of filtering all events inside every calendar cell.
 */
export function indexEventsByDay(
  events: CalendarEvent[],
  rangeStart: Date,
  rangeEnd: Date,
): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  const minDay = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate());
  const maxDay = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), rangeEnd.getDate());

  for (const event of events) {
    const startRaw = new Date(event.startDate);
    const endRaw = new Date(event.endDate);
    const startDay = new Date(startRaw.getFullYear(), startRaw.getMonth(), startRaw.getDate());
    const endDay = new Date(endRaw.getFullYear(), endRaw.getMonth(), endRaw.getDate());

    const cursor = startDay < minDay ? new Date(minDay) : startDay;
    const stop = endDay > maxDay ? maxDay : endDay;

    while (cursor <= stop) {
      const key = toLocalDayKey(cursor);
      const bucket = map.get(key);
      if (bucket) {
        bucket.push(event);
      } else {
        map.set(key, [event]);
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  return map;
}
