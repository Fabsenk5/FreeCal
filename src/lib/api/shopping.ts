import { supabase } from '../supabase';
import { api, isMissingRpcError } from './client';
import { fetchMoodBoardContacts, type MoodBoardContact } from './moodboards';

// SHOPPING LISTS + PANTRY API ("Vorrat Zuhause")
// ============================================================
// Bring!-style shopping lists with the FreeCal twist: items bought from
// a list with track_to_pantry=true flow into the household pantry
// (pantry_items, owned by the list owner, shared with all members of
// the owner's pantry-tracked lists — see supabase/shopping.sql).
// The article catalog itself is static (src/data/shoppingCatalog.ts);
// only catalog_key references are stored.
// ============================================================

export type ShoppingListTemplate = 'lebensmittel' | 'haushalt' | 'einrichtung' | 'custom';
export type ShoppingListRole = 'editor' | 'viewer';
export type ShoppingItemStatus = 'open' | 'bought';

export interface ShoppingListMember {
    user_id: string;
    role: ShoppingListRole;
    display_name: string;
    avatar_url: string | null;
    calendar_color: string | null;
}

export interface ShoppingListSummary {
    id: string;
    owner_id: string;
    owner_name: string;
    owner_color: string | null;
    name: string;
    template: ShoppingListTemplate;
    color: string;
    track_to_pantry: boolean;
    created_at: string;
    updated_at: string;
    is_owner: boolean;
    my_role: 'owner' | ShoppingListRole;
    members: ShoppingListMember[];
    /** Open (to-buy) item count — the red badge on the list card. */
    open_count: number;
    item_count: number;
}

export interface ShoppingItem {
    id: string;
    list_id: string;
    catalog_key: string;
    name: string;
    quantity: number;
    unit: string;
    note: string;
    category: string;
    status: ShoppingItemStatus;
    added_by: string;
    bought_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface PantryItem {
    id: string;
    owner_id: string;
    owner_name?: string;
    catalog_key: string;
    name: string;
    quantity: number;
    unit: string;
    category: string;
    updated_at: string;
}

export interface CreateShoppingListInput {
    name: string;
    template?: ShoppingListTemplate;
    color?: string;
    track_to_pantry?: boolean;
}

export interface AddShoppingItemInput {
    catalog_key: string;
    name: string;
    quantity?: number;
    unit?: string;
    note?: string;
    category?: string;
}

function defaultTrackToPantry(template: ShoppingListTemplate): boolean {
    return template === 'lebensmittel';
}

async function fetchShoppingProfileMap(
    userIds: string[],
): Promise<Map<string, { display_name: string; avatar_url: string | null; calendar_color: string | null }>> {
    const uniqueIds = [...new Set(userIds)];
    const profileMap = new Map<string, { display_name: string; avatar_url: string | null; calendar_color: string | null }>();
    if (uniqueIds.length === 0) return profileMap;

    const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url, calendar_color')
        .in('id', uniqueIds);
    if (error) throw new Error(error.message);

    (data || []).forEach((profile: { id: string; display_name: string; avatar_url: string | null; calendar_color: string | null }) => {
        profileMap.set(profile.id, {
            display_name: profile.display_name,
            avatar_url: profile.avatar_url ?? null,
            calendar_color: profile.calendar_color ?? null,
        });
    });
    return profileMap;
}

/** All lists the user owns or is a member of, newest activity first. */
export async function fetchShoppingLists(userId: string): Promise<ShoppingListSummary[]> {
    const { data: listRows, error: listsError } = await supabase
        .from('shopping_lists')
        .select('*')
        .order('updated_at', { ascending: false });
    if (listsError) throw new Error(listsError.message);
    const lists = (listRows || []) as {
        id: string;
        owner_id: string;
        name: string;
        template: string;
        color: string;
        track_to_pantry: boolean;
        created_at: string;
        updated_at: string;
    }[];
    if (lists.length === 0) return [];

    const listIds = lists.map(l => l.id);
    const [membersRes, countsRes] = await Promise.all([
        supabase.from('shopping_list_members').select('list_id, user_id, role').in('list_id', listIds),
        supabase.from('shopping_items').select('list_id, status').in('list_id', listIds).eq('status', 'open'),
    ]);
    if (membersRes.error) throw new Error(membersRes.error.message);
    if (countsRes.error) throw new Error(countsRes.error.message);

    const members = (membersRes.data || []) as { list_id: string; user_id: string; role: string }[];
    const openItems = (countsRes.data || []) as { list_id: string }[];
    const openCountByList = new Map<string, number>();
    openItems.forEach(row => openCountByList.set(row.list_id, (openCountByList.get(row.list_id) || 0) + 1));

    const membersByList = new Map<string, { list_id: string; user_id: string; role: string }[]>();
    for (const member of members) {
        const list = membersByList.get(member.list_id) || [];
        list.push(member);
        membersByList.set(member.list_id, list);
    }

    const profileMap = await fetchShoppingProfileMap([
        ...members.map(m => m.user_id),
        ...lists.map(l => l.owner_id),
    ]);

    return lists.map(list => {
        const listMembers = membersByList.get(list.id) || [];
        const myMembership = listMembers.find(m => m.user_id === userId);
        return {
            id: list.id,
            owner_id: list.owner_id,
            owner_name: profileMap.get(list.owner_id)?.display_name || 'Unknown',
            owner_color: profileMap.get(list.owner_id)?.calendar_color ?? null,
            name: list.name,
            template: list.template as ShoppingListTemplate,
            color: list.color,
            track_to_pantry: list.track_to_pantry,
            created_at: list.created_at,
            updated_at: list.updated_at,
            is_owner: list.owner_id === userId,
            my_role: (list.owner_id === userId ? 'owner' : (myMembership?.role as ShoppingListRole) || 'viewer'),
            members: listMembers.map(m => {
                const profile = profileMap.get(m.user_id);
                return {
                    user_id: m.user_id,
                    role: m.role as ShoppingListRole,
                    display_name: profile?.display_name || 'Unknown',
                    avatar_url: profile?.avatar_url ?? null,
                    calendar_color: profile?.calendar_color ?? null,
                };
            }),
            open_count: openCountByList.get(list.id) || 0,
            item_count: openCountByList.get(list.id) || 0,
        };
    });
}

export async function createShoppingList(userId: string, input: CreateShoppingListInput): Promise<ShoppingListSummary> {
    const name = input.name.trim();
    if (!name) throw new Error('List name is required');
    const template = input.template || 'custom';

    const { data, error } = await supabase
        .from('shopping_lists')
        .insert({
            owner_id: userId,
            name,
            template,
            color: input.color || '#E85D66',
            track_to_pantry: input.track_to_pantry ?? defaultTrackToPantry(template),
        })
        .select()
        .single();
    if (error) throw new Error(error.message);

    const profileMap = await fetchShoppingProfileMap([userId]);
    return {
        id: data.id,
        owner_id: data.owner_id,
        owner_name: profileMap.get(userId)?.display_name || 'Unknown',
        owner_color: profileMap.get(userId)?.calendar_color ?? null,
        name: data.name,
        template: data.template as ShoppingListTemplate,
        color: data.color,
        track_to_pantry: data.track_to_pantry,
        created_at: data.created_at,
        updated_at: data.updated_at,
        is_owner: true,
        my_role: 'owner',
        members: [],
        open_count: 0,
        item_count: 0,
    };
}

export async function updateShoppingList(
    listId: string,
    updates: { name?: string; color?: string; track_to_pantry?: boolean },
): Promise<void> {
    const patch: Record<string, string | boolean> = {};
    if (updates.name !== undefined) {
        const name = updates.name.trim();
        if (!name) throw new Error('List name is required');
        patch.name = name;
    }
    if (updates.color !== undefined) patch.color = updates.color;
    if (updates.track_to_pantry !== undefined) patch.track_to_pantry = updates.track_to_pantry;
    if (Object.keys(patch).length === 0) return;

    const { error } = await supabase.from('shopping_lists').update(patch).eq('id', listId);
    if (error) throw new Error(error.message);
}

export async function deleteShoppingList(listId: string): Promise<void> {
    const { error } = await supabase.from('shopping_lists').delete().eq('id', listId);
    if (error) throw new Error(error.message);
}

export async function addShoppingListMember(
    listId: string,
    userId: string,
    role: ShoppingListRole = 'editor',
): Promise<void> {
    const { error } = await supabase
        .from('shopping_list_members')
        .upsert({ list_id: listId, user_id: userId, role }, { onConflict: 'list_id,user_id' });
    if (error) throw new Error(error.message);

    // Notify the added member (best effort, like event invites).
    const { data: list } = await supabase.from('shopping_lists').select('name').eq('id', listId).single();
    api.post('/push/notify', {
        userIds: [userId],
        title: `Shared shopping list: ${list?.name || 'Einkaufsliste'}`,
        body: 'Someone shared a shopping list with you.',
        url: '/?tab=shopping',
    }).catch(e => console.error('Push notify error:', e));
}

export async function updateShoppingListMemberRole(
    listId: string,
    userId: string,
    role: ShoppingListRole,
): Promise<void> {
    const { error } = await supabase
        .from('shopping_list_members')
        .update({ role })
        .eq('list_id', listId)
        .eq('user_id', userId);
    if (error) throw new Error(error.message);
}

export async function removeShoppingListMember(listId: string, userId: string): Promise<void> {
    const { error } = await supabase
        .from('shopping_list_members')
        .delete()
        .eq('list_id', listId)
        .eq('user_id', userId);
    if (error) throw new Error(error.message);
}

/** All items of a list (open + bought history), oldest first. */
export async function fetchShoppingItems(listId: string): Promise<ShoppingItem[]> {
    const { data, error } = await supabase
        .from('shopping_items')
        .select('*')
        .eq('list_id', listId)
        .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []) as ShoppingItem[];
}

export async function addShoppingItem(
    listId: string,
    userId: string,
    input: AddShoppingItemInput,
): Promise<ShoppingItem> {
    const name = input.name.trim();
    if (!name) throw new Error('Item name is required');

    // Re-open an already-bought row instead of duplicating history.
    const { data: existing } = await supabase
        .from('shopping_items')
        .select('*')
        .eq('list_id', listId)
        .eq('catalog_key', input.catalog_key)
        .eq('status', 'bought')
        .order('bought_at', { ascending: false })
        .limit(1)
        .maybeSingle();

    if (existing) {
        const { data, error } = await supabase
            .from('shopping_items')
            .update({
                status: 'open',
                name,
                quantity: input.quantity ?? existing.quantity ?? 1,
                unit: input.unit ?? existing.unit ?? '',
                note: input.note ?? existing.note ?? '',
                category: input.category ?? existing.category ?? 'sonstiges',
                added_by: userId,
                bought_at: null,
            })
            .eq('id', existing.id)
            .select()
            .single();
        if (error) throw new Error(error.message);
        return data as ShoppingItem;
    }

    const { data, error } = await supabase
        .from('shopping_items')
        .insert({
            list_id: listId,
            catalog_key: input.catalog_key,
            name,
            quantity: input.quantity ?? 1,
            unit: input.unit ?? '',
            note: input.note ?? '',
            category: input.category ?? 'sonstiges',
            status: 'open',
            added_by: userId,
        })
        .select()
        .single();
    if (error) throw new Error(error.message);
    return data as ShoppingItem;
}

export async function updateShoppingItem(
    itemId: string,
    updates: { name?: string; quantity?: number; unit?: string; note?: string; category?: string },
): Promise<void> {
    const patch: Record<string, string | number> = {};
    if (updates.name !== undefined) {
        const name = updates.name.trim();
        if (!name) throw new Error('Item name is required');
        patch.name = name;
    }
    if (updates.quantity !== undefined) {
        if (!(updates.quantity > 0)) throw new Error('Quantity must be positive');
        patch.quantity = updates.quantity;
    }
    if (updates.unit !== undefined) patch.unit = updates.unit;
    if (updates.note !== undefined) patch.note = updates.note;
    if (updates.category !== undefined) patch.category = updates.category;
    if (Object.keys(patch).length === 0) return;

    const { error } = await supabase.from('shopping_items').update(patch).eq('id', itemId);
    if (error) throw new Error(error.message);
}

export async function deleteShoppingItem(itemId: string): Promise<void> {
    const { error } = await supabase.from('shopping_items').delete().eq('id', itemId);
    if (error) throw new Error(error.message);
}

let hasWarnedBuyRpcFallback = false;

/**
 * Buy an item: marks the row as bought (kept for "Zuletzt verwendet")
 * and — when the list tracks the pantry — atomically upserts it into
 * the household pantry via RPC (falling back to client-side updates if
 * the RPC migration is not yet applied). Notifies other list members.
 */
export async function buyShoppingItem(
    item: ShoppingItem,
    list: Pick<ShoppingListSummary, 'id' | 'name' | 'owner_id' | 'track_to_pantry' | 'members'>,
    actorId?: string,
): Promise<void> {
    const { error: rpcError } = await supabase.rpc('buy_shopping_item_to_pantry', {
        p_item_id: item.id,
    });

    if (rpcError) {
        if (!isMissingRpcError(rpcError)) {
            throw new Error(rpcError.message);
        }

        if (!hasWarnedBuyRpcFallback) {
            hasWarnedBuyRpcFallback = true;
            console.warn('[buyShoppingItem] buy_shopping_item_to_pantry RPC unavailable, falling back to client-side updates:', rpcError.message);
        }

        const { error } = await supabase
            .from('shopping_items')
            .update({ status: 'bought', bought_at: new Date().toISOString() })
            .eq('id', item.id);
        if (error) throw new Error(error.message);

        if (list.track_to_pantry) {
            await upsertPantryItem(list.owner_id, {
                catalog_key: item.catalog_key,
                name: item.name,
                quantity: item.quantity,
                unit: item.unit,
                category: item.category,
                source_list_id: list.id,
            });
        }
    }

    const excludeId = actorId ?? item.added_by;
    const recipientIds = [...new Set([list.owner_id, ...list.members.map(m => m.user_id)])]
        .filter(id => id && id !== excludeId);
    if (recipientIds.length > 0) {
        api.post('/push/notify', {
            userIds: recipientIds,
            title: `Gekauft: ${item.name} (${list.name})`,
            body: list.track_to_pantry ? 'Liegt jetzt im Vorrat Zuhause.' : 'Von der Einkaufsliste abgehakt.',
            url: '/?tab=shopping',
        }).catch(e => console.error('Push notify error:', e));
    }
}

/** Move a bought row back to the open list (undo / "Zuletzt verwendet"). */
export async function reopenShoppingItem(itemId: string): Promise<void> {
    const { error } = await supabase
        .from('shopping_items')
        .update({ status: 'open', bought_at: null })
        .eq('id', itemId);
    if (error) throw new Error(error.message);
}

/**
 * Pantries of all households the user can see: their own plus the pantry
 * of every list owner whose list is shared with them (RLS enforces this
 * server-side; unknown owners simply return no rows).
 */
export async function fetchVisiblePantries(ownerIds: string[]): Promise<PantryItem[]> {
    const uniqueOwners = [...new Set(ownerIds.filter(Boolean))];
    if (uniqueOwners.length === 0) return [];

    const { data, error } = await supabase
        .from('pantry_items')
        .select('*')
        .in('owner_id', uniqueOwners)
        .order('updated_at', { ascending: false });
    if (error) throw new Error(error.message);
    const rows = (data || []) as PantryItem[];
    if (rows.length === 0) return rows;

    const profileMap = await fetchShoppingProfileMap(rows.map(r => r.owner_id));
    return rows.map(row => ({
        ...row,
        owner_name: profileMap.get(row.owner_id)?.display_name || 'Unknown',
    }));
}

export async function upsertPantryItem(
    ownerId: string,
    input: { catalog_key: string; name: string; quantity?: number; unit?: string; category?: string; source_list_id?: string | null },
): Promise<void> {
    const amount = input.quantity ?? 1;
    const { data: existing, error: fetchError } = await supabase
        .from('pantry_items')
        .select('id, quantity')
        .eq('owner_id', ownerId)
        .eq('catalog_key', input.catalog_key)
        .maybeSingle();
    if (fetchError) throw new Error(fetchError.message);

    if (existing) {
        const { error } = await supabase
            .from('pantry_items')
            .update({
                quantity: Number(existing.quantity) + amount,
                name: input.name,
                unit: input.unit ?? '',
                category: input.category ?? 'sonstiges',
                source_list_id: input.source_list_id ?? null,
            })
            .eq('id', existing.id);
        if (error) throw new Error(error.message);
        return;
    }

    const { error } = await supabase.from('pantry_items').insert({
        owner_id: ownerId,
        catalog_key: input.catalog_key,
        name: input.name,
        quantity: amount,
        unit: input.unit ?? '',
        category: input.category ?? 'sonstiges',
        source_list_id: input.source_list_id ?? null,
    });
    if (error) throw new Error(error.message);
}

export async function updatePantryItem(
    itemId: string,
    updates: { quantity?: number; unit?: string; name?: string },
): Promise<void> {
    const patch: Record<string, string | number> = {};
    if (updates.quantity !== undefined) {
        if (!(updates.quantity > 0)) throw new Error('Quantity must be positive');
        patch.quantity = updates.quantity;
    }
    if (updates.unit !== undefined) patch.unit = updates.unit;
    if (updates.name !== undefined) {
        const name = updates.name.trim();
        if (!name) throw new Error('Item name is required');
        patch.name = name;
    }
    if (Object.keys(patch).length === 0) return;

    const { error } = await supabase.from('pantry_items').update(patch).eq('id', itemId);
    if (error) throw new Error(error.message);
}

/**
 * Consume from the pantry ("verbraucht / rauswerfen"): decrements the
 * quantity, deletes the row when nothing is left. One tap, no confirm.
 */
export async function consumePantryItem(item: PantryItem, amount?: number): Promise<void> {
    const step = amount ?? item.quantity;
    const remaining = Number(item.quantity) - step;
    if (remaining > 0) {
        const { error } = await supabase
            .from('pantry_items')
            .update({ quantity: remaining })
            .eq('id', item.id);
        if (error) throw new Error(error.message);
        return;
    }
    const { error } = await supabase.from('pantry_items').delete().eq('id', item.id);
    if (error) throw new Error(error.message);
}

/** Put a pantry article back on a shopping list (1 tap from the pantry). */
export async function movePantryToList(
    pantryItem: PantryItem,
    listId: string,
    userId: string,
    quantity?: number,
): Promise<void> {
    await addShoppingItem(listId, userId, {
        catalog_key: pantryItem.catalog_key,
        name: pantryItem.name,
        quantity: quantity ?? 1,
        unit: pantryItem.unit,
        category: pantryItem.category,
    });
}

/** Accepted contacts of the user — the candidate list for sharing. */
export async function fetchShoppingContacts(userId: string): Promise<MoodBoardContact[]> {
    return fetchMoodBoardContacts(userId);
}

