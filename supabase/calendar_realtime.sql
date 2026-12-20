-- ============================================================
-- FreeCal Calendar Realtime Publication
-- ============================================================
-- Idempotent: safe to run multiple times in the Supabase SQL Editor.
-- Enables Supabase Realtime postgres_changes for calendar tables so
-- new/updated events, RSVPs and relationships appear live.
-- ============================================================

BEGIN;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        FOREACH tbl IN ARRAY ARRAY['events', 'event_attendees', 'event_viewers', 'relationships']
        LOOP
            IF to_regclass('public.' || tbl) IS NOT NULL
               AND NOT EXISTS (
                   SELECT 1 FROM pg_publication_tables
                   WHERE pubname = 'supabase_realtime'
                     AND schemaname = 'public'
                     AND tablename = tbl
               )
            THEN
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
            END IF;
        END LOOP;
    END IF;
END
$$;

COMMIT;
