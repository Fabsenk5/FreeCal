import { supabaseAdmin } from '../../db/supabaseAdmin';
import type { AgentUser } from '../../middleware/agentAuth';
import { AgentError } from './errors';

export interface AgentContact {
    id: string;
    display_name: string;
    email: string;
    calendar_color: string;
}

interface RelationshipRow {
    user_id: string;
    related_user_id: string;
}

interface ContactProfileRow {
    id: string;
    display_name: string;
    email: string;
    calendar_color: string;
}

export async function getAcceptedContactIds(userId: string): Promise<Set<string>> {
    const { data, error } = await supabaseAdmin
        .from('relationships')
        .select('user_id, related_user_id')
        .eq('status', 'accepted')
        .or(`user_id.eq.${userId},related_user_id.eq.${userId}`);

    if (error) {
        throw new AgentError(500, `Failed to load relationships: ${error.message}`);
    }

    const ids = new Set<string>();
    for (const row of (data ?? []) as RelationshipRow[]) {
        const otherId = row.user_id === userId ? row.related_user_id : row.user_id;
        if (otherId && otherId !== userId) ids.add(otherId);
    }
    return ids;
}

export async function getMeAndContacts(user: AgentUser): Promise<{
    user: {
        id: string;
        email: string;
        display_name: string;
        calendar_color: string;
        is_admin: boolean;
    };
    contacts: AgentContact[];
}> {
    const contactIds = [...(await getAcceptedContactIds(user.id))];
    let contacts: AgentContact[] = [];

    if (contactIds.length > 0) {
        const { data, error } = await supabaseAdmin
            .from('profiles')
            .select('id, display_name, email, calendar_color')
            .in('id', contactIds);

        if (error) {
            throw new AgentError(500, `Failed to load contacts: ${error.message}`);
        }
        contacts = ((data ?? []) as ContactProfileRow[]).map((p) => ({
            id: p.id,
            display_name: p.display_name,
            email: p.email,
            calendar_color: p.calendar_color,
        }));
    }

    return {
        user: {
            id: user.id,
            email: user.email,
            display_name: user.displayName,
            calendar_color: user.calendarColor,
            is_admin: user.isAdmin,
        },
        contacts,
    };
}
