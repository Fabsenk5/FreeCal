import { supabaseAdmin } from '../../db/supabaseAdmin';
import type { AgentUser } from '../../middleware/agentAuth';
import { getAcceptedContactIds } from './contactsService';
import {
    AgentError,
    asOptionalFiniteNumber,
    asOptionalTrimmedString,
    asOptionalUuid,
    assertIsoDate,
    assertNonEmptyString,
    assertUuid,
} from './errors';

interface TravelLocationRow {
    id: string;
    user_id: string;
    name: string;
    latitude: string;
    longitude: string;
    country: string | null;
    city: string | null;
    visited_date: string | null;
    with_relationship_id: string | null;
    is_wishlist: boolean;
    notes: string | null;
    created_at: string;
    updated_at: string;
}

interface NominatimResult {
    lat: string;
    lon: string;
    address?: {
        country?: string;
        city?: string;
        town?: string;
        village?: string;
        municipality?: string;
    };
}

export interface GeocodedPlace {
    latitude: string;
    longitude: string;
    country: string | null;
    city: string | null;
}

/**
 * Optional geocoding fallback via OpenStreetMap Nominatim when the agent
 * supplies a place name/city/country without explicit lat/lon coordinates.
 */
export async function geocodePlace(query: string): Promise<GeocodedPlace | null> {
    const trimmed = query.trim();
    if (!trimmed) return null;

    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&q=${encodeURIComponent(trimmed)}`;
    try {
        const res = await fetch(url, {
            headers: {
                'User-Agent': 'FreeCal-Agent/1.0',
                'Accept-Language': 'de,en',
            },
            signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as NominatimResult[];
        const first = Array.isArray(data) ? data[0] : undefined;
        if (!first?.lat || !first?.lon) return null;

        const city =
            first.address?.city ||
            first.address?.town ||
            first.address?.village ||
            first.address?.municipality ||
            null;
        return {
            latitude: String(first.lat),
            longitude: String(first.lon),
            country: first.address?.country ?? null,
            city,
        };
    } catch {
        return null;
    }
}

async function enrichLocations(user: AgentUser, rows: TravelLocationRow[]) {
    if (rows.length === 0) return [];
    const profileIds = new Set<string>();
    for (const row of rows) {
        profileIds.add(row.user_id);
        if (row.with_relationship_id) profileIds.add(row.with_relationship_id);
    }

    const { data: profiles } = await supabaseAdmin
        .from('profiles')
        .select('id, display_name, calendar_color')
        .in('id', [...profileIds]);

    const profileMap = new Map(
        ((profiles ?? []) as { id: string; display_name: string; calendar_color: string }[]).map((p) => [p.id, p]),
    );

    return rows.map((loc) => ({
        id: loc.id,
        user_id: loc.user_id,
        name: loc.name,
        latitude: loc.latitude,
        longitude: loc.longitude,
        country: loc.country,
        city: loc.city,
        visited_date: loc.visited_date,
        with_relationship_id: loc.with_relationship_id,
        is_wishlist: loc.is_wishlist,
        notes: loc.notes,
        created_at: loc.created_at,
        updated_at: loc.updated_at,
        is_own: loc.user_id === user.id,
        owner_name: profileMap.get(loc.user_id)?.display_name ?? 'Unknown',
        with_relationship_name: loc.with_relationship_id
            ? profileMap.get(loc.with_relationship_id)?.display_name ?? null
            : null,
    }));
}

export async function listTravelLocations(
    user: AgentUser,
    filters: { isWishlist?: boolean; query?: string } = {},
) {
    let query = supabaseAdmin
        .from('travel_locations')
        .select('*')
        .or(`user_id.eq.${user.id},with_relationship_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

    if (typeof filters.isWishlist === 'boolean') {
        query = query.eq('is_wishlist', filters.isWishlist);
    }

    const { data, error } = await query;
    if (error) throw new AgentError(500, `Failed to load travel locations: ${error.message}`);

    let rows = (data ?? []) as TravelLocationRow[];
    if (filters.query?.trim()) {
        const needle = filters.query.trim().toLowerCase();
        rows = rows.filter((r) =>
            r.name.toLowerCase().includes(needle) ||
            (r.city ?? '').toLowerCase().includes(needle) ||
            (r.country ?? '').toLowerCase().includes(needle) ||
            (r.notes ?? '').toLowerCase().includes(needle),
        );
    }

    return enrichLocations(user, rows);
}

export async function createTravelLocation(
    user: AgentUser,
    input: {
        name?: unknown;
        latitude?: unknown;
        longitude?: unknown;
        country?: unknown;
        city?: unknown;
        visited_date?: unknown;
        with_relationship_id?: unknown;
        is_wishlist?: unknown;
        notes?: unknown;
    },
) {
    const name = assertNonEmptyString(input.name, 'name');
    let country = asOptionalTrimmedString(input.country) ?? null;
    let city = asOptionalTrimmedString(input.city) ?? null;
    const rawLat = asOptionalFiniteNumber(input.latitude, 'latitude');
    const rawLon = asOptionalFiniteNumber(input.longitude, 'longitude');
    const visitedDate = input.visited_date ? assertIsoDate(input.visited_date, 'visited_date') : null;
    const withRelationshipId = asOptionalUuid(input.with_relationship_id, 'with_relationship_id') ?? null;
    const isWishlist = input.is_wishlist === true;
    const notes = asOptionalTrimmedString(input.notes) ?? null;

    if (withRelationshipId && withRelationshipId !== user.id) {
        const contacts = await getAcceptedContactIds(user.id);
        if (!contacts.has(withRelationshipId)) {
            throw new AgentError(403, 'with_relationship_id must be an accepted contact');
        }
    }

    let latitude: string;
    let longitude: string;
    if (rawLat !== undefined && rawLon !== undefined) {
        if (rawLat < -90 || rawLat > 90 || rawLon < -180 || rawLon > 180) {
            throw new AgentError(400, 'latitude must be in [-90, 90] and longitude in [-180, 180]');
        }
        latitude = String(rawLat);
        longitude = String(rawLon);
    } else {
        const geocodeQuery = [name, city, country].filter(Boolean).join(', ');
        const geocoded = await geocodePlace(geocodeQuery);
        if (!geocoded) {
            throw new AgentError(
                400,
                `Could not geocode "${geocodeQuery}". Please provide explicit latitude and longitude.`,
            );
        }
        latitude = geocoded.latitude;
        longitude = geocoded.longitude;
        country = country ?? geocoded.country;
        city = city ?? geocoded.city;
    }

    const { data, error } = await supabaseAdmin
        .from('travel_locations')
        .insert({
            user_id: user.id,
            name,
            latitude,
            longitude,
            country,
            city,
            visited_date: visitedDate,
            with_relationship_id: withRelationshipId,
            is_wishlist: isWishlist,
            notes,
        })
        .select('*')
        .single();

    if (error || !data) {
        throw new AgentError(500, `Failed to create travel location: ${error?.message ?? 'unknown error'}`);
    }

    const [enriched] = await enrichLocations(user, [data as TravelLocationRow]);
    return enriched;
}

export async function updateTravelLocation(
    user: AgentUser,
    locationId: string,
    updates: {
        name?: unknown;
        latitude?: unknown;
        longitude?: unknown;
        country?: unknown;
        city?: unknown;
        visited_date?: unknown;
        with_relationship_id?: unknown;
        is_wishlist?: unknown;
        notes?: unknown;
    },
) {
    const validId = assertUuid(locationId, 'id');
    const { data: existing, error: fetchError } = await supabaseAdmin
        .from('travel_locations')
        .select('*')
        .eq('id', validId)
        .maybeSingle();

    if (fetchError) throw new AgentError(500, `Failed to load travel location: ${fetchError.message}`);
    if (!existing) throw new AgentError(404, 'Travel location not found');
    if ((existing as TravelLocationRow).user_id !== user.id) {
        throw new AgentError(403, 'Only the owner can update this travel location');
    }

    const patch: Record<string, string | boolean | null> = {};
    if (updates.name !== undefined) patch.name = assertNonEmptyString(updates.name, 'name');
    if (updates.latitude !== undefined) {
        const lat = asOptionalFiniteNumber(updates.latitude, 'latitude');
        if (lat === undefined || lat < -90 || lat > 90) {
            throw new AgentError(400, 'latitude must be in [-90, 90]');
        }
        patch.latitude = String(lat);
    }
    if (updates.longitude !== undefined) {
        const lon = asOptionalFiniteNumber(updates.longitude, 'longitude');
        if (lon === undefined || lon < -180 || lon > 180) {
            throw new AgentError(400, 'longitude must be in [-180, 180]');
        }
        patch.longitude = String(lon);
    }
    if (updates.country !== undefined) patch.country = asOptionalTrimmedString(updates.country) ?? null;
    if (updates.city !== undefined) patch.city = asOptionalTrimmedString(updates.city) ?? null;
    if (updates.visited_date !== undefined) {
        patch.visited_date = updates.visited_date ? assertIsoDate(updates.visited_date, 'visited_date') : null;
    }
    if (updates.with_relationship_id !== undefined) {
        const relId = asOptionalUuid(updates.with_relationship_id, 'with_relationship_id') ?? null;
        if (relId && relId !== user.id) {
            const contacts = await getAcceptedContactIds(user.id);
            if (!contacts.has(relId)) {
                throw new AgentError(403, 'with_relationship_id must be an accepted contact');
            }
        }
        patch.with_relationship_id = relId;
    }
    if (updates.is_wishlist !== undefined) patch.is_wishlist = updates.is_wishlist === true;
    if (updates.notes !== undefined) patch.notes = asOptionalTrimmedString(updates.notes) ?? null;

    if (Object.keys(patch).length === 0) {
        const [enriched] = await enrichLocations(user, [existing as TravelLocationRow]);
        return enriched;
    }

    const { data, error } = await supabaseAdmin
        .from('travel_locations')
        .update(patch)
        .eq('id', validId)
        .select('*')
        .single();
    if (error || !data) throw new AgentError(500, `Failed to update travel location: ${error?.message ?? 'unknown error'}`);

    const [enriched] = await enrichLocations(user, [data as TravelLocationRow]);
    return enriched;
}

export async function deleteTravelLocation(user: AgentUser, locationId: string) {
    const validId = assertUuid(locationId, 'id');
    const { data: existing, error: fetchError } = await supabaseAdmin
        .from('travel_locations')
        .select('id, user_id')
        .eq('id', validId)
        .maybeSingle();

    if (fetchError) throw new AgentError(500, `Failed to load travel location: ${fetchError.message}`);
    if (!existing) throw new AgentError(404, 'Travel location not found');
    if ((existing as { user_id: string }).user_id !== user.id) {
        throw new AgentError(403, 'Only the owner can delete this travel location');
    }

    const { error } = await supabaseAdmin.from('travel_locations').delete().eq('id', validId);
    if (error) throw new AgentError(500, `Failed to delete travel location: ${error.message}`);
    return { deleted: true, id: validId };
}
