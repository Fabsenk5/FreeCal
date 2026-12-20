import { describe, it, expect } from 'vitest';
import type { EventWithAttendees } from '@/lib/api';
import {
  addHours,
  addMinutesToDateTime,
  convertTo24Hour,
  findConflictingEvents,
  formatDateForInput,
  getQuickDateOffset,
  suggestStartTime,
} from './eventFormUtils';

function makeEvent(overrides: Partial<EventWithAttendees> = {}): EventWithAttendees {
  return {
    id: 'e1',
    user_id: 'owner-1',
    title: 'Existing Event',
    description: null,
    start_time: '2026-06-10T10:00:00.000Z',
    end_time: '2026-06-10T12:00:00.000Z',
    is_all_day: false,
    recurrence_type: 'none',
    recurrence_rule: null,
    recurrence_interval: 1,
    recurrence_days: null,
    recurrence_end_date: null,
    recurrence_exceptions: null,
    imported_from_device: false,
    alerts: null,
    original_calendar_id: null,
    structured_metadata: null,
    created_at: '2026-06-01T00:00:00.000Z',
    updated_at: '2026-06-01T00:00:00.000Z',
    location: null,
    travel_time: null,
    url: null,
    is_tentative: false,
    color: 'hsl(217, 91%, 60%)',
    attendees: [],
    viewers: [],
    ...overrides,
  };
}

describe('eventFormUtils', () => {
  describe('convertTo24Hour', () => {
    it('converts AM/PM including 12 AM and 12 PM edge cases', () => {
      expect(convertTo24Hour('12:00 AM')).toBe('00:00');
      expect(convertTo24Hour('12:30 PM')).toBe('12:30');
      expect(convertTo24Hour('9:05 am')).toBe('09:05');
      expect(convertTo24Hour('7:45 PM')).toBe('19:45');
      expect(convertTo24Hour('invalid')).toBe('');
    });
  });

  describe('formatDateForInput', () => {
    it('formats local date as YYYY-MM-DD', () => {
      expect(formatDateForInput(new Date(2026, 4, 9, 14, 0))).toBe('2026-05-09');
    });
  });

  describe('suggestStartTime', () => {
    it('rounds to the next half-hour or hour and caps at 23:30', () => {
      expect(suggestStartTime(new Date(2026, 0, 1, 10, 10))).toBe('10:00');
      expect(suggestStartTime(new Date(2026, 0, 1, 10, 20))).toBe('10:30');
      expect(suggestStartTime(new Date(2026, 0, 1, 10, 50))).toBe('11:00');
      expect(suggestStartTime(new Date(2026, 0, 1, 23, 50))).toBe('23:30');
    });
  });

  describe('addHours', () => {
    it('adds hours and wraps around midnight', () => {
      expect(addHours('09:30', 2)).toBe('11:30');
      expect(addHours('23:15', 2)).toBe('01:15');
    });
  });

  describe('addMinutesToDateTime', () => {
    it('computes same-day end times and handles midnight rollover', () => {
      expect(addMinutesToDateTime('2026-06-10', '09:30', 30)).toEqual({
        endDate: '2026-06-10',
        endTime: '10:00',
      });
      expect(addMinutesToDateTime('2026-06-10', '23:00', 120)).toEqual({
        endDate: '2026-06-11',
        endTime: '01:00',
      });
    });
  });

  describe('getQuickDateOffset', () => {
    it('computes local YYYY-MM-DD offsets cleanly', () => {
      const base = new Date(2026, 5, 10); // June 10, 2026
      expect(getQuickDateOffset(0, base)).toBe('2026-06-10');
      expect(getQuickDateOffset(1, base)).toBe('2026-06-11');
      expect(getQuickDateOffset(7, base)).toBe('2026-06-17');
    });
  });

  describe('findConflictingEvents', () => {
    const start = new Date('2026-06-10T11:00:00.000Z');
    const end = new Date('2026-06-10T13:00:00.000Z');

    it('ignores viewers and declined attendees', () => {
      const viewerOnly = makeEvent({
        id: 'e-viewer',
        user_id: 'other',
        attendees: [],
        viewers: ['me', 'partner'],
      });
      const declined = makeEvent({
        id: 'e-declined',
        user_id: 'other',
        attendees: ['partner'],
        attendees_details: [{ userId: 'partner', status: 'declined' }],
      });

      const conflicts = findConflictingEvents({
        events: [viewerOnly, declined],
        start,
        end,
        currentUserId: 'me',
        selectedAttendeeIds: ['partner'],
      });

      expect(conflicts).toEqual([]);
    });

    it('detects conflicts for event owner and accepted/pending attendees', () => {
      const partnerEvent = makeEvent({
        id: 'e-partner',
        user_id: 'partner',
        attendees: ['me'],
        attendees_details: [{ userId: 'me', status: 'pending' }],
      });

      const conflicts = findConflictingEvents({
        events: [partnerEvent],
        start,
        end,
        currentUserId: 'me',
        selectedAttendeeIds: ['partner'],
      });

      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].conflictingUserIds.sort()).toEqual(['me', 'partner']);
    });

    it('excludes the event being edited and ignores back-to-back events', () => {
      const self = makeEvent({ id: 'e-self', user_id: 'me' });
      const backToBack = makeEvent({
        id: 'e-btb',
        user_id: 'me',
        start_time: '2026-06-10T13:00:00.000Z',
        end_time: '2026-06-10T14:00:00.000Z',
      });

      const conflicts = findConflictingEvents({
        events: [self, backToBack],
        start,
        end,
        currentUserId: 'me',
        selectedAttendeeIds: [],
        excludeEventId: 'e-self',
      });

      expect(conflicts).toEqual([]);
    });
  });
});
