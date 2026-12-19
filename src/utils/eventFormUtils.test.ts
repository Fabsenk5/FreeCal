import { describe, it, expect } from 'vitest';
import { addHours, convertTo24Hour, formatDateForInput, suggestStartTime } from './eventFormUtils';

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
});
