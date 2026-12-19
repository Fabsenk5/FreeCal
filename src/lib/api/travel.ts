import { supabase } from '../supabase';
import type { TravelLocation, TravelLocationInput } from './types';

// TRAVEL LOCATIONS API
// ============================================================

export async function fetchTravelLocations(userId: string): Promise<TravelLocation[]> {
    // RLS handles visibility (own + tagged)
    const { data: locations, error } = await supabase
        .from('travel_locations')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    if (!locations || locations.length === 0) return [];

    // Get profile info for enrichment
    const allUserIds = new Set<string>();
    locations.forEach(l => {
        allUserIds.add(l.user_id);
        if (l.with_relationship_id) allUserIds.add(l.with_relationship_id);
    });

    const { data: profiles } = await supabase
        .from('profiles')
        .select('id, display_name, calendar_color')
        .in('id', [...allUserIds]);

    const profileMap = new Map((profiles || []).map(p => [p.id, p]));

    return locations.map(loc => ({
        id: loc.id,
        userId: loc.user_id,
        name: loc.name,
        latitude: loc.latitude,
        longitude: loc.longitude,
        country: loc.country,
        city: loc.city,
        visitedDate: loc.visited_date,
        withRelationshipId: loc.with_relationship_id,
        isWishlist: loc.is_wishlist,
        notes: loc.notes,
        createdAt: loc.created_at,
        updatedAt: loc.updated_at,
        isOwn: loc.user_id === userId,
        ownerName: profileMap.get(loc.user_id)?.display_name || 'Unknown',
        ownerColor: profileMap.get(loc.user_id)?.calendar_color || 'hsl(217, 91%, 60%)',
        withRelationshipName: loc.with_relationship_id
            ? profileMap.get(loc.with_relationship_id)?.display_name || null
            : null,
    }));
}

export async function createTravelLocation(userId: string, data: TravelLocationInput): Promise<Record<string, unknown>> {
    const { data: newLoc, error } = await supabase
        .from('travel_locations')
        .insert({
            user_id: userId,
            name: data.name,
            latitude: String(data.latitude),
            longitude: String(data.longitude),
            country: data.country || null,
            city: data.city || null,
            visited_date: data.visitedDate || null,
            with_relationship_id: data.withRelationshipId || null,
            is_wishlist: data.isWishlist || false,
            notes: data.notes || null,
        })
        .select()
        .single();

    if (error) throw new Error(error.message);
    return newLoc;
}

export async function updateTravelLocation(locationId: string, data: TravelLocationInput): Promise<Record<string, unknown>> {
    const updateData: Record<string, string | boolean | null> = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.latitude !== undefined) updateData.latitude = String(data.latitude);
    if (data.longitude !== undefined) updateData.longitude = String(data.longitude);
    if (data.country !== undefined) updateData.country = data.country;
    if (data.city !== undefined) updateData.city = data.city;
    if (data.visitedDate !== undefined) updateData.visited_date = data.visitedDate || null;
    if (data.withRelationshipId !== undefined) updateData.with_relationship_id = data.withRelationshipId || null;
    if (data.isWishlist !== undefined) updateData.is_wishlist = data.isWishlist;
    if (data.notes !== undefined) updateData.notes = data.notes;

    const { data: updated, error } = await supabase
        .from('travel_locations')
        .update(updateData)
        .eq('id', locationId)
        .select()
        .single();

    if (error) throw new Error(error.message);
    return updated;
}

export async function deleteTravelLocation(locationId: string): Promise<void> {
    const { error } = await supabase.from('travel_locations').delete().eq('id', locationId);
    if (error) throw new Error(error.message);
}

