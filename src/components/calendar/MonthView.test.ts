import { describe, it, expect } from 'vitest';
import { indexEventsByDay, toLocalDayKey } from './monthViewUtils';
import type { CalendarEvent } from '@/data/mockData';

function makeEvent(id: string, start: Date, end: Date): CalendarEvent {
  return {
    id,
    title: id,
    startDate: start,
    endDate: end,
    isAllDay: false,
    userId: 'u1',
    attendeeIds: [],
    color: 'hsl(217, 91%, 60%)',
  };
}

describe('toLocalDayKey', () => {
  it('formats dates as zero-padded YYYY-MM-DD', () => {
    expect(toLocalDayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toLocalDayKey(new Date(2026, 11, 24))).toBe('2026-12-24');
  });
});

describe('indexEventsByDay', () => {
  it('indexes single-day and multi-day events and clamps to range', () => {
    const rangeStart = new Date(2026, 4, 1); // May 1
    const rangeEnd = new Date(2026, 4, 31); // May 31

    const single = makeEvent('single', new Date(2026, 4, 10, 9, 0), new Date(2026, 4, 10, 10, 0));
    const multi = makeEvent('multi', new Date(2026, 4, 10, 8, 0), new Date(2026, 4, 12, 18, 0));
    const spanningIn = makeEvent('span-in', new Date(2026, 3, 29, 0, 0), new Date(2026, 4, 2, 12, 0));
    const outside = makeEvent('outside', new Date(2026, 5, 5, 9, 0), new Date(2026, 5, 5, 10, 0));

    const map = indexEventsByDay([single, multi, spanningIn, outside], rangeStart, rangeEnd);

    expect(map.get('2026-04-30')).toBeUndefined();
    expect(map.get('2026-05-01')?.map(e => e.id)).toEqual(['span-in']);
    expect(map.get('2026-05-02')?.map(e => e.id)).toEqual(['span-in']);
    expect(map.get('2026-05-03')).toBeUndefined();
    expect(map.get('2026-05-10')?.map(e => e.id)).toEqual(['single', 'multi']);
    expect(map.get('2026-05-11')?.map(e => e.id)).toEqual(['multi']);
    expect(map.get('2026-05-12')?.map(e => e.id)).toEqual(['multi']);
    expect(map.get('2026-06-05')).toBeUndefined();
  });
});
