import { supabaseAdmin } from '../../db/supabaseAdmin';
import type { AgentUser } from '../../middleware/agentAuth';
import { getAcceptedContactIds } from './contactsService';
import {
    AgentError,
    asOptionalPositiveNumber,
    asOptionalTrimmedString,
    asStringArray,
    assertIsoDate,
    assertNonEmptyString,
    assertUuid,
} from './errors';
import { computeFreeTimeSlots, eventBlocksUser, type TimeInterval } from './freeTimeUtils';

interface EventRow {
    id: string;
    user_id: string;
    title: string;
    description: string | null;
    start_time: string;
    end_time: string;
    is_all_day: boolean;
    color: string;
    recurrence_type: string;
    recurrence_days: string[] | null;
    recurrence_interval: number | null;
    recurrence_end_date: string | null;
    recurrence_exceptions: string[] | null;
    location: string | null;
    url: string | null;
    is_tentative: boolean | null;
    travel_time: string | null;
    created_at: string;
    updated_at: string;
}

interface AttendeeRow {
    id: string;
    event_id: string;
    user_id: string;
    status: string;
    is_editor?: boolean;
}

interface ViewerRow {
    event_id: string;
    user_id: string;
    is_editor?: boolean;
}

type EventAccessRole = 'owner' | 'editor' | 'attendee' | 'viewer';

const VALID_RECURRENCE = new Set(['none', 'daily', 'weekly', 'monthly', 'custom']);

async function getAccessibleEventIdSet(userId: string): Promise<Set<string>> {
    const [ownedRes, attRes, viewRes] = await Promise.all([
        supabaseAdmin.from('events').select('id').eq('user_id', userId),
        supabaseAdmin.from('event_attendees').select('event_id').eq('user_id', userId),
        supabaseAdmin.from('event_viewers').select('event_id').eq('user_id', userId),
    ]);

    if (ownedRes.error) throw new AgentError(500, `Failed to load owned events: ${ownedRes.error.message}`);
    if (attRes.error) throw new AgentError(500, `Failed to load attended events: ${attRes.error.message}`);
    if (viewRes.error) throw new AgentError(500, `Failed to load viewed events: ${viewRes.error.message}`);

    const ids = new Set<string>();
    for (const row of (ownedRes.data ?? []) as { id: string }[]) ids.add(row.id);
    for (const row of (attRes.data ?? []) as { event_id: string }[]) ids.add(row.event_id);
    for (const row of (viewRes.data ?? []) as { event_id: string }[]) ids.add(row.event_id);
    return ids;
}

async function assertEventAccessible(
    user: AgentUser,
    eventId: string,
): Promise<{ event: EventRow; role: EventAccessRole }> {
    const validId = assertUuid(eventId, 'event_id');
    const { data, error } = await supabaseAdmin
        .from('events')
        .select('*')
        .eq('id', validId)
        .maybeSingle();

    if (error) throw new AgentError(500, `Failed to load event: ${error.message}`);
    if (!data) throw new AgentError(404, 'Event not found');

    const event = data as EventRow;
    if (event.user_id === user.id) {
        return { event, role: 'owner' };
    }

    const [attRes, viewRes] = await Promise.all([
        supabaseAdmin
            .from('event_attendees')
            .select('status, is_editor')
            .eq('event_id', validId)
            .eq('user_id', user.id)
            .maybeSingle(),
        supabaseAdmin
            .from('event_viewers')
            .select('is_editor')
            .eq('event_id', validId)
            .eq('user_id', user.id)
            .maybeSingle(),
    ]);

    if (attRes.data) {
        return {
            event,
            role: (attRes.data as { is_editor?: boolean }).is_editor ? 'editor' : 'attendee',
        };
    }
    if (viewRes.data) {
        return {
            event,
            role: (viewRes.data as { is_editor?: boolean }).is_editor ? 'editor' : 'viewer',
        };
    }

    throw new AgentError(403, 'Not authorized to access this event');
}

async function hydrateEvents(events: EventRow[]) {
    if (events.length === 0) return [];
    const eventIds = events.map((e) => e.id);

    const [attRes, viewRes] = await Promise.all([
        supabaseAdmin.from('event_attendees').select('id, event_id, user_id, status, is_editor').in('event_id', eventIds),
        supabaseAdmin.from('event_viewers').select('event_id, user_id, is_editor').in('event_id', eventIds),
    ]);
    if (attRes.error) throw new AgentError(500, `Failed to load attendees: ${attRes.error.message}`);
    if (viewRes.error) throw new AgentError(500, `Failed to load viewers: ${viewRes.error.message}`);

    const attendees = (attRes.data ?? []) as AttendeeRow[];
    const viewers = (viewRes.data ?? []) as ViewerRow[];

    const profileIds = new Set<string>();
    for (const e of events) profileIds.add(e.user_id);
    for (const a of attendees) profileIds.add(a.user_id);
    for (const v of viewers) profileIds.add(v.user_id);

    const { data: profiles } = await supabaseAdmin
        .from('profiles')
        .select('id, display_name, calendar_color')
        .in('id', [...profileIds]);

    const profileMap = new Map(
        ((profiles ?? []) as { id: string; display_name: string; calendar_color: string }[]).map((p) => [p.id, p]),
    );

    return events.map((e) => {
        const eAtt = attendees.filter((a) => a.event_id === e.id);
        const eView = viewers.filter((v) => v.event_id === e.id);
        return {
            ...e,
            creator_name: profileMap.get(e.user_id)?.display_name ?? 'Unknown',
            creator_color: profileMap.get(e.user_id)?.calendar_color ?? e.color,
            attendees: eAtt.map((a) => ({
                user_id: a.user_id,
                display_name: profileMap.get(a.user_id)?.display_name ?? 'Unknown',
                status: a.status,
            })),
            viewers: eView.map((v) => ({
                user_id: v.user_id,
                display_name: profileMap.get(v.user_id)?.display_name ?? 'Unknown',
            })),
        };
    });
}

async function validateContactIds(ownerId: string, rawIds: string[], fieldName: string): Promise<string[]> {
    if (rawIds.length === 0) return [];
    const contacts = await getAcceptedContactIds(ownerId);
    const validIds: string[] = [];
    for (const raw of rawIds) {
        const id = assertUuid(raw, fieldName);
        if (id !== ownerId && !contacts.has(id)) {
            throw new AgentError(403, `${fieldName} contains a user (${id}) who is not an accepted contact`);
        }
        if (!validIds.includes(id)) validIds.push(id);
    }
    return validIds;
}

export async function listEvents(
    user: AgentUser,
    filters: { from?: string; to?: string; query?: string; limit?: number } = {},
) {
    const accessibleIds = [...(await getAccessibleEventIdSet(user.id))];
    if (accessibleIds.length === 0) return [];

    const limit = Math.min(Math.max(Math.floor(filters.limit ?? 50), 1), 200);
    let query = supabaseAdmin
        .from('events')
        .select('*')
        .in('id', accessibleIds)
        .order('start_time', { ascending: true })
        .limit(limit);

    if (filters.to) {
        query = query.lte('start_time', assertIsoDate(filters.to, 'to'));
    }
    if (filters.from) {
        const fromIso = assertIsoDate(filters.from, 'from');
        query = query.or(`end_time.gte.${fromIso},recurrence_type.neq.none`);
    }

    const { data, error } = await query;
    if (error) throw new AgentError(500, `Failed to load events: ${error.message}`);

    let rows = (data ?? []) as EventRow[];
    if (filters.query?.trim()) {
        const needle = filters.query.trim().toLowerCase();
        rows = rows.filter((e) =>
            e.title.toLowerCase().includes(needle) ||
            (e.description ?? '').toLowerCase().includes(needle) ||
            (e.location ?? '').toLowerCase().includes(needle),
        );
    }

    return hydrateEvents(rows);
}

export async function getEventDetails(user: AgentUser, eventId: string) {
    const { event, role } = await assertEventAccessible(user, eventId);
    const [hydrated] = await hydrateEvents([event]);
    const [checklist, comments] = await Promise.all([
        listEventChecklist(user, event.id),
        listEventComments(user, event.id),
    ]);

    return {
        event: hydrated,
        my_role: role,
        checklist,
        comments,
    };
}

export async function createEvent(
    user: AgentUser,
    input: {
        title?: unknown;
        start_time?: unknown;
        end_time?: unknown;
        is_all_day?: unknown;
        description?: unknown;
        location?: unknown;
        url?: unknown;
        color?: unknown;
        is_tentative?: unknown;
        travel_time?: unknown;
        recurrence_type?: unknown;
        recurrence_interval?: unknown;
        recurrence_days?: unknown;
        recurrence_end_date?: unknown;
        attendee_ids?: unknown;
        viewer_ids?: unknown;
    },
) {
    const title = assertNonEmptyString(input.title, 'title');
    const startTime = assertIsoDate(input.start_time, 'start_time');
    const endTime = assertIsoDate(input.end_time, 'end_time');
    if (new Date(endTime).getTime() <= new Date(startTime).getTime()) {
        throw new AgentError(400, 'end_time must be after start_time');
    }

    const recurrenceType = asOptionalTrimmedString(input.recurrence_type) ?? 'none';
    if (!VALID_RECURRENCE.has(recurrenceType)) {
        throw new AgentError(400, 'recurrence_type must be one of: none, daily, weekly, monthly, custom');
    }

    const attendeeIds = await validateContactIds(
        user.id,
        asStringArray(input.attendee_ids, 'attendee_ids'),
        'attendee_ids',
    );
    const viewerIds = await validateContactIds(
        user.id,
        asStringArray(input.viewer_ids, 'viewer_ids'),
        'viewer_ids',
    );

    const { data, error } = await supabaseAdmin
        .from('events')
        .insert({
            user_id: user.id,
            title,
            start_time: startTime,
            end_time: endTime,
            is_all_day: input.is_all_day === true,
            description: asOptionalTrimmedString(input.description) ?? null,
            location: asOptionalTrimmedString(input.location) ?? null,
            url: asOptionalTrimmedString(input.url) ?? null,
            color: asOptionalTrimmedString(input.color) ?? user.calendarColor,
            is_tentative: input.is_tentative === true,
            travel_time: asOptionalTrimmedString(input.travel_time) ?? null,
            recurrence_type: recurrenceType,
            recurrence_interval: asOptionalPositiveNumber(input.recurrence_interval, 'recurrence_interval') ?? null,
            recurrence_days: input.recurrence_days !== undefined ? asStringArray(input.recurrence_days, 'recurrence_days') : null,
            recurrence_end_date: input.recurrence_end_date ? assertIsoDate(input.recurrence_end_date, 'recurrence_end_date') : null,
        })
        .select('*')
        .single();

    if (error || !data) {
        throw new AgentError(500, `Failed to create event: ${error?.message ?? 'unknown error'}`);
    }

    const created = data as EventRow;
    const filteredAttendees = attendeeIds.filter((id) => id !== user.id);
    const filteredViewers = viewerIds.filter((id) => id !== user.id && !filteredAttendees.includes(id));

    if (filteredAttendees.length > 0) {
        const { error: attError } = await supabaseAdmin.from('event_attendees').insert(
            filteredAttendees.map((uid) => ({
                event_id: created.id,
                user_id: uid,
                is_attendee: true,
                status: 'pending',
            })),
        );
        if (attError) throw new AgentError(500, `Event created, but failed to add attendees: ${attError.message}`);
    }

    if (filteredViewers.length > 0) {
        const { error: viewError } = await supabaseAdmin.from('event_viewers').insert(
            filteredViewers.map((uid) => ({
                event_id: created.id,
                user_id: uid,
            })),
        );
        if (viewError) throw new AgentError(500, `Event created, but failed to add viewers: ${viewError.message}`);
    }

    const [hydrated] = await hydrateEvents([created]);
    return hydrated;
}

export async function updateEvent(
    user: AgentUser,
    eventId: string,
    updates: {
        title?: unknown;
        start_time?: unknown;
        end_time?: unknown;
        is_all_day?: unknown;
        description?: unknown;
        location?: unknown;
        url?: unknown;
        color?: unknown;
        is_tentative?: unknown;
        travel_time?: unknown;
        attendee_ids?: unknown;
        viewer_ids?: unknown;
    },
) {
    const { event, role } = await assertEventAccessible(user, eventId);
    if (role !== 'owner' && role !== 'editor') {
        throw new AgentError(403, 'Only the owner or an editor can update this event');
    }

    const patch: Record<string, string | boolean | null> = {};
    if (updates.title !== undefined) patch.title = assertNonEmptyString(updates.title, 'title');
    if (updates.start_time !== undefined) patch.start_time = assertIsoDate(updates.start_time, 'start_time');
    if (updates.end_time !== undefined) patch.end_time = assertIsoDate(updates.end_time, 'end_time');
    if (updates.is_all_day !== undefined) patch.is_all_day = updates.is_all_day === true;
    if (updates.description !== undefined) patch.description = asOptionalTrimmedString(updates.description) ?? null;
    if (updates.location !== undefined) patch.location = asOptionalTrimmedString(updates.location) ?? null;
    if (updates.url !== undefined) patch.url = asOptionalTrimmedString(updates.url) ?? null;
    if (updates.color !== undefined) patch.color = assertNonEmptyString(updates.color, 'color');
    if (updates.is_tentative !== undefined) patch.is_tentative = updates.is_tentative === true;
    if (updates.travel_time !== undefined) patch.travel_time = asOptionalTrimmedString(updates.travel_time) ?? null;

    const effectiveStart = (patch.start_time as string | undefined) ?? event.start_time;
    const effectiveEnd = (patch.end_time as string | undefined) ?? event.end_time;
    if (new Date(effectiveEnd).getTime() <= new Date(effectiveStart).getTime()) {
        throw new AgentError(400, 'end_time must be after start_time');
    }

    let updatedRow = event;
    if (Object.keys(patch).length > 0) {
        const { data, error } = await supabaseAdmin
            .from('events')
            .update(patch)
            .eq('id', event.id)
            .select('*')
            .single();
        if (error || !data) throw new AgentError(500, `Failed to update event: ${error?.message ?? 'unknown error'}`);
        updatedRow = data as EventRow;
    }

    if (updates.attendee_ids !== undefined || updates.viewer_ids !== undefined) {
        if (role !== 'owner') {
            throw new AgentError(403, 'Only the event owner can manage attendees or viewers');
        }
        if (updates.attendee_ids !== undefined) {
            const attendeeIds = (await validateContactIds(
                user.id,
                asStringArray(updates.attendee_ids, 'attendee_ids'),
                'attendee_ids',
            )).filter((id) => id !== user.id);

            await supabaseAdmin.from('event_attendees').delete().eq('event_id', event.id);
            if (attendeeIds.length > 0) {
                await supabaseAdmin.from('event_attendees').insert(
                    attendeeIds.map((uid) => ({
                        event_id: event.id,
                        user_id: uid,
                        is_attendee: true,
                        status: 'pending',
                    })),
                );
            }
        }
        if (updates.viewer_ids !== undefined) {
            const viewerIds = (await validateContactIds(
                user.id,
                asStringArray(updates.viewer_ids, 'viewer_ids'),
                'viewer_ids',
            )).filter((id) => id !== user.id);

            await supabaseAdmin.from('event_viewers').delete().eq('event_id', event.id);
            if (viewerIds.length > 0) {
                await supabaseAdmin.from('event_viewers').insert(
                    viewerIds.map((uid) => ({
                        event_id: event.id,
                        user_id: uid,
                    })),
                );
            }
        }
    }

    const [hydrated] = await hydrateEvents([updatedRow]);
    return hydrated;
}

export async function deleteEvent(user: AgentUser, eventId: string) {
    const { event, role } = await assertEventAccessible(user, eventId);
    if (role !== 'owner') {
        throw new AgentError(403, 'Only the event owner can delete this event');
    }
    const { error } = await supabaseAdmin.from('events').delete().eq('id', event.id);
    if (error) throw new AgentError(500, `Failed to delete event: ${error.message}`);
    return { deleted: true, id: event.id };
}

export async function respondToEventInvite(
    user: AgentUser,
    eventId: string,
    status: string,
) {
    const validId = assertUuid(eventId, 'event_id');
    if (status !== 'accepted' && status !== 'declined') {
        throw new AgentError(400, 'status must be "accepted" or "declined"');
    }

    const { data: existing, error: fetchError } = await supabaseAdmin
        .from('event_attendees')
        .select('id')
        .eq('event_id', validId)
        .eq('user_id', user.id)
        .maybeSingle();

    if (fetchError) throw new AgentError(500, `Failed to check invitation: ${fetchError.message}`);
    if (!existing) throw new AgentError(404, 'No invitation found for this user on the given event');

    const { error } = await supabaseAdmin
        .from('event_attendees')
        .update({ status })
        .eq('event_id', validId)
        .eq('user_id', user.id);

    if (error) throw new AgentError(500, `Failed to respond to invitation: ${error.message}`);
    return { event_id: validId, status };
}

export async function listEventChecklist(user: AgentUser, eventId: string) {
    const { event } = await assertEventAccessible(user, eventId);
    const { data, error } = await supabaseAdmin
        .from('event_checklists')
        .select('id, event_id, title, is_completed, created_at')
        .eq('event_id', event.id)
        .order('created_at', { ascending: true });

    if (error) throw new AgentError(500, `Failed to load checklist: ${error.message}`);
    return data ?? [];
}

export async function addEventChecklistItem(user: AgentUser, eventId: string, title: unknown) {
    const { event } = await assertEventAccessible(user, eventId);
    const trimmed = assertNonEmptyString(title, 'title');

    const { data, error } = await supabaseAdmin
        .from('event_checklists')
        .insert({ event_id: event.id, title: trimmed, is_completed: false })
        .select('id, event_id, title, is_completed, created_at')
        .single();
    if (error || !data) throw new AgentError(500, `Failed to add checklist item: ${error?.message ?? 'unknown error'}`);
    return data;
}

export async function toggleEventChecklistItem(
    user: AgentUser,
    eventId: string,
    itemId: string,
    isCompleted: boolean,
) {
    const { event } = await assertEventAccessible(user, eventId);
    const validItemId = assertUuid(itemId, 'item_id');

    const { data, error } = await supabaseAdmin
        .from('event_checklists')
        .update({ is_completed: isCompleted })
        .eq('id', validItemId)
        .eq('event_id', event.id)
        .select('id, event_id, title, is_completed, created_at')
        .maybeSingle();

    if (error) throw new AgentError(500, `Failed to update checklist item: ${error.message}`);
    if (!data) throw new AgentError(404, 'Checklist item not found on this event');
    return data;
}

export async function deleteEventChecklistItem(user: AgentUser, eventId: string, itemId: string) {
    const { event } = await assertEventAccessible(user, eventId);
    const validItemId = assertUuid(itemId, 'item_id');

    const { data, error } = await supabaseAdmin
        .from('event_checklists')
        .delete()
        .eq('id', validItemId)
        .eq('event_id', event.id)
        .select('id')
        .maybeSingle();

    if (error) throw new AgentError(500, `Failed to delete checklist item: ${error.message}`);
    if (!data) throw new AgentError(404, 'Checklist item not found on this event');
    return { deleted: true, id: validItemId };
}

export async function listEventComments(user: AgentUser, eventId: string) {
    const { event } = await assertEventAccessible(user, eventId);
    const { data, error } = await supabaseAdmin
        .from('event_comments')
        .select('id, event_id, user_id, content, created_at')
        .eq('event_id', event.id)
        .order('created_at', { ascending: false });

    if (error) throw new AgentError(500, `Failed to load comments: ${error.message}`);
    const rows = (data ?? []) as { id: string; event_id: string; user_id: string; content: string; created_at: string }[];
    if (rows.length === 0) return [];

    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const { data: profiles } = await supabaseAdmin
        .from('profiles')
        .select('id, display_name')
        .in('id', userIds);
    const nameMap = new Map(((profiles ?? []) as { id: string; display_name: string }[]).map((p) => [p.id, p.display_name]));

    return rows.map((r) => ({
        ...r,
        author_name: nameMap.get(r.user_id) ?? 'Unknown',
    }));
}

export async function addEventComment(user: AgentUser, eventId: string, content: unknown) {
    const { event } = await assertEventAccessible(user, eventId);
    const trimmed = assertNonEmptyString(content, 'content');

    const { data, error } = await supabaseAdmin
        .from('event_comments')
        .insert({ event_id: event.id, user_id: user.id, content: trimmed })
        .select('id, event_id, user_id, content, created_at')
        .single();
    if (error || !data) throw new AgentError(500, `Failed to add comment: ${error?.message ?? 'unknown error'}`);
    return { ...data, author_name: user.displayName };
}

export async function findFreeTime(
    user: AgentUser,
    params: {
        from?: unknown;
        to?: unknown;
        user_ids?: unknown;
        min_duration_minutes?: unknown;
        day_start_hour?: unknown;
        day_end_hour?: unknown;
    },
) {
    const fromIso = assertIsoDate(params.from, 'from');
    const toIso = assertIsoDate(params.to, 'to');
    const rangeStart = new Date(fromIso);
    const rangeEnd = new Date(toIso);
    if (rangeEnd.getTime() <= rangeStart.getTime()) {
        throw new AgentError(400, 'to must be after from');
    }

    const rawUserIds = params.user_ids !== undefined ? asStringArray(params.user_ids, 'user_ids') : [user.id];
    const targetUserIds = rawUserIds.length > 0
        ? await validateContactIds(user.id, rawUserIds, 'user_ids')
        : [user.id];

    const minDurationMinutes = asOptionalPositiveNumber(params.min_duration_minutes, 'min_duration_minutes') ?? 30;
    const dayStartHour = typeof params.day_start_hour === 'number' && Number.isFinite(params.day_start_hour)
        ? params.day_start_hour
        : 8;
    const dayEndHour = typeof params.day_end_hour === 'number' && Number.isFinite(params.day_end_hour)
        ? params.day_end_hour
        : 22;

    // Fetch events owned by or attended by any target user overlapping [from, to]
    const [ownedRes, attRes] = await Promise.all([
        supabaseAdmin
            .from('events')
            .select('id, user_id, start_time, end_time')
            .in('user_id', targetUserIds)
            .lte('start_time', toIso)
            .gte('end_time', fromIso),
        supabaseAdmin
            .from('event_attendees')
            .select('event_id, user_id, status')
            .in('user_id', targetUserIds)
            .eq('status', 'accepted'),
    ]);

    if (ownedRes.error) throw new AgentError(500, `Failed to load events: ${ownedRes.error.message}`);
    if (attRes.error) throw new AgentError(500, `Failed to load event attendees: ${attRes.error.message}`);

    const candidateMap = new Map<string, { id: string; user_id: string; start_time: string; end_time: string }>();
    for (const row of (ownedRes.data ?? []) as { id: string; user_id: string; start_time: string; end_time: string }[]) {
        candidateMap.set(row.id, row);
    }

    const acceptedAttRows = (attRes.data ?? []) as { event_id: string; user_id: string; status: string }[];
    const extraEventIds = [...new Set(acceptedAttRows.map((a) => a.event_id).filter((id) => !candidateMap.has(id)))];

    if (extraEventIds.length > 0) {
        const extraRes = await supabaseAdmin
            .from('events')
            .select('id, user_id, start_time, end_time')
            .in('id', extraEventIds)
            .lte('start_time', toIso)
            .gte('end_time', fromIso);
        if (extraRes.error) throw new AgentError(500, `Failed to load attended events: ${extraRes.error.message}`);
        for (const row of (extraRes.data ?? []) as { id: string; user_id: string; start_time: string; end_time: string }[]) {
            candidateMap.set(row.id, row);
        }
    }

    const attDetailsByEvent = new Map<string, { user_id: string; status: string }[]>();
    for (const row of acceptedAttRows) {
        const arr = attDetailsByEvent.get(row.event_id) ?? [];
        arr.push({ user_id: row.user_id, status: row.status });
        attDetailsByEvent.set(row.event_id, arr);
    }

    const busyIntervals: TimeInterval[] = [];
    for (const event of candidateMap.values()) {
        const blockable = {
            ...event,
            attendees_details: attDetailsByEvent.get(event.id) ?? [],
        };
        if (targetUserIds.some((uid) => eventBlocksUser(blockable, uid))) {
            busyIntervals.push({
                start: new Date(event.start_time),
                end: new Date(event.end_time),
            });
        }
    }

    const slots = computeFreeTimeSlots({
        rangeStart,
        rangeEnd,
        busyIntervals,
        minDurationMinutes,
        dayStartHour,
        dayEndHour,
    });

    return {
        user_ids: targetUserIds,
        from: fromIso,
        to: toIso,
        min_duration_minutes: minDurationMinutes,
        day_start_hour: dayStartHour,
        day_end_hour: dayEndHour,
        free_slots: slots,
    };
}
