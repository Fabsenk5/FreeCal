-- ============================================================
-- FreeCal Performance Indexes, Atomic Shopping RPC & Realtime
-- ============================================================
-- Idempotent: safe to run multiple times in the Supabase SQL Editor.
--
-- Sections:
--   P1 - Core table indexes (events, attendees, viewers, relationships, travel)
--   P2 - Guarded indexes for backend-managed tables (comments, checklists, push)
--   P3 - Atomic RPC: buy_shopping_item_to_pantry(p_item_id)
--   P4 - Supabase Realtime publication for shopping tables
-- ============================================================

BEGIN;

-- ============================================================
-- P1 - Core table indexes
-- ============================================================

-- Events: owner lookups, calendar range queries, and recurring-event OR branch
CREATE INDEX IF NOT EXISTS idx_events_user_time
    ON public.events (user_id, start_time, end_time);

CREATE INDEX IF NOT EXISTS idx_events_time_range
    ON public.events (start_time, end_time);

CREATE INDEX IF NOT EXISTS idx_events_recurring
    ON public.events (start_time)
    WHERE recurrence_type <> 'none';

-- Event attendees & viewers: RLS subqueries (get_accessible_events / is_event_participant)
-- and event detail lookups
CREATE INDEX IF NOT EXISTS idx_event_attendees_user
    ON public.event_attendees (user_id);

CREATE INDEX IF NOT EXISTS idx_event_attendees_event
    ON public.event_attendees (event_id);

CREATE INDEX IF NOT EXISTS idx_event_viewers_user
    ON public.event_viewers (user_id);

CREATE INDEX IF NOT EXISTS idx_event_viewers_event
    ON public.event_viewers (event_id);

-- Relationships: both directions + status filter
CREATE INDEX IF NOT EXISTS idx_relationships_user_status
    ON public.relationships (user_id, status);

CREATE INDEX IF NOT EXISTS idx_relationships_related_status
    ON public.relationships (related_user_id, status);

-- Travel locations: own list ordered newest first + tagged relationship lookups
CREATE INDEX IF NOT EXISTS idx_travel_locations_user
    ON public.travel_locations (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_travel_locations_rel
    ON public.travel_locations (with_relationship_id);

-- ============================================================
-- P2 - Guarded indexes for optional / Drizzle-managed tables
-- ============================================================

DO $$
BEGIN
    IF to_regclass('public.event_comments') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_event_comments_event ON public.event_comments (event_id, created_at DESC)';
    END IF;

    IF to_regclass('public.event_checklists') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_event_checklists_event ON public.event_checklists (event_id, created_at)';
    END IF;

    IF to_regclass('public.push_subscriptions') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON public.push_subscriptions (user_id)';
    END IF;
END
$$;

-- ============================================================
-- P3 - Atomic shopping buy + pantry upsert RPC
-- ============================================================
-- Marks a shopping_items row as bought and, when its list has
-- track_to_pantry = true, atomically upserts/increments the
-- owner's pantry_items row in a single DB roundtrip.
-- SECURITY INVOKER ensures all existing RLS policies remain enforced.

CREATE OR REPLACE FUNCTION public.buy_shopping_item_to_pantry(p_item_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_item RECORD;
    v_list RECORD;
BEGIN
    UPDATE public.shopping_items
    SET status = 'bought',
        bought_at = NOW(),
        updated_at = NOW()
    WHERE id = p_item_id
    RETURNING list_id, catalog_key, name, quantity, unit, category
    INTO v_item;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Shopping item not found or not editable';
    END IF;

    SELECT owner_id, track_to_pantry
    INTO v_list
    FROM public.shopping_lists
    WHERE id = v_item.list_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Shopping list not found';
    END IF;

    IF v_list.track_to_pantry THEN
        INSERT INTO public.pantry_items (
            owner_id,
            catalog_key,
            name,
            quantity,
            unit,
            category,
            source_list_id
        )
        VALUES (
            v_list.owner_id,
            v_item.catalog_key,
            v_item.name,
            v_item.quantity,
            v_item.unit,
            v_item.category,
            v_item.list_id
        )
        ON CONFLICT (owner_id, catalog_key) DO UPDATE
        SET quantity = public.pantry_items.quantity + EXCLUDED.quantity,
            name = EXCLUDED.name,
            unit = EXCLUDED.unit,
            category = EXCLUDED.category,
            source_list_id = EXCLUDED.source_list_id,
            updated_at = NOW();
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.buy_shopping_item_to_pantry(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buy_shopping_item_to_pantry(UUID) TO authenticated;

-- ============================================================
-- P4 - Enable Supabase Realtime publication for shopping tables
-- ============================================================

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF to_regclass('public.shopping_lists') IS NOT NULL
           AND NOT EXISTS (
               SELECT 1 FROM pg_publication_tables
               WHERE pubname = 'supabase_realtime'
                 AND schemaname = 'public'
                 AND tablename = 'shopping_lists'
           )
        THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.shopping_lists;
        END IF;

        IF to_regclass('public.shopping_items') IS NOT NULL
           AND NOT EXISTS (
               SELECT 1 FROM pg_publication_tables
               WHERE pubname = 'supabase_realtime'
                 AND schemaname = 'public'
                 AND tablename = 'shopping_items'
           )
        THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.shopping_items;
        END IF;

        IF to_regclass('public.pantry_items') IS NOT NULL
           AND NOT EXISTS (
               SELECT 1 FROM pg_publication_tables
               WHERE pubname = 'supabase_realtime'
                 AND schemaname = 'public'
                 AND tablename = 'pantry_items'
           )
        THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.pantry_items;
        END IF;
    END IF;
END
$$;

COMMIT;
