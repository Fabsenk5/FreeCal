/**
 * Pure Free Time Finder utilities matching FreeCal's domain rule:
 * only the event owner and *accepted* attendees block free time.
 * Viewers, pending attendees, and declined attendees never block.
 */

export interface BlockableAttendeeDetail {
    user_id: string;
    status: string;
}

export interface BlockableEvent {
    user_id: string;
    start_time: string;
    end_time: string;
    attendees_details?: BlockableAttendeeDetail[];
}

export interface TimeInterval {
    start: Date;
    end: Date;
}

export interface FreeSlot {
    start: string;
    end: string;
    duration_minutes: number;
}

export function eventBlocksUser(event: BlockableEvent, userId: string): boolean {
    if (event.user_id === userId) return true;
    const details = event.attendees_details ?? [];
    return details.some((att) => att.user_id === userId && att.status === 'accepted');
}

export function mergeIntervals(intervals: TimeInterval[]): TimeInterval[] {
    if (intervals.length === 0) return [];
    const sorted = [...intervals]
        .filter((iv) => iv.end.getTime() > iv.start.getTime())
        .sort((a, b) => a.start.getTime() - b.start.getTime());

    if (sorted.length === 0) return [];

    const merged: TimeInterval[] = [{ start: new Date(sorted[0].start), end: new Date(sorted[0].end) }];
    for (let i = 1; i < sorted.length; i++) {
        const prev = merged[merged.length - 1];
        const curr = sorted[i];
        if (curr.start.getTime() <= prev.end.getTime()) {
            if (curr.end.getTime() > prev.end.getTime()) {
                prev.end = new Date(curr.end);
            }
        } else {
            merged.push({ start: new Date(curr.start), end: new Date(curr.end) });
        }
    }
    return merged;
}

export function computeFreeTimeSlots(params: {
    rangeStart: Date;
    rangeEnd: Date;
    busyIntervals: TimeInterval[];
    minDurationMinutes: number;
    dayStartHour: number;
    dayEndHour: number;
}): FreeSlot[] {
    const {
        rangeStart,
        rangeEnd,
        busyIntervals,
        minDurationMinutes,
        dayStartHour,
        dayEndHour,
    } = params;

    if (rangeEnd.getTime() <= rangeStart.getTime()) return [];
    const mergedBusy = mergeIntervals(busyIntervals);
    const slots: FreeSlot[] = [];

    const cursor = new Date(Date.UTC(
        rangeStart.getUTCFullYear(),
        rangeStart.getUTCMonth(),
        rangeStart.getUTCDate(),
    ));
    const endDay = Date.UTC(
        rangeEnd.getUTCFullYear(),
        rangeEnd.getUTCMonth(),
        rangeEnd.getUTCDate(),
    );

    const clampStartHour = Math.max(0, Math.min(23, Math.floor(dayStartHour)));
    const clampEndHour = Math.max(clampStartHour + 1, Math.min(24, Math.floor(dayEndHour)));

    while (cursor.getTime() <= endDay) {
        const dayWinStart = new Date(Date.UTC(
            cursor.getUTCFullYear(),
            cursor.getUTCMonth(),
            cursor.getUTCDate(),
            clampStartHour,
            0,
            0,
        ));
        const dayWinEnd = new Date(Date.UTC(
            cursor.getUTCFullYear(),
            cursor.getUTCMonth(),
            cursor.getUTCDate(),
            clampEndHour,
            0,
            0,
        ));

        const winStartMs = Math.max(dayWinStart.getTime(), rangeStart.getTime());
        const winEndMs = Math.min(dayWinEnd.getTime(), rangeEnd.getTime());

        if (winEndMs > winStartMs) {
            let freeStartMs = winStartMs;
            for (const busy of mergedBusy) {
                const bStart = busy.start.getTime();
                const bEnd = busy.end.getTime();
                if (bEnd <= freeStartMs) continue;
                if (bStart >= winEndMs) break;

                if (bStart > freeStartMs) {
                    const durationMin = Math.floor((bStart - freeStartMs) / 60000);
                    if (durationMin >= minDurationMinutes) {
                        slots.push({
                            start: new Date(freeStartMs).toISOString(),
                            end: new Date(bStart).toISOString(),
                            duration_minutes: durationMin,
                        });
                    }
                }
                freeStartMs = Math.max(freeStartMs, bEnd);
                if (freeStartMs >= winEndMs) break;
            }

            if (freeStartMs < winEndMs) {
                const durationMin = Math.floor((winEndMs - freeStartMs) / 60000);
                if (durationMin >= minDurationMinutes) {
                    slots.push({
                        start: new Date(freeStartMs).toISOString(),
                        end: new Date(winEndMs).toISOString(),
                        duration_minutes: durationMin,
                    });
                }
            }
        }

        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return slots;
}
