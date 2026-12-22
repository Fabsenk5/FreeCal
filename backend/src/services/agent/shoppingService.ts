import { supabaseAdmin } from '../../db/supabaseAdmin';
import type { AgentUser } from '../../middleware/agentAuth';
import {
    AgentError,
    asOptionalPositiveNumber,
    asOptionalTrimmedString,
    assertNonEmptyString,
    assertUuid,
} from './errors';
import { resolveShoppingItemMeta } from './shoppingCatalogMatcher';

export type ShoppingListTemplate = 'lebensmittel' | 'haushalt' | 'einrichtung' | 'custom';
export type ShoppingListRole = 'owner' | 'editor' | 'viewer';

interface ShoppingListRow {
    id: string;
    owner_id: string;
    name: string;
    template: string;
    color: string;
    track_to_pantry: boolean;
    created_at: string;
    updated_at: string;
}

interface ShoppingMemberRow {
    list_id: string;
    user_id: string;
    role: string;
}

interface ShoppingItemRow {
    id: string;
    list_id: string;
    catalog_key: string;
    name: string;
    quantity: number | string;
    unit: string;
    note: string;
    category: string;
    status: 'open' | 'bought';
    added_by: string;
    bought_at: string | null;
    created_at: string;
    updated_at: string;
}

interface PantryItemRow {
    id: string;
    owner_id: string;
    catalog_key: string;
    name: string;
    quantity: number | string;
    unit: string;
    category: string;
    source_list_id: string | null;
    created_at: string;
    updated_at: string;
}

interface ProfileMiniRow {
    id: string;
    display_name: string;
    calendar_color: string | null;
}

export interface AccessibleShoppingList extends ShoppingListRow {
    my_role: ShoppingListRole;
    owner_name: string;
    members: { user_id: string; role: string; display_name: string }[];
    open_count: number;
}

const VALID_TEMPLATES = new Set<string>(['lebensmittel', 'haushalt', 'einrichtung', 'custom']);

function normalizeItem(row: ShoppingItemRow) {
    return {
        ...row,
        quantity: Number(row.quantity),
    };
}

function normalizePantryItem(row: PantryItemRow, ownerName?: string) {
    return {
        ...row,
        quantity: Number(row.quantity),
        owner_name: ownerName ?? 'Unknown',
    };
}

async function fetchProfileMap(userIds: string[]): Promise<Map<string, ProfileMiniRow>> {
    const unique = [...new Set(userIds.filter(Boolean))];
    const map = new Map<string, ProfileMiniRow>();
    if (unique.length === 0) return map;

    const { data, error } = await supabaseAdmin
        .from('profiles')
        .select('id, display_name, calendar_color')
        .in('id', unique);
    if (error) throw new AgentError(500, `Failed to load profiles: ${error.message}`);

    for (const row of (data ?? []) as ProfileMiniRow[]) {
        map.set(row.id, row);
    }
    return map;
}

function assertCanEditList(role: ShoppingListRole): void {
    if (role !== 'owner' && role !== 'editor') {
        throw new AgentError(403, 'You only have viewer access to this shopping list');
    }
}

export async function listShoppingLists(user: AgentUser): Promise<AccessibleShoppingList[]> {
    const [ownedRes, memberRes] = await Promise.all([
        supabaseAdmin
            .from('shopping_lists')
            .select('*')
            .eq('owner_id', user.id),
        supabaseAdmin
            .from('shopping_list_members')
            .select('list_id, role')
            .eq('user_id', user.id),
    ]);

    if (ownedRes.error) throw new AgentError(500, `Failed to load shopping lists: ${ownedRes.error.message}`);
    if (memberRes.error) throw new AgentError(500, `Failed to load shopping memberships: ${memberRes.error.message}`);

    const membershipRoleByList = new Map<string, string>();
    const sharedIds: string[] = [];
    for (const m of (memberRes.data ?? []) as { list_id: string; role: string }[]) {
        membershipRoleByList.set(m.list_id, m.role);
        sharedIds.push(m.list_id);
    }

    const listMap = new Map<string, ShoppingListRow>();
    for (const row of (ownedRes.data ?? []) as ShoppingListRow[]) {
        listMap.set(row.id, row);
    }

    const missingSharedIds = sharedIds.filter((id) => !listMap.has(id));
    if (missingSharedIds.length > 0) {
        const sharedRes = await supabaseAdmin
            .from('shopping_lists')
            .select('*')
            .in('id', missingSharedIds);
        if (sharedRes.error) throw new AgentError(500, `Failed to load shared shopping lists: ${sharedRes.error.message}`);
        for (const row of (sharedRes.data ?? []) as ShoppingListRow[]) {
            listMap.set(row.id, row);
        }
    }

    const lists = [...listMap.values()].sort(
        (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
    );
    if (lists.length === 0) return [];

    const listIds = lists.map((l) => l.id);
    const [allMembersRes, openItemsRes] = await Promise.all([
        supabaseAdmin.from('shopping_list_members').select('list_id, user_id, role').in('list_id', listIds),
        supabaseAdmin.from('shopping_items').select('list_id').in('list_id', listIds).eq('status', 'open'),
    ]);
    if (allMembersRes.error) throw new AgentError(500, `Failed to load list members: ${allMembersRes.error.message}`);
    if (openItemsRes.error) throw new AgentError(500, `Failed to count open items: ${openItemsRes.error.message}`);

    const members = (allMembersRes.data ?? []) as ShoppingMemberRow[];
    const membersByList = new Map<string, ShoppingMemberRow[]>();
    for (const m of members) {
        const arr = membersByList.get(m.list_id) ?? [];
        arr.push(m);
        membersByList.set(m.list_id, arr);
    }

    const openCounts = new Map<string, number>();
    for (const row of (openItemsRes.data ?? []) as { list_id: string }[]) {
        openCounts.set(row.list_id, (openCounts.get(row.list_id) ?? 0) + 1);
    }

    const profileMap = await fetchProfileMap([
        ...lists.map((l) => l.owner_id),
        ...members.map((m) => m.user_id),
    ]);

    return lists.map((list) => {
        const myRole: ShoppingListRole = list.owner_id === user.id
            ? 'owner'
            : (membershipRoleByList.get(list.id) === 'editor' ? 'editor' : 'viewer');

        const listMembers = (membersByList.get(list.id) ?? []).map((m) => ({
            user_id: m.user_id,
            role: m.role,
            display_name: profileMap.get(m.user_id)?.display_name ?? 'Unknown',
        }));

        return {
            ...list,
            my_role: myRole,
            owner_name: profileMap.get(list.owner_id)?.display_name ?? 'Unknown',
            members: listMembers,
            open_count: openCounts.get(list.id) ?? 0,
        };
    });
}

async function getAccessibleList(user: AgentUser, listId: string): Promise<AccessibleShoppingList> {
    const validId = assertUuid(listId, 'list_id');
    const lists = await listShoppingLists(user);
    const match = lists.find((l) => l.id === validId);
    if (!match) {
        throw new AgentError(404, 'Shopping list not found or not accessible');
    }
    return match;
}

export async function resolveListForUser(
    user: AgentUser,
    selector: { listId?: string; listName?: string },
): Promise<AccessibleShoppingList> {
    const lists = await listShoppingLists(user);
    if (lists.length === 0) {
        throw new AgentError(404, 'No shopping lists found. Create one first with create_shopping_list.');
    }

    if (selector.listId?.trim()) {
        const id = assertUuid(selector.listId, 'list_id');
        const found = lists.find((l) => l.id === id);
        if (!found) throw new AgentError(404, `Shopping list ${id} not found or not accessible`);
        return found;
    }

    if (selector.listName?.trim()) {
        const needle = selector.listName.trim().toLowerCase();
        const exact = lists.find((l) => l.name.trim().toLowerCase() === needle);
        if (exact) return exact;
        const partial = lists.filter((l) => l.name.toLowerCase().includes(needle));
        if (partial.length === 1) return partial[0];
        if (partial.length > 1) {
            throw new AgentError(
                400,
                `Multiple shopping lists match "${selector.listName}": ${partial.map((l) => l.name).join(', ')}`,
            );
        }
        throw new AgentError(404, `No shopping list matches "${selector.listName}"`);
    }

    // Default: most recently active 'lebensmittel' list, else most recently active list.
    const lebensmittel = lists.find((l) => l.template === 'lebensmittel');
    return lebensmittel ?? lists[0];
}

export async function createShoppingList(
    user: AgentUser,
    input: { name?: unknown; template?: unknown; color?: unknown; track_to_pantry?: unknown },
): Promise<AccessibleShoppingList> {
    const name = assertNonEmptyString(input.name, 'name');
    const rawTemplate = asOptionalTrimmedString(input.template) ?? 'custom';
    if (!VALID_TEMPLATES.has(rawTemplate)) {
        throw new AgentError(400, 'template must be one of: lebensmittel, haushalt, einrichtung, custom');
    }
    const template = rawTemplate as ShoppingListTemplate;
    const color = asOptionalTrimmedString(input.color) ?? '#E85D66';
    const trackToPantry = typeof input.track_to_pantry === 'boolean'
        ? input.track_to_pantry
        : template === 'lebensmittel';

    const { data, error } = await supabaseAdmin
        .from('shopping_lists')
        .insert({
            owner_id: user.id,
            name,
            template,
            color,
            track_to_pantry: trackToPantry,
        })
        .select('*')
        .single();

    if (error || !data) {
        throw new AgentError(500, `Failed to create shopping list: ${error?.message ?? 'unknown error'}`);
    }

    const row = data as ShoppingListRow;
    return {
        ...row,
        my_role: 'owner',
        owner_name: user.displayName,
        members: [],
        open_count: 0,
    };
}

export async function listShoppingItems(
    user: AgentUser,
    params: { listId?: string; listName?: string; status?: string },
) {
    const list = await resolveListForUser(user, { listId: params.listId, listName: params.listName });
    const status = params.status ?? 'open';
    if (status !== 'open' && status !== 'bought' && status !== 'all') {
        throw new AgentError(400, 'status must be one of: open, bought, all');
    }

    let query = supabaseAdmin
        .from('shopping_items')
        .select('*')
        .eq('list_id', list.id)
        .order('created_at', { ascending: true });

    if (status !== 'all') {
        query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) throw new AgentError(500, `Failed to load shopping items: ${error.message}`);

    return {
        list: {
            id: list.id,
            name: list.name,
            template: list.template,
            track_to_pantry: list.track_to_pantry,
            my_role: list.my_role,
        },
        items: ((data ?? []) as ShoppingItemRow[]).map(normalizeItem),
    };
}

export interface AddShoppingItemPayload {
    list_id?: string;
    list_name?: string;
    name: string;
    quantity?: number;
    unit?: string;
    note?: string;
    category?: string;
    catalog_key?: string;
}

async function addItemToResolvedList(
    user: AgentUser,
    list: AccessibleShoppingList,
    payload: AddShoppingItemPayload,
) {
    const name = assertNonEmptyString(payload.name, 'name');
    const quantity = asOptionalPositiveNumber(payload.quantity, 'quantity') ?? 1;
    const unit = asOptionalTrimmedString(payload.unit) ?? '';
    const note = asOptionalTrimmedString(payload.note) ?? '';
    const meta = resolveShoppingItemMeta(name, {
        catalogKey: asOptionalTrimmedString(payload.catalog_key),
        category: asOptionalTrimmedString(payload.category),
        template: list.template,
    });

    // Re-open an existing bought row with the same catalog_key instead of duplicating history.
    const { data: existingBought } = await supabaseAdmin
        .from('shopping_items')
        .select('*')
        .eq('list_id', list.id)
        .eq('catalog_key', meta.catalog_key)
        .eq('status', 'bought')
        .order('bought_at', { ascending: false })
        .limit(1)
        .maybeSingle();

    if (existingBought) {
        const existing = existingBought as ShoppingItemRow;
        const { data, error } = await supabaseAdmin
            .from('shopping_items')
            .update({
                status: 'open',
                name,
                quantity,
                unit: unit || existing.unit || '',
                note: note || existing.note || '',
                category: meta.category,
                added_by: user.id,
                bought_at: null,
            })
            .eq('id', existing.id)
            .select('*')
            .single();
        if (error || !data) throw new AgentError(500, `Failed to reopen shopping item: ${error?.message ?? 'unknown error'}`);
        return {
            item: normalizeItem(data as ShoppingItemRow),
            reopened: true,
            matched_catalog: meta.matchedCatalogName,
        };
    }

    const { data, error } = await supabaseAdmin
        .from('shopping_items')
        .insert({
            list_id: list.id,
            catalog_key: meta.catalog_key,
            name,
            quantity,
            unit,
            note,
            category: meta.category,
            status: 'open',
            added_by: user.id,
        })
        .select('*')
        .single();

    if (error || !data) throw new AgentError(500, `Failed to add shopping item: ${error?.message ?? 'unknown error'}`);
    return {
        item: normalizeItem(data as ShoppingItemRow),
        reopened: false,
        matched_catalog: meta.matchedCatalogName,
    };
}

export async function addShoppingItem(user: AgentUser, payload: AddShoppingItemPayload) {
    const list = await resolveListForUser(user, { listId: payload.list_id, listName: payload.list_name });
    assertCanEditList(list.my_role);
    const result = await addItemToResolvedList(user, list, payload);
    return {
        list: { id: list.id, name: list.name, template: list.template },
        ...result,
    };
}

export async function addShoppingItemsBatch(
    user: AgentUser,
    params: { list_id?: string; list_name?: string; items: AddShoppingItemPayload[] },
) {
    if (!Array.isArray(params.items) || params.items.length === 0) {
        throw new AgentError(400, 'items must be a non-empty array');
    }
    if (params.items.length > 50) {
        throw new AgentError(400, 'Cannot add more than 50 items at once');
    }
    const list = await resolveListForUser(user, { listId: params.list_id, listName: params.list_name });
    assertCanEditList(list.my_role);

    const results = [];
    for (const entry of params.items) {
        results.push(await addItemToResolvedList(user, list, entry));
    }

    return {
        list: { id: list.id, name: list.name, template: list.template },
        count: results.length,
        results,
    };
}

async function getItemWithListAccess(user: AgentUser, itemId: string) {
    const validId = assertUuid(itemId, 'item_id');
    const { data, error } = await supabaseAdmin
        .from('shopping_items')
        .select('*')
        .eq('id', validId)
        .maybeSingle();

    if (error) throw new AgentError(500, `Failed to load shopping item: ${error.message}`);
    if (!data) throw new AgentError(404, 'Shopping item not found');

    const item = data as ShoppingItemRow;
    const list = await getAccessibleList(user, item.list_id);
    return { item, list };
}

export async function updateShoppingItem(
    user: AgentUser,
    itemId: string,
    updates: { name?: unknown; quantity?: unknown; unit?: unknown; note?: unknown; category?: unknown },
) {
    const { item, list } = await getItemWithListAccess(user, itemId);
    assertCanEditList(list.my_role);

    const patch: Record<string, string | number> = {};
    if (updates.name !== undefined) patch.name = assertNonEmptyString(updates.name, 'name');
    if (updates.quantity !== undefined) {
        const qty = asOptionalPositiveNumber(updates.quantity, 'quantity');
        if (qty === undefined) throw new AgentError(400, 'quantity must be a positive number');
        patch.quantity = qty;
    }
    if (updates.unit !== undefined) patch.unit = typeof updates.unit === 'string' ? updates.unit.trim() : '';
    if (updates.note !== undefined) patch.note = typeof updates.note === 'string' ? updates.note.trim() : '';
    if (updates.category !== undefined) patch.category = assertNonEmptyString(updates.category, 'category');

    if (Object.keys(patch).length === 0) {
        return normalizeItem(item);
    }

    const { data, error } = await supabaseAdmin
        .from('shopping_items')
        .update(patch)
        .eq('id', item.id)
        .select('*')
        .single();
    if (error || !data) throw new AgentError(500, `Failed to update shopping item: ${error?.message ?? 'unknown error'}`);
    return normalizeItem(data as ShoppingItemRow);
}

async function upsertPantryRowForOwner(
    ownerId: string,
    input: {
        catalog_key: string;
        name: string;
        quantity: number;
        unit: string;
        category: string;
        source_list_id?: string | null;
    },
): Promise<PantryItemRow> {
    const { data: existing, error: fetchError } = await supabaseAdmin
        .from('pantry_items')
        .select('*')
        .eq('owner_id', ownerId)
        .eq('catalog_key', input.catalog_key)
        .maybeSingle();
    if (fetchError) throw new AgentError(500, `Failed to check pantry item: ${fetchError.message}`);

    if (existing) {
        const row = existing as PantryItemRow;
        const { data, error } = await supabaseAdmin
            .from('pantry_items')
            .update({
                quantity: Number(row.quantity) + input.quantity,
                name: input.name,
                unit: input.unit || row.unit || '',
                category: input.category || row.category || 'sonstiges',
                source_list_id: input.source_list_id ?? row.source_list_id ?? null,
            })
            .eq('id', row.id)
            .select('*')
            .single();
        if (error || !data) throw new AgentError(500, `Failed to increment pantry item: ${error?.message ?? 'unknown error'}`);
        return data as PantryItemRow;
    }

    const { data, error } = await supabaseAdmin
        .from('pantry_items')
        .insert({
            owner_id: ownerId,
            catalog_key: input.catalog_key,
            name: input.name,
            quantity: input.quantity,
            unit: input.unit,
            category: input.category,
            source_list_id: input.source_list_id ?? null,
        })
        .select('*')
        .single();
    if (error || !data) throw new AgentError(500, `Failed to insert pantry item: ${error?.message ?? 'unknown error'}`);
    return data as PantryItemRow;
}

export async function buyShoppingItem(user: AgentUser, itemId: string) {
    const { item, list } = await getItemWithListAccess(user, itemId);
    assertCanEditList(list.my_role);

    const { data, error } = await supabaseAdmin
        .from('shopping_items')
        .update({ status: 'bought', bought_at: new Date().toISOString() })
        .eq('id', item.id)
        .select('*')
        .single();
    if (error || !data) throw new AgentError(500, `Failed to mark shopping item as bought: ${error?.message ?? 'unknown error'}`);

    let pantryItem = null;
    if (list.track_to_pantry && item.status !== 'bought') {
        const upserted = await upsertPantryRowForOwner(list.owner_id, {
            catalog_key: item.catalog_key,
            name: item.name,
            quantity: Number(item.quantity),
            unit: item.unit,
            category: item.category,
            source_list_id: list.id,
        });
        pantryItem = normalizePantryItem(upserted, list.owner_name);
    }

    return {
        item: normalizeItem(data as ShoppingItemRow),
        moved_to_pantry: Boolean(pantryItem),
        pantry_item: pantryItem,
    };
}

export async function reopenShoppingItem(user: AgentUser, itemId: string) {
    const { item, list } = await getItemWithListAccess(user, itemId);
    assertCanEditList(list.my_role);

    const { data, error } = await supabaseAdmin
        .from('shopping_items')
        .update({ status: 'open', bought_at: null })
        .eq('id', item.id)
        .select('*')
        .single();
    if (error || !data) throw new AgentError(500, `Failed to reopen shopping item: ${error?.message ?? 'unknown error'}`);
    return normalizeItem(data as ShoppingItemRow);
}

export async function deleteShoppingItem(user: AgentUser, itemId: string) {
    const { item, list } = await getItemWithListAccess(user, itemId);
    assertCanEditList(list.my_role);

    const { error } = await supabaseAdmin.from('shopping_items').delete().eq('id', item.id);
    if (error) throw new AgentError(500, `Failed to delete shopping item: ${error.message}`);
    return { deleted: true, id: item.id, list_id: list.id };
}

async function getVisiblePantryOwnerIds(user: AgentUser): Promise<string[]> {
    const lists = await listShoppingLists(user);
    const ownerIds = new Set<string>([user.id]);
    for (const list of lists) {
        if (list.track_to_pantry) {
            ownerIds.add(list.owner_id);
        }
    }
    return [...ownerIds];
}

export async function listPantryItems(user: AgentUser) {
    const ownerIds = await getVisiblePantryOwnerIds(user);
    const { data, error } = await supabaseAdmin
        .from('pantry_items')
        .select('*')
        .in('owner_id', ownerIds)
        .order('updated_at', { ascending: false });
    if (error) throw new AgentError(500, `Failed to load pantry items: ${error.message}`);

    const rows = (data ?? []) as PantryItemRow[];
    const profileMap = await fetchProfileMap(rows.map((r) => r.owner_id));
    return rows.map((row) => normalizePantryItem(row, profileMap.get(row.owner_id)?.display_name));
}

export async function upsertPantryItem(
    user: AgentUser,
    input: {
        name?: unknown;
        quantity?: unknown;
        unit?: unknown;
        category?: unknown;
        catalog_key?: unknown;
    },
) {
    const name = assertNonEmptyString(input.name, 'name');
    const quantity = asOptionalPositiveNumber(input.quantity, 'quantity') ?? 1;
    const unit = asOptionalTrimmedString(input.unit) ?? '';
    const meta = resolveShoppingItemMeta(name, {
        catalogKey: asOptionalTrimmedString(input.catalog_key),
        category: asOptionalTrimmedString(input.category),
        template: 'lebensmittel',
    });

    const row = await upsertPantryRowForOwner(user.id, {
        catalog_key: meta.catalog_key,
        name,
        quantity,
        unit,
        category: meta.category,
        source_list_id: null,
    });

    return normalizePantryItem(row, user.displayName);
}

export async function consumePantryItem(
    user: AgentUser,
    itemId: string,
    amount?: unknown,
) {
    const validId = assertUuid(itemId, 'item_id');
    const { data, error } = await supabaseAdmin
        .from('pantry_items')
        .select('*')
        .eq('id', validId)
        .maybeSingle();
    if (error) throw new AgentError(500, `Failed to load pantry item: ${error.message}`);
    if (!data) throw new AgentError(404, 'Pantry item not found');

    const item = data as PantryItemRow;
    const visibleOwners = await getVisiblePantryOwnerIds(user);
    if (!visibleOwners.includes(item.owner_id)) {
        throw new AgentError(403, 'Not authorized to access this pantry item');
    }

    const currentQty = Number(item.quantity);
    const step = asOptionalPositiveNumber(amount, 'amount') ?? currentQty;
    const remaining = currentQty - step;

    if (remaining > 0) {
        const { data: updated, error: updateError } = await supabaseAdmin
            .from('pantry_items')
            .update({ quantity: remaining })
            .eq('id', item.id)
            .select('*')
            .single();
        if (updateError || !updated) {
            throw new AgentError(500, `Failed to update pantry item: ${updateError?.message ?? 'unknown error'}`);
        }
        return { deleted: false, item: normalizePantryItem(updated as PantryItemRow) };
    }

    const { error: deleteError } = await supabaseAdmin.from('pantry_items').delete().eq('id', item.id);
    if (deleteError) throw new AgentError(500, `Failed to remove pantry item: ${deleteError.message}`);
    return { deleted: true, id: item.id };
}

export async function movePantryItemToList(
    user: AgentUser,
    itemId: string,
    params: { list_id?: string; list_name?: string; quantity?: unknown },
) {
    const validId = assertUuid(itemId, 'item_id');
    const { data, error } = await supabaseAdmin
        .from('pantry_items')
        .select('*')
        .eq('id', validId)
        .maybeSingle();
    if (error) throw new AgentError(500, `Failed to load pantry item: ${error.message}`);
    if (!data) throw new AgentError(404, 'Pantry item not found');

    const pantryItem = data as PantryItemRow;
    const visibleOwners = await getVisiblePantryOwnerIds(user);
    if (!visibleOwners.includes(pantryItem.owner_id)) {
        throw new AgentError(403, 'Not authorized to access this pantry item');
    }

    const qty = asOptionalPositiveNumber(params.quantity, 'quantity') ?? 1;
    return addShoppingItem(user, {
        list_id: params.list_id,
        list_name: params.list_name,
        name: pantryItem.name,
        catalog_key: pantryItem.catalog_key,
        category: pantryItem.category,
        unit: pantryItem.unit,
        quantity: qty,
    });
}
