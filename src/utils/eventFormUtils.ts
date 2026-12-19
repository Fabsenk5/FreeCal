/**
 * Pure date/time helper utilities used by the event creation/edit form.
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
