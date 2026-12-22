import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    computeFreeTimeSlots,
    eventBlocksUser,
    mergeIntervals,
} from './freeTimeUtils';

describe('freeTimeUtils', () => {
    it('blocks time only for owners and accepted attendees (never viewers/pending/declined)', () => {
        const event = {
            user_id: 'owner-1',
            start_time: '2026-12-22T10:00:00.000Z',
            end_time: '2026-12-22T11:00:00.000Z',
            attendees_details: [
                { user_id: 'accepted-1', status: 'accepted' },
                { user_id: 'pending-1', status: 'pending' },
                { user_id: 'declined-1', status: 'declined' },
            ],
        };

        assert.equal(eventBlocksUser(event, 'owner-1'), true);
        assert.equal(eventBlocksUser(event, 'accepted-1'), true);
        assert.equal(eventBlocksUser(event, 'pending-1'), false);
        assert.equal(eventBlocksUser(event, 'declined-1'), false);
        assert.equal(eventBlocksUser(event, 'viewer-1'), false);
    });

    it('merges overlapping and adjacent busy intervals', () => {
        const merged = mergeIntervals([
            { start: new Date('2026-12-22T09:00:00Z'), end: new Date('2026-12-22T10:30:00Z') },
            { start: new Date('2026-12-22T10:00:00Z'), end: new Date('2026-12-22T11:00:00Z') },
            { start: new Date('2026-12-22T11:00:00Z'), end: new Date('2026-12-22T11:30:00Z') },
            { start: new Date('2026-12-22T14:00:00Z'), end: new Date('2026-12-22T15:00:00Z') },
        ]);

        assert.equal(merged.length, 2);
        assert.equal(merged[0].start.toISOString(), '2026-12-22T09:00:00.000Z');
        assert.equal(merged[0].end.toISOString(), '2026-12-22T11:30:00.000Z');
        assert.equal(merged[1].start.toISOString(), '2026-12-22T14:00:00.000Z');
        assert.equal(merged[1].end.toISOString(), '2026-12-22T15:00:00.000Z');
    });

    it('computes free slots clipped to daily window and min duration', () => {
        const slots = computeFreeTimeSlots({
            rangeStart: new Date('2026-12-22T00:00:00Z'),
            rangeEnd: new Date('2026-12-22T23:59:59Z'),
            busyIntervals: [
                { start: new Date('2026-12-22T09:00:00Z'), end: new Date('2026-12-22T12:00:00Z') },
                { start: new Date('2026-12-22T12:15:00Z'), end: new Date('2026-12-22T13:00:00Z') },
            ],
            minDurationMinutes: 30,
            dayStartHour: 8,
            dayEndHour: 15,
        });

        assert.deepEqual(slots, [
            {
                start: '2026-12-22T08:00:00.000Z',
                end: '2026-12-22T09:00:00.000Z',
                duration_minutes: 60,
            },
            {
                start: '2026-12-22T13:00:00.000Z',
                end: '2026-12-22T15:00:00.000Z',
                duration_minutes: 120,
            },
        ]);
    });
});
