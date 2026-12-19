// TYPE DEFINITIONS (unchanged from old api.ts)
// ============================================================

export interface User {
    id: string;
    email: string;
    display_name: string;
    avatar_url?: string;
    calendar_color: string;
}

export interface AuthResponse {
    user: User;
    token: string;
}

export interface Event {
    id: string;
    user_id: string;
    title: string;
    description: string | null;
    start_time: string;
    end_time: string;
    is_all_day: boolean;
    color: string;
    recurrence_rule: string | null;
    recurrence_type: 'none' | 'daily' | 'weekly' | 'monthly' | 'custom';
    recurrence_days: string[] | null;
    recurrence_interval: number | null;
    recurrence_end_date: string | null;
    recurrence_exceptions: string[] | null;
    imported_from_device: boolean;
    location: string | null;
    url: string | null;
    is_tentative: boolean;
    alerts: Record<string, unknown>[] | null;
    travel_time: string | null;
    original_calendar_id: string | null;
    attendees: string[] | null;
    structured_metadata: Record<string, unknown> | null;
    created_at: string;
    updated_at: string;
}

export interface EventAttendeeDetail {
    /** Row id of event_attendees — populated by fetchEvents; absent in synthetic shapes (e.g. createEvent result). */
    id?: string;
    userId: string;
    /** Snake-case alias of userId — populated by fetchEvents for consumers that read raw column names. */
    user_id?: string;
    status: 'pending' | 'accepted' | 'declined';
}

export interface EventWithAttendees extends Event {
    attendees: string[];
    attendees_details?: EventAttendeeDetail[];
    viewers?: string[];
    creator_name?: string;
    creator_color?: string;
    isViewer?: boolean;
    isValentineEvent?: boolean;
    _originalEventId?: string;
}

export interface Profile {
    id: string;
    email: string;
    display_name: string;
    avatar_url?: string | null;
    calendar_color: string;
    is_approved: boolean;
    approval_status: 'pending' | 'approved' | 'rejected';
    approved_at?: string | null;
    approved_by?: string | null;
    created_at: string;
    updated_at: string;
    is_admin?: boolean;
    needs_password_reset?: boolean;
}

export interface Relationship {
    id: string;
    user_id: string;
    related_user_id: string;
    status: 'pending' | 'accepted' | 'rejected';
    created_at: string;
    updated_at: string;
}

export interface EventAttendee {
    id: string;
    event_id: string;
    user_id: string;
    is_attendee: boolean;
    status: 'pending' | 'accepted' | 'declined';
    created_at: string;
}

export interface EventViewer {
    id: string;
    event_id: string;
    user_id: string;
    created_at: string;
}

export interface TravelLocation {
    id: string;
    userId: string;
    name: string;
    latitude: string;
    longitude: string;
    country?: string | null;
    city?: string | null;
    visitedDate?: string | null;
    withRelationshipId?: string | null;
    isWishlist: boolean;
    notes?: string | null;
    createdAt: string;
    updatedAt: string;
    isOwn?: boolean;
    ownerName?: string;
    ownerColor?: string;
    withRelationshipName?: string | null;
}

export interface RelationshipWithProfile extends Relationship {
    profile: Profile | null;
}

export interface FeatureWish {
    id: string;
    title: string;
    status: 'pending' | 'completed';
    created_at: string;
    created_by: string | null;
}

export interface EventMutationInput {
    title?: string;
    description?: string | null;
    start_time?: string;
    end_time?: string;
    is_all_day?: boolean;
    color?: string;
    recurrence_rule?: string | null;
    recurrence_type?: 'none' | 'daily' | 'weekly' | 'monthly' | 'custom';
    recurrence_days?: string[] | null;
    recurrence_interval?: number | null;
    recurrence_end_date?: string | null;
    recurrence_exceptions?: string[] | null;
    imported_from_device?: boolean;
    location?: string | null;
    url?: string | null;
    is_tentative?: boolean;
    alerts?: Record<string, unknown>[] | null;
    travel_time?: string | number | null;
    original_calendar_id?: string | null;
    structured_metadata?: Record<string, unknown> | null;
    attendees?: string[];
    viewers?: string[];
}

export interface TravelLocationInput {
    name?: string;
    latitude?: string | number;
    longitude?: string | number;
    country?: string | null;
    city?: string | null;
    visitedDate?: string | null;
    withRelationshipId?: string | null;
    isWishlist?: boolean;
    notes?: string | null;
}


export interface FetchEventsOptions {
    rangeStart?: Date;
    rangeEnd?: Date;
}

export interface ParticipantDiff {
    /** user_ids in desired but not in existing — must be inserted. */
    toInsert: string[];
    /** user_ids in existing but not in desired — must be deleted. */
    toDelete: string[];
    /** user_ids in both — left untouched so row state (RSVP status, flags) survives. */
    toKeep: string[];
}


export interface EventComment {
    id: string;
    eventId: string;
    userId: string;
    content: string;
    createdAt: string;
    user: {
        displayName: string;
        avatarUrl?: string | null;
    };
}

export interface EventChecklistItem {
    id: string;
    eventId: string;
    title: string;
    isCompleted: boolean;
    createdAt: string;
}
