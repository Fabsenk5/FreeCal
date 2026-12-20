import type { EventWithAttendees } from '@/lib/api';

/**
 * Pure date/time & conflict-detection helper utilities used by the event
 * creation/edit form.
 */

/** Convert 12-hour time string (e.g. "2:30 PM") to 24-hour "HH:MM". */
export function convertTo24Hour(time12: string): string {
  const match = time12.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return '';

  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const period = match[3].toUpperCase();

  if (period === 'PM' && hours !== 12) {
    hours += 12;
  } else if (period === 'AM' && hours === 12) {
    hours = 0;
  }

  return `${hours.toString().padStart(2, '0')}:${minutes}`;
}

/** Format a Date for `<input type="date">` (YYYY-MM-DD) using LOCAL time. */
export function formatDateForInput(date: Date): string {
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - offset * 60 * 1000);
  return localDate.toISOString().split('T')[0];
}

/** Suggest a rounded-up start time ("HH:MM"), capped at 23:30. */
export function suggestStartTime(now: Date): string {
  const hour = now.getHours();
  const minutes = now.getMinutes();

  let suggestedHour = hour;
  let suggestedMin = 0;

  if (minutes > 45) {
    suggestedHour = hour + 1;
  } else if (minutes > 15) {
    suggestedMin = 30;
  }

  if (suggestedHour >= 24) {
    suggestedHour = 23;
    suggestedMin = 30;
  }

  return `${String(suggestedHour).padStart(2, '0')}:${String(suggestedMin).padStart(2, '0')}`;
}

/** Add hours to a "HH:MM" string, wrapping modulo 24h. */
export function addHours(timeStr: string, hours: number): string {
  const [h, m] = timeStr.split(':').map(Number);
  const newHour = (h + hours) % 24;
  return `${String(newHour).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Compute end date ("YYYY-MM-DD") and end time ("HH:MM") by adding minutes to
 * a local start date/time, rolling over midnight cleanly.
 */
export function addMinutesToDateTime(
  startDate: string,
  startTime: string,
  durationMinutes: number,
): { endDate: string; endTime: string } {
  const start = new Date(`${startDate}T${startTime}`);
  if (Number.isNaN(start.getTime())) {
    return { endDate: startDate, endTime: startTime };
  }
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const hh = String(end.getHours()).padStart(2, '0');
  const mm = String(end.getMinutes()).padStart(2, '0');
  return { endDate: formatDateForInput(end), endTime: `${hh}:${mm}` };
}

/** Return local "YYYY-MM-DD" offset by `daysOffset` days from `base` (default: today). */
export function getQuickDateOffset(daysOffset: number, base: Date = new Date()): string {
  const target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysOffset);
  return formatDateForInput(target);
}

export interface EventConflict {
  event: EventWithAttendees;
  conflictingUserIds: string[];
}

export interface FindConflictsInput {
  events: EventWithAttendees[];
  start: Date;
  end: Date;
  currentUserId: string;
  selectedAttendeeIds: string[];
  excludeEventId?: string | null;
}

/**
 * Compute overlapping events that block the current user or any selected
 * attendee.
 *
 * Domain rule: only the event owner and non-declined attendees block time.
 * Viewers and declined attendees NEVER cause a conflict.
 */
export function findConflictingEvents({
  events,
  start,
  end,
  currentUserId,
  selectedAttendeeIds,
  excludeEventId,
}: FindConflictsInput): EventConflict[] {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return [];
  }

  const relevantIds = new Set<string>([currentUserId, ...selectedAttendeeIds]);
  const results: EventConflict[] = [];

  for (const event of events) {
    if (excludeEventId && (event.id === excludeEventId || event._originalEventId === excludeEventId)) {
      continue;
    }

    const eStart = new Date(event.start_time);
    const eEnd = new Date(event.end_time);
    if (Number.isNaN(eStart.getTime()) || Number.isNaN(eEnd.getTime())) continue;

    // Strict overlap check (back-to-back events do not conflict).
    if (!(start < eEnd && end > eStart)) continue;

    const busyIds = new Set<string>([event.user_id]);
    const details = event.attendees_details;

    if (details && details.length > 0) {
      for (const detail of details) {
        const attendeeId = detail.userId ?? detail.user_id;
        if (!attendeeId) continue;
        if (detail.status !== 'declined') {
          busyIds.add(attendeeId);
        }
      }
    } else if (Array.isArray(event.attendees)) {
      for (const attendeeId of event.attendees) {
        busyIds.add(attendeeId);
      }
    }

    const conflictingUserIds: string[] = [];
    for (const uid of busyIds) {
      if (relevantIds.has(uid)) {
        conflictingUserIds.push(uid);
      }
    }

    if (conflictingUserIds.length > 0) {
      results.push({ event, conflictingUserIds });
    }
  }

  return results;
}
