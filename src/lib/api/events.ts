import { supabase } from '../supabase';
import { api, formatDateForNotification } from './client';
import type { Event, EventMutationInput, EventWithAttendees, FetchEventsOptions, ParticipantDiff } from './types';

interface EmbeddedAttendeeRow {
    id: string;
    user_id: string;
    status: string;
}

interface EmbeddedViewerRow {
    user_id: string;
}

interface EmbeddedProfileRow {
    id?: string;
    display_name?: string;
    calendar_color?: string;
}

interface EmbeddedEventRow extends Event {
    event_attendees?: EmbeddedAttendeeRow[] | null;
    event_viewers?: EmbeddedViewerRow[] | null;
    profiles?: EmbeddedProfileRow | EmbeddedProfileRow[] | null;
}

let hasWarnedEmbeddedEventsFallback = false;

export async function fetchEvents(userId: string, opts?: FetchEventsOptions): Promise<EventWithAttendees[]> {
    // Fast path: fetch events, attendees, viewers and creator profile in a single
    // PostgREST embedded roundtrip (3 sequential queries -> 1).
    let embeddedQuery = supabase
        .from('events')
        .select('*, event_attendees(id, user_id, status), event_viewers(user_id), profiles(id, display_name, calendar_color)');

    // Optional server-side time-range filter (P4): keep events overlapping
    // [rangeStart, rangeEnd]. Recurring events are kept whenever they start
    // before the range end, because their concrete occurrences are expanded
    // client-side (src/utils/recurrence.ts) — a series can reach into the
    // range even when the master event's end_time lies before rangeStart.
    if (opts?.rangeStart && opts?.rangeEnd) {
        embeddedQuery = embeddedQuery
            .lte('start_time', opts.rangeEnd.toISOString())
            .or(`end_time.gte.${opts.rangeStart.toISOString()},recurrence_type.neq.none`);
    }

    const { data: embeddedRows, error: embeddedError } = await embeddedQuery;

    if (!embeddedError) {
        const rows = (embeddedRows || []) as EmbeddedEventRow[];
        return rows.map((row) => {
            const { event_attendees, event_viewers, profiles, ...event } = row;
            const eventAttendees = event_attendees || [];
            const eventViewers = event_viewers || [];
            const creator = Array.isArray(profiles) ? profiles[0] : profiles;
            const attendeeIds = eventAttendees.map((a) => a.user_id);
            const viewerIds = eventViewers.map((v) => v.user_id);

            const isCreator = event.user_id === userId;
            const isAttendee = attendeeIds.includes(userId);
            const isViewer = viewerIds.includes(userId) && !isCreator && !isAttendee;

            return {
                ...event,
                attendees: attendeeIds,
                attendees_details: eventAttendees.map((a) => ({
                    id: a.id,
                    userId: a.user_id,
                    user_id: a.user_id,
                    status: a.status as 'pending' | 'accepted' | 'declined',
                })),
                viewers: viewerIds,
                creator_name: creator?.display_name,
                creator_color: creator?.calendar_color,
                isViewer,
            };
        });
    }

    const isEmbedError =
        embeddedError.code === 'PGRST200' ||
        embeddedError.code === 'PGRST201' ||
        /could not find a relationship|more than one relationship/i.test(embeddedError.message || '');

    if (!isEmbedError) {
        throw new Error(embeddedError.message);
    }

    if (!hasWarnedEmbeddedEventsFallback) {
        hasWarnedEmbeddedEventsFallback = true;
        console.warn('[fetchEvents] Embedded select unavailable, falling back to multi-query fetch:', embeddedError.message);
    }

    // Fallback: legacy multi-query path (kept for schema compatibility)
    let query = supabase.from('events').select('*');
    if (opts?.rangeStart && opts?.rangeEnd) {
        query = query
            .lte('start_time', opts.rangeEnd.toISOString())
            .or(`end_time.gte.${opts.rangeStart.toISOString()},recurrence_type.neq.none`);
    }

    const { data: eventsList, error } = await query;

    if (error) throw new Error(error.message);
    if (!eventsList || eventsList.length === 0) return [];

    const eventIds = eventsList.map(e => e.id);

    const [attendeesResult, viewersResult] = await Promise.all([
        supabase.from('event_attendees').select('id, event_id, user_id, status').in('event_id', eventIds),
        supabase.from('event_viewers').select('event_id, user_id').in('event_id', eventIds),
    ]);

    const allAttendees = attendeesResult.data || [];
    const allViewers = viewersResult.data || [];

    const userIdsSet = new Set<string>();
    eventsList.forEach(e => userIdsSet.add(e.user_id));
    allAttendees.forEach(a => userIdsSet.add(a.user_id));
    allViewers.forEach(v => userIdsSet.add(v.user_id));

    const uniqueUserIds = [...userIdsSet];
    const profilesResult = uniqueUserIds.length > 0
        ? await supabase.from('profiles').select('id, display_name, calendar_color').in('id', uniqueUserIds)
        : { data: [] as { id: string; display_name: string; calendar_color: string }[] };

    const profilesMap = new Map((profilesResult.data || []).map(p => [p.id, p]));

    const attendeesByEvent = new Map<string, typeof allAttendees>();
    allAttendees.forEach(a => {
        if (!attendeesByEvent.has(a.event_id)) attendeesByEvent.set(a.event_id, []);
        attendeesByEvent.get(a.event_id)!.push(a);
    });

    const viewersByEvent = new Map<string, typeof allViewers>();
    allViewers.forEach(v => {
        if (!viewersByEvent.has(v.event_id)) viewersByEvent.set(v.event_id, []);
        viewersByEvent.get(v.event_id)!.push(v);
    });

    return eventsList.map(event => {
        const creator = profilesMap.get(event.user_id);
        const eventAttendees = attendeesByEvent.get(event.id) || [];
        const eventViewers = viewersByEvent.get(event.id) || [];
        const attendeeIds = eventAttendees.map(a => a.user_id);
        const viewerIds = eventViewers.map(v => v.user_id);

        const isCreator = event.user_id === userId;
        const isAttendee = attendeeIds.includes(userId);
        const isViewer = viewerIds.includes(userId) && !isCreator && !isAttendee;

        return {
            ...event,
            attendees: attendeeIds,
            attendees_details: eventAttendees.map(a => ({
                id: a.id,
                userId: a.user_id,
                user_id: a.user_id,
                status: a.status as 'pending' | 'accepted' | 'declined',
            })),
            viewers: viewerIds,
            creator_name: creator?.display_name,
            creator_color: creator?.calendar_color,
            isViewer,
        };
    });
}

export async function createEvent(userId: string, eventData: EventMutationInput): Promise<EventWithAttendees> {
    const attendees: string[] = eventData.attendees || [];
    const viewers: string[] = eventData.viewers || [];

    const { data: newEvent, error } = await supabase
        .from('events')
        .insert({
            user_id: userId,
            title: eventData.title,
            description: eventData.description,
            start_time: eventData.start_time,
            end_time: eventData.end_time,
            is_all_day: eventData.is_all_day,
            color: eventData.color,
            recurrence_rule: eventData.recurrence_rule,
            recurrence_type: eventData.recurrence_type,
            recurrence_days: eventData.recurrence_days,
            recurrence_interval: eventData.recurrence_interval,
            recurrence_end_date: eventData.recurrence_end_date,
            recurrence_exceptions: eventData.recurrence_exceptions || [],
            imported_from_device: eventData.imported_from_device,
            location: eventData.location,
            url: eventData.url,
            is_tentative: eventData.is_tentative,
            alerts: eventData.alerts,
            travel_time: eventData.travel_time,
            original_calendar_id: eventData.original_calendar_id,
            structured_metadata: eventData.structured_metadata,
        })
        .select()
        .single();

    if (error) throw new Error(error.message);

    // Insert attendees
    if (attendees.length > 0) {
        const { error: attError } = await supabase.from('event_attendees').insert(
            attendees.map(aId => ({ event_id: newEvent.id, user_id: aId, status: 'pending' }))
        );
        if (attError) console.error('Error inserting attendees:', attError);
    }

    // Insert viewers
    if (viewers.length > 0) {
        const { error: viewError } = await supabase.from('event_viewers').insert(
            viewers.map(vId => ({ event_id: newEvent.id, user_id: vId }))
        );
        if (viewError) console.error('Error inserting viewers:', viewError);
    }

    // Send push notifications
    const allTargets = [...new Set([...attendees, ...viewers])];
    if (allTargets.length > 0) {
        const formattedDate = formatDateForNotification(newEvent.start_time);
        const dateStr = formattedDate ? ` (${formattedDate})` : '';
        api.post('/push/notify', {
            userIds: allTargets,
            title: `New Event: ${newEvent.title}${dateStr}`,
            body: `You have been added to a new event.`,
            url: `/?eventId=${newEvent.id}`
        }).catch(e => console.error('Push notify error:', e));
    }

    return {
        ...newEvent,
        attendees,
        attendees_details: attendees.map(id => ({ userId: id, user_id: id, status: 'pending' as const })),
        viewers,
    };
}

/**
 * Pure diff between the currently stored participant user_ids and the
 * desired list. Exported for unit testing (src/lib/api.test.ts).
 */
export function computeParticipantDiff(existingUserIds: string[], desiredUserIds: string[]): ParticipantDiff {
    const existingSet = new Set(existingUserIds);
    const desiredSet = new Set(desiredUserIds);
    return {
        toInsert: [...desiredSet].filter(id => !existingSet.has(id)),
        toDelete: existingUserIds.filter(id => !desiredSet.has(id)),
        toKeep: existingUserIds.filter(id => desiredSet.has(id)),
    };
}

export async function updateEvent(eventId: string, userId: string, eventData: EventMutationInput): Promise<EventWithAttendees> {
    // Verify ownership via RLS (will fail if not owner)
    const { data: updatedEvent, error } = await supabase
        .from('events')
        .update({
            title: eventData.title,
            description: eventData.description,
            start_time: eventData.start_time,
            end_time: eventData.end_time,
            is_all_day: eventData.is_all_day,
            color: eventData.color,
            recurrence_rule: eventData.recurrence_rule,
            recurrence_type: eventData.recurrence_type,
            recurrence_days: eventData.recurrence_days,
            recurrence_interval: eventData.recurrence_interval,
            recurrence_end_date: eventData.recurrence_end_date,
            recurrence_exceptions: eventData.recurrence_exceptions !== undefined
                ? (eventData.recurrence_exceptions || [])
                : undefined,
            location: eventData.location,
            url: eventData.url,
            is_tentative: eventData.is_tentative,
        })
        .eq('id', eventId)
        .select()
        .single();

    if (error) throw new Error(error.message);

    const attendees: string[] | undefined = eventData.attendees;
    const viewers: string[] | undefined = eventData.viewers;

    // Diff-based participant update (R2): the previous
    // delete-all-then-reinsert approach reset every attendee's RSVP status
    // to the DB default ('pending') on each edit and, worse, left the event
    // without any participants if the insert failed after the delete. We now
    // load the current rows, delete only removed participants and insert only
    // newly added ones; kept rows stay untouched, so their status and
    // is_attendee/is_editor flags are preserved.
    // Note: still not transactional, but a failure can now only lose the new
    // inserts instead of the whole participant list.

    // Update attendees
    if (attendees !== undefined) {
        const { data: existingAttendees, error: readError } = await supabase
            .from('event_attendees')
            .select('user_id, status, is_attendee, is_editor')
            .eq('event_id', eventId);
        if (readError) throw new Error(readError.message);

        const diff = computeParticipantDiff((existingAttendees || []).map(a => a.user_id), attendees);

        if (diff.toDelete.length > 0) {
            const { error: deleteError } = await supabase
                .from('event_attendees')
                .delete()
                .eq('event_id', eventId)
                .in('user_id', diff.toDelete);
            if (deleteError) throw new Error(deleteError.message);
        }

        if (diff.toInsert.length > 0) {
            // Same row shape as before: status / is_attendee / is_editor
            // come from the DB defaults ('pending' / true / false).
            const { error: insertError } = await supabase.from('event_attendees').insert(
                diff.toInsert.map(aId => ({ event_id: eventId, user_id: aId }))
            );
            if (insertError) throw new Error(insertError.message);
        }
    }

    // Update viewers
    if (viewers !== undefined) {
        const { data: existingViewers, error: readError } = await supabase
            .from('event_viewers')
            .select('user_id')
            .eq('event_id', eventId);
        if (readError) throw new Error(readError.message);

        const diff = computeParticipantDiff((existingViewers || []).map(v => v.user_id), viewers);

        if (diff.toDelete.length > 0) {
            const { error: deleteError } = await supabase
                .from('event_viewers')
                .delete()
                .eq('event_id', eventId)
                .in('user_id', diff.toDelete);
            if (deleteError) throw new Error(deleteError.message);
        }

        if (diff.toInsert.length > 0) {
            const { error: insertError } = await supabase.from('event_viewers').insert(
                diff.toInsert.map(vId => ({ event_id: eventId, user_id: vId }))
            );
            if (insertError) throw new Error(insertError.message);
        }
    }

    // Send push notifications
    const allTargets = [...new Set([...(attendees || []), ...(viewers || [])])];
    if (allTargets.length > 0) {
        const formattedDate = formatDateForNotification(updatedEvent.start_time);
        const dateStr = formattedDate ? ` (${formattedDate})` : '';
        api.post('/push/notify', {
            userIds: allTargets,
            title: `Event Updated: ${updatedEvent.title}${dateStr}`,
            body: `An event you are part of has been updated.`,
            url: `/?eventId=${updatedEvent.id}`
        }).catch(e => console.error('Push notify error:', e));
    }

    return {
        ...updatedEvent,
        attendees: attendees || [],
        viewers: viewers || [],
    };
}

export async function deleteEvent(eventId: string): Promise<void> {
    // Fetch event details + participants before deleting
    const { data: event } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

    let allTargets: string[] = [];
    if (event) {
        const [attendeesResult, viewersResult] = await Promise.all([
            supabase.from('event_attendees').select('user_id').eq('event_id', eventId),
            supabase.from('event_viewers').select('user_id').eq('event_id', eventId),
        ]);
        const attendeeIds = (attendeesResult.data || []).map(a => a.user_id);
        const viewerIds = (viewersResult.data || []).map(v => v.user_id);
        allTargets = [...new Set([...attendeeIds, ...viewerIds])];
    }

    const { error } = await supabase.from('events').delete().eq('id', eventId);
    if (error) throw new Error(error.message);

    // Send push notifications after successful delete
    if (event && allTargets.length > 0) {
        const formattedDate = formatDateForNotification(event.start_time);
        const dateStr = formattedDate ? ` (${formattedDate})` : '';
        api.post('/push/notify', {
            userIds: allTargets,
            title: `Event Cancelled: ${event.title}${dateStr}`,
            body: `An event you were part of has been cancelled.`,
            url: '/'
        }).catch(e => console.error('Push notify error:', e));
    }
}

export async function excludeOccurrence(eventId: string, excludedDate: string): Promise<string[]> {
    // R15: delegate to the atomic, duplicate-safe DB function
    // (supabase/security_hardening.sql). The old read-modify-write cycle
    // below loses updates when two exclusions race: both read the same
    // recurrence_exceptions array and the last write wins.
    const { data, error: rpcError } = await supabase.rpc('add_recurrence_exception', {
        p_event_id: eventId,
        p_date: excludedDate,
    });

    if (!rpcError) {
        // The function returns the resulting recurrence_exceptions array
        // (unchanged when the date was already excluded); NULL when the
        // event is not visible/writable for this user.
        return (data as string[] | null) ?? [];
    }

    // Fallback: the function may not be deployed yet — PostgREST reports
    // PGRST202 ("Could not find the function ... in the schema cache") or
    // PostgreSQL 42883 ("function ... does not exist"). Any other error is
    // a real failure and is rethrown.
    const isMissingFunction =
        rpcError.code === 'PGRST202' ||
        rpcError.code === '42883' ||
        /does not exist|could not find the function/i.test(rpcError.message || '');
    if (!isMissingFunction) throw new Error(rpcError.message);

    console.warn(
        '[excludeOccurrence] add_recurrence_exception RPC unavailable, falling back to read-modify-write:',
        rpcError.message
    );

    // Legacy read-modify-write (deployment fallback only, see R15 note above).
    const { data: existing, error: fetchError } = await supabase
        .from('events')
        .select('recurrence_exceptions')
        .eq('id', eventId)
        .single();

    if (fetchError) throw new Error(fetchError.message);

    const currentExceptions = existing.recurrence_exceptions || [];
    const updatedExceptions = [...currentExceptions, excludedDate];

    const { error } = await supabase
        .from('events')
        .update({ recurrence_exceptions: updatedExceptions })
        .eq('id', eventId);

    if (error) throw new Error(error.message);
    return updatedExceptions;
}

export async function respondToInvite(eventId: string, userId: string, status: 'accepted' | 'declined'): Promise<void> {
    const { error } = await supabase
        .from('event_attendees')
        .update({ status })
        .eq('event_id', eventId)
        .eq('user_id', userId);

    if (error) throw new Error(error.message);

    // Fetch event and responder profile to notify the event creator
    const [eventResult, profileResult] = await Promise.all([
        supabase.from('events').select('id, title, user_id, start_time').eq('id', eventId).single(),
        supabase.from('profiles').select('display_name').eq('id', userId).single(),
    ]);

    const event = eventResult.data;
    const responderProfile = profileResult.data;
    if (event && event.user_id !== userId) {
        const responderName = responderProfile?.display_name || 'Someone';
        const statusText = status === 'accepted' ? 'accepted' : 'declined';
        const formattedDate = formatDateForNotification(event.start_time);
        const dateStr = formattedDate ? ` (${formattedDate})` : '';
        api.post('/push/notify', {
            userIds: [event.user_id],
            title: `Invite ${statusText}: ${event.title}${dateStr}`,
            body: `${responderName} has ${statusText} your event invitation.`,
            url: `/?eventId=${event.id}`
        }).catch(e => console.error('Push notify error:', e));
    }
}

export interface GlobalEventSearchResult {
    id: string;
    title: string;
    start_time: string;
    location: string | null;
    color: string | null;
}

/**
 * Search accessible events across all months/years by title, location, or
 * description (RLS enforces visibility).
 */
export async function searchEventsGlobal(
    query: string,
    limit = 20,
): Promise<GlobalEventSearchResult[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const escaped = trimmed.replace(/[%_\\]/g, '\\$&').replace(/,/g, ' ');
    const { data, error } = await supabase
        .from('events')
        .select('id, title, start_time, location, color')
        .or(`title.ilike.%${escaped}%,location.ilike.%${escaped}%,description.ilike.%${escaped}%`)
        .order('start_time', { ascending: true })
        .limit(limit);
    if (error) throw new Error(error.message);
    return (data || []) as GlobalEventSearchResult[];
}

