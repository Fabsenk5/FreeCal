import { supabase } from '../supabase';
import { api } from './client';
import type { Relationship, RelationshipWithProfile } from './types';

// RELATIONSHIPS API
// ============================================================

export async function fetchRelationships(userId: string, status?: string): Promise<RelationshipWithProfile[]> {
    let query = supabase.from('relationships').select('*');

    if (status) {
        query = query.eq('status', status);
    }

    // RLS filters to only relationships involving the user
    const { data: rels, error } = await query;
    if (error) throw new Error(error.message);
    if (!rels || rels.length === 0) return [];

    // Fetch profiles for the "other" user
    const otherUserIds = rels.map(r => r.user_id === userId ? r.related_user_id : r.user_id);
    const uniqueOtherIds = [...new Set(otherUserIds)];

    const { data: relatedProfiles } = await supabase
        .from('profiles')
        .select('*')
        .in('id', uniqueOtherIds);

    const profileMap = new Map((relatedProfiles || []).map(p => [p.id, p]));

    return rels.map(rel => {
        const otherId = rel.user_id === userId ? rel.related_user_id : rel.user_id;
        const profile = profileMap.get(otherId);
        return {
            ...rel,
            profile: profile ? {
                ...profile,
                // Already snake_case from Supabase
            } : null,
        };
    });
}

export async function createRelationship(userId: string, email: string): Promise<Relationship> {
    // Find user by email
    const { data: targetUser, error: findError } = await supabase
        .from('profiles')
        .select('*')
        .ilike('email', email)
        .single();

    if (findError || !targetUser) throw new Error('User not found');
    if (targetUser.id === userId) throw new Error('Cannot add yourself');

    // Check existing relationship
    const { data: existing } = await supabase
        .from('relationships')
        .select('id')
        .or(`and(user_id.eq.${userId},related_user_id.eq.${targetUser.id}),and(user_id.eq.${targetUser.id},related_user_id.eq.${userId})`);

    if (existing && existing.length > 0) throw new Error('Relationship already exists');

    const { data: newRel, error } = await supabase
        .from('relationships')
        .insert({ user_id: userId, related_user_id: targetUser.id, status: 'pending' })
        .select()
        .single();

    if (error) throw new Error(error.message);

    // Send push notification to the target user
    const { data: senderProfile } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', userId)
        .single();

    const senderName = senderProfile?.display_name || 'Someone';
    api.post('/push/notify', {
        userIds: [targetUser.id],
        title: `New Connection Request`,
        body: `${senderName} wants to connect with you.`,
        url: '/?tab=profile'
    }).catch(e => console.error('Push notify error:', e));

    return newRel;
}

export async function updateRelationship(relationshipId: string, status: string): Promise<Relationship> {
    // Fetch the relationship first to know who to notify
    const { data: existing } = await supabase
        .from('relationships')
        .select('*')
        .eq('id', relationshipId)
        .single();

    const { data, error } = await supabase
        .from('relationships')
        .update({ status })
        .eq('id', relationshipId)
        .select()
        .single();

    if (error) throw new Error(error.message);

    // Send push notification if accepted
    if (status === 'accepted' && existing) {
        const accepterId = data.related_user_id;
        const requesterId = data.user_id;

        const { data: accepterProfile } = await supabase
            .from('profiles')
            .select('display_name')
            .eq('id', accepterId)
            .single();

        const accepterName = accepterProfile?.display_name || 'Someone';
        api.post('/push/notify', {
            userIds: [requesterId],
            title: `Connection Accepted!`,
            body: `${accepterName} has accepted your connection request.`,
            url: '/?tab=profile'
        }).catch(e => console.error('Push notify error:', e));
    }

    return data;
}

export async function deleteRelationship(relationshipId: string): Promise<void> {
    const { error } = await supabase.from('relationships').delete().eq('id', relationshipId);
    if (error) throw new Error(error.message);
}

