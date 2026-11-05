-- ============================================================
-- FreeCal Shopping Lists + Pantry Migration
-- ============================================================
-- Idempotent: safe to run multiple times in the Supabase SQL Editor.
-- Creates the tables, helper functions and RLS policies for the
-- Bring!-style shopping feature with the "Vorrat Zuhause" (pantry) twist.
--
-- The frontend talks to Supabase directly (src/lib/api.ts + RLS), so
-- this file is the authoritative schema for the feature. The Express
-- backend (Neon) is not involved.
--
-- Prerequisites:
--   * public.profiles                      (supabase/migration.sql)
--   * public.update_updated_at_column()    (supabase/migration.sql)
--   * public.is_approved_user()            (supabase/security_hardening.sql)
--   * public.is_confirmed_contact()        (supabase/moodboards.sql)
--
-- Access model (mirrors mood boards):
--   * owner  - full control: edit/delete the list, manage members,
--              moderate (edit/delete) any item
--   * editor - member role: add items, buy items; edit/delete own items
--   * viewer - member role: see everything; no mutations
--   * Members can only be confirmed contacts (accepted relationship).
--   * All policies are gated on public.is_approved_user().
--
-- Pantry model ("Vorrat Zuhause", global + shared):
--   * Each pantry row belongs to a household owner (the owner of the
--     list the item was bought from).
--   * Access: the owner plus members of ANY track_to_pantry list of that
--     owner. Sharing follows the lists automatically — no separate
--     pantry member table.
-- ============================================================

BEGIN;

-- ============================================================
-- S1 - TABLES
-- ============================================================

-- A shopping list is owned by exactly one user; all other access is
-- granted through shopping_list_members rows.
-- template presets the pantry toggle: 'lebensmittel' defaults
-- track_to_pantry to true, everything else to false.
CREATE TABLE IF NOT EXISTS public.shopping_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
    template TEXT NOT NULL DEFAULT 'custom'
        CHECK (template IN ('lebensmittel', 'haushalt', 'einrichtung', 'custom')),
    color TEXT NOT NULL DEFAULT '#E85D66',
    track_to_pantry BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Shared access list. role='editor' may add/buy items, role='viewer' is
-- read-only. The owner is NOT listed here.
CREATE TABLE IF NOT EXISTS public.shopping_list_members (
    list_id UUID NOT NULL REFERENCES public.shopping_lists(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('editor', 'viewer')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (list_id, user_id)
);

-- An item on a list. status='open' means "to buy" (red tile);
-- status='bought' rows are kept as history ("Zuletzt verwendet")
-- and can be re-added with one tap.
-- catalog_key links the row to the static frontend catalog
-- (src/data/shoppingCatalog.ts); free-text items use a
-- 'custom:<normalized-name>' key.
CREATE TABLE IF NOT EXISTS public.shopping_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    list_id UUID NOT NULL REFERENCES public.shopping_lists(id) ON DELETE CASCADE,
    catalog_key TEXT NOT NULL,
    name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
    quantity NUMERIC NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'sonstiges',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'bought')),
    added_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    bought_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The household stock ("Vorrat Zuhause"). One row per (owner, catalog_key);
-- buying the same article again increments quantity.
CREATE TABLE IF NOT EXISTS public.pantry_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    catalog_key TEXT NOT NULL,
    name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
    quantity NUMERIC NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'sonstiges',
    source_list_id UUID REFERENCES public.shopping_lists(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (owner_id, catalog_key)
);

-- ============================================================
-- S2 - INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_shopping_lists_owner ON public.shopping_lists(owner_id);
CREATE INDEX IF NOT EXISTS idx_shopping_lists_updated_at ON public.shopping_lists(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_shopping_list_members_user ON public.shopping_list_members(user_id);
CREATE INDEX IF NOT EXISTS idx_shopping_items_list ON public.shopping_items(list_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shopping_items_added_by ON public.shopping_items(added_by);
CREATE INDEX IF NOT EXISTS idx_pantry_items_owner ON public.pantry_items(owner_id, updated_at DESC);

-- ============================================================
-- S3 - updated_at TRIGGERS + ACTIVITY BUBBLING
-- ============================================================

DROP TRIGGER IF EXISTS update_shopping_lists_updated_at ON public.shopping_lists;
CREATE TRIGGER update_shopping_lists_updated_at
    BEFORE UPDATE ON public.shopping_lists
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_shopping_items_updated_at ON public.shopping_items;
CREATE TRIGGER update_shopping_items_updated_at
    BEFORE UPDATE ON public.shopping_items
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_pantry_items_updated_at ON public.pantry_items;
CREATE TRIGGER update_pantry_items_updated_at
    BEFORE UPDATE ON public.pantry_items
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Bubble item activity up to the list so the overview can sort by
-- "last activity". SECURITY DEFINER because editors may trigger this
-- while only the owner has an UPDATE policy on shopping_lists.
CREATE OR REPLACE FUNCTION public.touch_shopping_list_from_item()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.shopping_lists SET updated_at = NOW()
    WHERE id = COALESCE(NEW.list_id, OLD.list_id);
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.touch_shopping_list_from_item() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS touch_shopping_list_on_item ON public.shopping_items;
CREATE TRIGGER touch_shopping_list_on_item
    AFTER INSERT OR UPDATE OR DELETE ON public.shopping_items
    FOR EACH ROW EXECUTE FUNCTION public.touch_shopping_list_from_item();

-- ============================================================
-- S4 - HELPER FUNCTIONS
-- ============================================================
-- All helpers are SECURITY DEFINER so the membership checks inside RLS
-- policies cannot recurse into the same policies and do not depend on
-- the caller's row visibility.

-- Is the current user the owner of the list?
CREATE OR REPLACE FUNCTION public.is_shopping_list_owner(p_list_id UUID)
RETURNS boolean AS $$
    SELECT p_list_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.shopping_lists l
        WHERE l.id = p_list_id AND l.owner_id = auth.uid()
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Is the current user the owner or any member (editor/viewer)?
CREATE OR REPLACE FUNCTION public.can_access_shopping_list(p_list_id UUID)
RETURNS boolean AS $$
    SELECT p_list_id IS NOT NULL AND (
        EXISTS (
            SELECT 1 FROM public.shopping_lists l
            WHERE l.id = p_list_id AND l.owner_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.shopping_list_members m
            WHERE m.list_id = p_list_id AND m.user_id = auth.uid()
        )
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- May the current user mutate items? Owner or member with role 'editor'.
CREATE OR REPLACE FUNCTION public.can_edit_shopping_list(p_list_id UUID)
RETURNS boolean AS $$
    SELECT p_list_id IS NOT NULL AND (
        EXISTS (
            SELECT 1 FROM public.shopping_lists l
            WHERE l.id = p_list_id AND l.owner_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.shopping_list_members m
            WHERE m.list_id = p_list_id AND m.user_id = auth.uid() AND m.role = 'editor'
        )
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Same as can_access_shopping_list, but resolved through an item.
CREATE OR REPLACE FUNCTION public.can_access_shopping_item(p_item_id UUID)
RETURNS boolean AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.shopping_items i
        WHERE i.id = p_item_id AND public.can_access_shopping_list(i.list_id)
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Same as is_shopping_list_owner, but resolved through an item.
CREATE OR REPLACE FUNCTION public.is_shopping_list_owner_of_item(p_item_id UUID)
RETURNS boolean AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.shopping_items i
        WHERE i.id = p_item_id AND public.is_shopping_list_owner(i.list_id)
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- May the current user see/mutate the pantry of the given household
-- owner? The owner, plus members of ANY track_to_pantry list of that
-- owner (sharing follows the lists — no separate pantry members).
CREATE OR REPLACE FUNCTION public.can_access_pantry(p_owner_id UUID)
RETURNS boolean AS $$
    SELECT p_owner_id IS NOT NULL AND (
        p_owner_id = auth.uid()
        OR EXISTS (
            SELECT 1
            FROM public.shopping_lists l
            JOIN public.shopping_list_members m ON m.list_id = l.id
            WHERE l.owner_id = p_owner_id
              AND l.track_to_pantry = true
              AND m.user_id = auth.uid()
        )
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.is_shopping_list_owner(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_access_shopping_list(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_edit_shopping_list(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_access_shopping_item(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_shopping_list_owner_of_item(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_access_pantry(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_shopping_list_owner(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_shopping_list(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_shopping_list(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_shopping_item(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_shopping_list_owner_of_item(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_pantry(UUID) TO authenticated;

-- ============================================================
-- S5 - ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_list_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pantry_items ENABLE ROW LEVEL SECURITY;

-- === SHOPPING LISTS ===
-- The direct predicate owner_id = auth.uid() is required next to the
-- helper call: the frontend inserts via .insert().select() and the
-- helper cannot see the just-inserted row within the same statement.
DROP POLICY IF EXISTS "shopping_lists_select_access" ON public.shopping_lists;
CREATE POLICY "shopping_lists_select_access" ON public.shopping_lists
    FOR SELECT TO authenticated USING (
        public.is_approved_user()
        AND (owner_id = auth.uid() OR public.can_access_shopping_list(id))
    );

DROP POLICY IF EXISTS "shopping_lists_insert_own" ON public.shopping_lists;
CREATE POLICY "shopping_lists_insert_own" ON public.shopping_lists
    FOR INSERT TO authenticated WITH CHECK (
        public.is_approved_user() AND owner_id = auth.uid()
    );

DROP POLICY IF EXISTS "shopping_lists_update_own" ON public.shopping_lists;
CREATE POLICY "shopping_lists_update_own" ON public.shopping_lists
    FOR UPDATE TO authenticated
    USING (public.is_approved_user() AND owner_id = auth.uid())
    WITH CHECK (public.is_approved_user() AND owner_id = auth.uid());

DROP POLICY IF EXISTS "shopping_lists_delete_own" ON public.shopping_lists;
CREATE POLICY "shopping_lists_delete_own" ON public.shopping_lists
    FOR DELETE TO authenticated USING (
        public.is_approved_user() AND owner_id = auth.uid()
    );

-- === SHOPPING LIST MEMBERS ===
-- Everyone with access may see the member list.
DROP POLICY IF EXISTS "shopping_list_members_select_access" ON public.shopping_list_members;
CREATE POLICY "shopping_list_members_select_access" ON public.shopping_list_members
    FOR SELECT TO authenticated USING (
        public.is_approved_user() AND public.can_access_shopping_list(list_id)
    );

-- Only the owner invites, and only confirmed contacts.
DROP POLICY IF EXISTS "shopping_list_members_insert_owner" ON public.shopping_list_members;
CREATE POLICY "shopping_list_members_insert_owner" ON public.shopping_list_members
    FOR INSERT TO authenticated WITH CHECK (
        public.is_approved_user()
        AND public.is_shopping_list_owner(list_id)
        AND public.is_confirmed_contact(user_id)
    );

-- Only the owner changes roles.
DROP POLICY IF EXISTS "shopping_list_members_update_owner" ON public.shopping_list_members;
CREATE POLICY "shopping_list_members_update_owner" ON public.shopping_list_members
    FOR UPDATE TO authenticated
    USING (public.is_approved_user() AND public.is_shopping_list_owner(list_id))
    WITH CHECK (public.is_approved_user() AND public.is_shopping_list_owner(list_id));

-- Owner removes members; members may remove themselves (leave list).
DROP POLICY IF EXISTS "shopping_list_members_delete_owner_or_self" ON public.shopping_list_members;
CREATE POLICY "shopping_list_members_delete_owner_or_self" ON public.shopping_list_members
    FOR DELETE TO authenticated USING (
        public.is_approved_user()
        AND (public.is_shopping_list_owner(list_id) OR user_id = auth.uid())
    );

-- === SHOPPING ITEMS ===
DROP POLICY IF EXISTS "shopping_items_select_access" ON public.shopping_items;
CREATE POLICY "shopping_items_select_access" ON public.shopping_items
    FOR SELECT TO authenticated USING (
        public.is_approved_user() AND public.can_access_shopping_list(list_id)
    );

-- Owner and editors add items; added_by must be the acting user.
DROP POLICY IF EXISTS "shopping_items_insert_editors" ON public.shopping_items;
CREATE POLICY "shopping_items_insert_editors" ON public.shopping_items
    FOR INSERT TO authenticated WITH CHECK (
        public.is_approved_user()
        AND public.can_edit_shopping_list(list_id)
        AND added_by = auth.uid()
    );

-- Editors (and the owner) update any item on lists they can edit, so
-- buying each other's items works; the owner may additionally moderate.
DROP POLICY IF EXISTS "shopping_items_update_editors" ON public.shopping_items;
CREATE POLICY "shopping_items_update_editors" ON public.shopping_items
    FOR UPDATE TO authenticated
    USING (
        public.is_approved_user()
        AND (
            public.is_shopping_list_owner_of_item(id)
            OR EXISTS (
                SELECT 1 FROM public.shopping_items i
                WHERE i.id = shopping_items.id
                  AND public.can_edit_shopping_list(i.list_id)
            )
        )
    )
    WITH CHECK (
        public.is_approved_user()
        AND (
            public.is_shopping_list_owner_of_item(id)
            OR EXISTS (
                SELECT 1 FROM public.shopping_items i
                WHERE i.id = shopping_items.id
                  AND public.can_edit_shopping_list(i.list_id)
            )
        )
    );

-- Same circle may delete items.
DROP POLICY IF EXISTS "shopping_items_delete_editors" ON public.shopping_items;
CREATE POLICY "shopping_items_delete_editors" ON public.shopping_items
    FOR DELETE TO authenticated USING (
        public.is_approved_user()
        AND (
            public.is_shopping_list_owner_of_item(id)
            OR EXISTS (
                SELECT 1 FROM public.shopping_items i
                WHERE i.id = shopping_items.id
                  AND public.can_edit_shopping_list(i.list_id)
            )
        )
    );

-- === PANTRY ITEMS ===
DROP POLICY IF EXISTS "pantry_items_select_access" ON public.pantry_items;
CREATE POLICY "pantry_items_select_access" ON public.pantry_items
    FOR SELECT TO authenticated USING (
        public.is_approved_user() AND public.can_access_pantry(owner_id)
    );

-- Owner and list members with edit rights stock the pantry.
DROP POLICY IF EXISTS "pantry_items_insert_access" ON public.pantry_items;
CREATE POLICY "pantry_items_insert_access" ON public.pantry_items
    FOR INSERT TO authenticated WITH CHECK (
        public.is_approved_user() AND public.can_access_pantry(owner_id)
    );

DROP POLICY IF EXISTS "pantry_items_update_access" ON public.pantry_items;
CREATE POLICY "pantry_items_update_access" ON public.pantry_items
    FOR UPDATE TO authenticated
    USING (public.is_approved_user() AND public.can_access_pantry(owner_id))
    WITH CHECK (public.is_approved_user() AND public.can_access_pantry(owner_id));

DROP POLICY IF EXISTS "pantry_items_delete_access" ON public.pantry_items;
CREATE POLICY "pantry_items_delete_access" ON public.pantry_items
    FOR DELETE TO authenticated USING (
        public.is_approved_user() AND public.can_access_pantry(owner_id)
    );

COMMIT;

-- ============================================================
-- Verification queries (run manually after applying)
-- ============================================================
-- SELECT tablename, rowsecurity FROM pg_tables
-- WHERE schemaname = 'public'
--   AND tablename IN ('shopping_lists', 'shopping_list_members',
--                     'shopping_items', 'pantry_items');
--
-- SELECT tablename, policyname, cmd FROM pg_policies
-- WHERE schemaname = 'public'
--   AND tablename LIKE 'shopping_%' OR tablename LIKE 'pantry_%'
-- ORDER BY tablename, policyname;
