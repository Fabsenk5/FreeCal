import { pgTable, uuid, text, boolean, timestamp, jsonb, integer, numeric, primaryKey, unique } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Profiles Table (Extends Auth Users - though here we might treat it as the main user table)
export const profiles = pgTable('profiles', {
    id: uuid('id').primaryKey().defaultRandom(), // In migration, we might need to preserve UUIDs
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'), // Added for custom auth migration
    displayName: text('display_name').notNull(),
    avatarUrl: text('avatar_url'),
    calendarColor: text('calendar_color').notNull().default('hsl(217, 91%, 60%)'),
    isApproved: boolean('is_approved').default(false),
    approvalStatus: text('approval_status', { enum: ['pending', 'approved', 'rejected'] }).default('pending'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    approvedBy: uuid('approved_by'), // Self-reference if implementing foreign keys to profiles
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
    resetToken: text('reset_token'),
    resetTokenExpires: timestamp('reset_token_expires', { withTimezone: true }),
});

// Relationships Table
export const relationships = pgTable('relationships', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    relatedUserId: uuid('related_user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['pending', 'accepted', 'rejected'] }).default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (t) => ({
    uniqueUserRelated: unique().on(t.userId, t.relatedUserId),
}));

// Events Table
export const events = pgTable('events', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    startTime: timestamp('start_time', { withTimezone: true }).notNull(),
    endTime: timestamp('end_time', { withTimezone: true }).notNull(),
    isAllDay: boolean('is_all_day').default(false),
    color: text('color').notNull(),
    recurrenceRule: text('recurrence_rule'),
    recurrenceType: text('recurrence_type', { enum: ['none', 'daily', 'weekly', 'monthly', 'custom'] }).default('none'),
    recurrenceDays: text('recurrence_days').array(),
    recurrenceInterval: integer('recurrence_interval'),
    recurrenceEndDate: timestamp('recurrence_end_date', { withTimezone: true }),
    recurrenceExceptions: text('recurrence_exceptions').array(), // ISO date strings of excluded occurrences
    importedFromDevice: boolean('imported_from_device').default(false),
    location: text('location'),
    url: text('url'),
    isTentative: boolean('is_tentative'),
    alerts: jsonb('alerts').array(),
    travelTime: text('travel_time'),
    originalCalendarId: text('original_calendar_id'),
    attendees: jsonb('attendees').array(), // Legacy field, keeping for schema match
    structuredMetadata: jsonb('structured_metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

// Event Attendees Table
export const eventAttendees = pgTable('event_attendees', {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: uuid('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['pending', 'accepted', 'declined'] }).default('pending'),
    isAttendee: boolean('is_attendee').default(true), // Added from recent checklist
    isEditor: boolean('is_editor').default(false), // Can edit the event
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (t) => ({
    uniqueEventUser: unique().on(t.eventId, t.userId),
}));

// Event Viewers Table
export const eventViewers = pgTable('event_viewers', {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: uuid('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    isEditor: boolean('is_editor').default(false), // Can edit the event
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (t) => ({
    uniqueEventUserViewer: unique().on(t.eventId, t.userId),
}));

// Feature Wishes Table
export const featureWishes = pgTable('feature_wishes', {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    status: text('status', { enum: ['pending', 'completed'] }).default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    createdBy: uuid('created_by'), // Optional: track who created it (profile ID)
});

// Travel Locations Table (World Map Feature)
export const travelLocations = pgTable('travel_locations', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    latitude: text('latitude').notNull(), // Stored as text for precision, parsed on read
    longitude: text('longitude').notNull(),
    country: text('country'),
    city: text('city'),
    visitedDate: timestamp('visited_date', { withTimezone: true }),
    withRelationshipId: uuid('with_relationship_id').references(() => profiles.id, { onDelete: 'set null' }),
    isWishlist: boolean('is_wishlist').default(false),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

// Push Subscriptions Table
export const pushSubscriptions = pgTable('push_subscriptions', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// Event Comments Table
export const eventComments = pgTable('event_comments', {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: uuid('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// Event Checklists Table
export const eventChecklists = pgTable('event_checklists', {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: uuid('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    isCompleted: boolean('is_completed').default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// Shopping Lists Table (Bring!-style lists; authoritative RLS lives in supabase/shopping.sql)
export const shoppingLists = pgTable('shopping_lists', {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    template: text('template', { enum: ['lebensmittel', 'haushalt', 'einrichtung', 'custom'] }).notNull().default('custom'),
    color: text('color').notNull().default('#E85D66'),
    trackToPantry: boolean('track_to_pantry').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Shopping List Members Table
export const shoppingListMembers = pgTable('shopping_list_members', {
    listId: uuid('list_id').notNull().references(() => shoppingLists.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['editor', 'viewer'] }).notNull().default('editor'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
    pk: primaryKey({ columns: [t.listId, t.userId] }),
}));

// Shopping Items Table
export const shoppingItems = pgTable('shopping_items', {
    id: uuid('id').primaryKey().defaultRandom(),
    listId: uuid('list_id').notNull().references(() => shoppingLists.id, { onDelete: 'cascade' }),
    catalogKey: text('catalog_key').notNull(),
    name: text('name').notNull(),
    quantity: numeric('quantity').notNull().default('1'),
    unit: text('unit').notNull().default(''),
    note: text('note').notNull().default(''),
    category: text('category').notNull().default('sonstiges'),
    status: text('status', { enum: ['open', 'bought'] }).notNull().default('open'),
    addedBy: uuid('added_by').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    boughtAt: timestamp('bought_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Household Pantry Table ("Vorrat Zuhause")
export const pantryItems = pgTable('pantry_items', {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    catalogKey: text('catalog_key').notNull(),
    name: text('name').notNull(),
    quantity: numeric('quantity').notNull().default('1'),
    unit: text('unit').notNull().default(''),
    category: text('category').notNull().default('sonstiges'),
    sourceListId: uuid('source_list_id').references(() => shoppingLists.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
    uniqueOwnerCatalog: unique().on(t.ownerId, t.catalogKey),
}));

