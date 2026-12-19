import { supabase } from '../supabase';
import { api, formatDateForNotification } from './client';
import type { EventChecklistItem, EventComment } from './types';

export async function fetchEventComments(eventId: string): Promise<EventComment[]> {
    const { data, error } = await supabase
        .from('event_comments')
        .select('id, event_id, user_id, content, created_at')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    const rows = data || [];
    if (rows.length === 0) return [];

    const userIds = [...new Set(rows.map(r => r.user_id))];
    const { data: profiles } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url')
        .in('id', userIds);

    const profileMap = new Map((profiles || []).map(p => [p.id, p]));

    return rows.map(row => {
        const author = profileMap.get(row.user_id);
        return {
            id: row.id,
            eventId: row.event_id,
            userId: row.user_id,
            content: row.content,
            createdAt: row.created_at,
            user: {
                displayName: author?.display_name || 'Someone',
                avatarUrl: author?.avatar_url ?? null,
            },
        };
    });
}

export async function addEventComment(
    eventId: string,
    userId: string,
    content: string,
    displayName = 'Someone',
): Promise<EventComment> {
    const trimmed = content.trim();
    if (!trimmed) throw new Error('Comment must not be empty');

    const { data, error } = await supabase
        .from('event_comments')
        .insert({ event_id: eventId, user_id: userId, content: trimmed })
        .select('id, event_id, user_id, content, created_at')
        .single();

    if (error) throw new Error(error.message);

    // Best-effort push notification to other event participants
    void (async () => {
        try {
            const [eventRes, attRes, viewRes] = await Promise.all([
                supabase.from('events').select('user_id, title, start_time').eq('id', eventId).maybeSingle(),
                supabase.from('event_attendees').select('user_id').eq('event_id', eventId),
                supabase.from('event_viewers').select('user_id').eq('event_id', eventId),
            ]);
            const event = eventRes.data;
            if (!event) return;
            const recipients = [...new Set([
                event.user_id,
                ...(attRes.data || []).map(a => a.user_id),
                ...(viewRes.data || []).map(v => v.user_id),
            ])].filter(id => id && id !== userId);
            if (recipients.length === 0) return;
            const formattedDate = formatDateForNotification(event.start_time);
            const dateStr = formattedDate ? ` (${formattedDate})` : '';
            await api.post('/push/notify', {
                userIds: recipients,
                title: `New Comment: ${event.title}${dateStr}`,
                body: `${displayName}: ${trimmed.slice(0, 140)}`,
                url: `/?eventId=${eventId}`,
            });
        } catch (err) {
            console.error('Push notify error:', err);
        }
    })();

    return {
        id: data.id,
        eventId: data.event_id,
        userId: data.user_id,
        content: data.content,
        createdAt: data.created_at,
        user: { displayName },
    };
}

export async function fetchEventChecklist(eventId: string): Promise<EventChecklistItem[]> {
    const { data, error } = await supabase
        .from('event_checklists')
        .select('id, event_id, title, is_completed, created_at')
        .eq('event_id', eventId)
        .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(row => ({
        id: row.id,
        eventId: row.event_id,
        title: row.title,
        isCompleted: !!row.is_completed,
        createdAt: row.created_at,
    }));
}

export async function addEventChecklistItem(eventId: string, title: string): Promise<EventChecklistItem> {
    const trimmed = title.trim();
    if (!trimmed) throw new Error('Checklist item title is required');

    const { data, error } = await supabase
        .from('event_checklists')
        .insert({ event_id: eventId, title: trimmed, is_completed: false })
        .select('id, event_id, title, is_completed, created_at')
        .single();

    if (error) throw new Error(error.message);
    return {
        id: data.id,
        eventId: data.event_id,
        title: data.title,
        isCompleted: !!data.is_completed,
        createdAt: data.created_at,
    };
}

export async function updateEventChecklistItem(itemId: string, isCompleted: boolean): Promise<void> {
    const { error } = await supabase
        .from('event_checklists')
        .update({ is_completed: isCompleted })
        .eq('id', itemId);

    if (error) throw new Error(error.message);
}

export async function deleteEventChecklistItem(itemId: string): Promise<void> {
    const { error } = await supabase
        .from('event_checklists')
        .delete()
        .eq('id', itemId);

    if (error) throw new Error(error.message);
}
