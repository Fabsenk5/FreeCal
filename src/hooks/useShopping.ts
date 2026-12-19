/**
 * useShopping hooks — shopping lists, list items, shared pantry,
 * optimistic mutations and Supabase Realtime sync with automatic fallback.
 *
 * Query keys: ['shopping-lists', userId], ['shopping-items', listId],
 * ['pantry', ...ownerIds].
 */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    addShoppingItem,
    AddShoppingItemInput,
    buyShoppingItem,
    consumePantryItem,
    fetchShoppingItems,
    fetchShoppingLists,
    fetchShoppingContacts,
    fetchVisiblePantries,
    MoodBoardContact,
    PantryItem,
    reopenShoppingItem,
    ShoppingItem,
    ShoppingListSummary,
    updatePantryItem,
} from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export type { PantryItem, ShoppingItem, ShoppingListSummary };
export type ShoppingSyncStatus = 'connecting' | 'live' | 'fallback';

const REALTIME_CONNECT_TIMEOUT_MS = 8_000;
const FALLBACK_POLL_INTERVAL_MS = 15_000;
const INVALIDATE_DEBOUNCE_MS = 150;

export function useShoppingLists() {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const userId = user?.id;

    const query = useQuery({
        queryKey: ['shopping-lists', userId],
        queryFn: async (): Promise<ShoppingListSummary[]> => {
            if (!userId) throw new Error('Not authenticated');
            try {
                return await fetchShoppingLists(userId);
            } catch (err) {
                console.error('Error fetching shopping lists:', err);
                toast.error(`Sync Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
                throw err;
            }
        },
        enabled: !!userId,
    });

    const refreshLists = () => {
        void queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
    };

    return { lists: query.data ?? [], loading: query.isLoading, refreshLists };
}

export function useShoppingItems(listId: string | null) {
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ['shopping-items', listId],
        queryFn: async (): Promise<ShoppingItem[]> => {
            if (!listId) throw new Error('No list selected');
            return await fetchShoppingItems(listId);
        },
        enabled: !!listId,
    });

    const refreshItems = () => {
        void queryClient.invalidateQueries({ queryKey: ['shopping-items', listId] });
        void queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
        void queryClient.invalidateQueries({ queryKey: ['pantry'] });
    };

    const items = query.data ?? [];
    return {
        items,
        openItems: items.filter(item => item.status === 'open'),
        boughtItems: items.filter(item => item.status === 'bought'),
        loading: query.isLoading,
        refreshItems,
    };
}

/**
 * The visible pantries: own household + every list owner's household the
 * user is connected to via a shared list. Pass the owners derived from
 * useShoppingLists (own id + list.owner_id).
 */
export function usePantry(ownerIds: string[]) {
    const queryClient = useQueryClient();
    const key = [...new Set(ownerIds.filter(Boolean))].sort();

    const query = useQuery({
        queryKey: ['pantry', ...key],
        queryFn: async (): Promise<PantryItem[]> => {
            try {
                return await fetchVisiblePantries(key);
            } catch (err) {
                console.error('Error fetching pantry:', err);
                toast.error(`Sync Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
                throw err;
            }
        },
        enabled: key.length > 0,
    });

    const refreshPantry = () => {
        void queryClient.invalidateQueries({ queryKey: ['pantry'] });
    };

    return { pantry: query.data ?? [], loading: query.isLoading, refreshPantry };
}

export function useShoppingContacts(enabled = true) {
    const { user } = useAuth();
    const userId = user?.id;

    const query = useQuery({
        queryKey: ['shopping-contacts', userId],
        queryFn: async (): Promise<MoodBoardContact[]> => {
            if (!userId) throw new Error('Not authenticated');
            return await fetchShoppingContacts(userId);
        },
        enabled: enabled && !!userId,
    });

    return { contacts: query.data ?? [], loading: query.isLoading };
}

/**
 * Subscribes to Supabase Realtime postgres_changes on shopping_lists,
 * shopping_items and pantry_items. Falls back automatically to 15s polling
 * (only when the tab is visible) plus visibility/online refetching whenever
 * Realtime fails, closes, or times out.
 */
export function useShoppingRealtime(userId: string | undefined): { syncStatus: ShoppingSyncStatus } {
    const queryClient = useQueryClient();
    const [syncStatus, setSyncStatus] = useState<ShoppingSyncStatus>('connecting');
    const [retryToken, setRetryToken] = useState(0);
    const statusRef = useRef<ShoppingSyncStatus>('connecting');
    statusRef.current = syncStatus;

    useEffect(() => {
        if (!userId) return;

        let active = true;
        const timers = new Map<string, ReturnType<typeof setTimeout>>();

        const scheduleInvalidate = (key: string, queryKeys: readonly (readonly unknown[])[]) => {
            const existing = timers.get(key);
            if (existing) clearTimeout(existing);
            timers.set(
                key,
                setTimeout(() => {
                    timers.delete(key);
                    for (const qk of queryKeys) {
                        void queryClient.invalidateQueries({ queryKey: qk });
                    }
                }, INVALIDATE_DEBOUNCE_MS),
            );
        };

        const invalidateAll = () => {
            void queryClient.invalidateQueries({ queryKey: ['shopping-items'] });
            void queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
            void queryClient.invalidateQueries({ queryKey: ['pantry'] });
        };

        const setStatusSafe = (next: ShoppingSyncStatus) => {
            if (active) setSyncStatus(next);
        };

        setStatusSafe('connecting');

        const connectTimer = setTimeout(() => {
            if (active && statusRef.current === 'connecting') {
                setStatusSafe('fallback');
            }
        }, REALTIME_CONNECT_TIMEOUT_MS);

        const channel = supabase
            .channel(`shopping-sync-${userId}-${retryToken}`)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'shopping_items' },
                () => scheduleInvalidate('items', [['shopping-items'], ['shopping-lists']]),
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'shopping_lists' },
                () => scheduleInvalidate('lists', [['shopping-lists']]),
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'pantry_items' },
                () => scheduleInvalidate('pantry', [['pantry']]),
            )
            .subscribe((status) => {
                if (!active) return;
                if (status === 'SUBSCRIBED') {
                    clearTimeout(connectTimer);
                    setStatusSafe('live');
                } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                    clearTimeout(connectTimer);
                    setStatusSafe('fallback');
                }
            });

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                invalidateAll();
                if (statusRef.current === 'fallback') {
                    setRetryToken(t => t + 1);
                }
            }
        };

        const handleOnline = () => {
            invalidateAll();
            if (statusRef.current === 'fallback') {
                setRetryToken(t => t + 1);
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('online', handleOnline);

        return () => {
            active = false;
            clearTimeout(connectTimer);
            for (const timer of timers.values()) clearTimeout(timer);
            timers.clear();
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('online', handleOnline);
            void supabase.removeChannel(channel);
        };
    }, [userId, retryToken, queryClient]);

    // Fallback polling when Realtime is unavailable and the tab is visible.
    useEffect(() => {
        if (!userId || syncStatus !== 'fallback') return;

        const interval = setInterval(() => {
            if (document.visibilityState === 'visible') {
                void queryClient.invalidateQueries({ queryKey: ['shopping-items'] });
                void queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
                void queryClient.invalidateQueries({ queryKey: ['pantry'] });
            }
        }, FALLBACK_POLL_INTERVAL_MS);

        return () => clearInterval(interval);
    }, [userId, syncStatus, queryClient]);

    return { syncStatus };
}

/** Optimistically mark a shopping item as bought (and increment pantry if tracked). */
export function useBuyShoppingItem(list: ShoppingListSummary) {
    const { user } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (item: ShoppingItem) => buyShoppingItem(item, list, user?.id),
        onMutate: async (item) => {
            await Promise.all([
                queryClient.cancelQueries({ queryKey: ['shopping-items', list.id] }),
                queryClient.cancelQueries({ queryKey: ['shopping-lists'] }),
                queryClient.cancelQueries({ queryKey: ['pantry'] }),
            ]);

            const prevItems = queryClient.getQueryData<ShoppingItem[]>(['shopping-items', list.id]);
            const prevLists = queryClient.getQueriesData<ShoppingListSummary[]>({ queryKey: ['shopping-lists'] });
            const prevPantries = queryClient.getQueriesData<PantryItem[]>({ queryKey: ['pantry'] });
            const nowIso = new Date().toISOString();

            queryClient.setQueryData<ShoppingItem[]>(['shopping-items', list.id], (old) =>
                (old ?? []).map(row =>
                    row.id === item.id ? { ...row, status: 'bought', bought_at: nowIso } : row,
                ),
            );

            queryClient.setQueriesData<ShoppingListSummary[]>({ queryKey: ['shopping-lists'] }, (old) =>
                old?.map(l =>
                    l.id === list.id
                        ? { ...l, open_count: Math.max(0, l.open_count - 1), item_count: Math.max(0, l.item_count - 1) }
                        : l,
                ),
            );

            if (list.track_to_pantry) {
                queryClient.setQueriesData<PantryItem[]>({ queryKey: ['pantry'] }, (old) => {
                    if (!old) return old;
                    const idx = old.findIndex(
                        p => p.owner_id === list.owner_id && p.catalog_key === item.catalog_key,
                    );
                    if (idx >= 0) {
                        return old.map((p, i) =>
                            i === idx
                                ? { ...p, quantity: Number(p.quantity) + Number(item.quantity), updated_at: nowIso }
                                : p,
                        );
                    }
                    return [
                        {
                            id: `optimistic-${item.id}`,
                            owner_id: list.owner_id,
                            owner_name: list.owner_name,
                            catalog_key: item.catalog_key,
                            name: item.name,
                            quantity: Number(item.quantity),
                            unit: item.unit,
                            category: item.category,
                            updated_at: nowIso,
                        },
                        ...old,
                    ];
                });
            }

            return { prevItems, prevLists, prevPantries };
        },
        onSuccess: (_data, item) => {
            toast.success(
                list.track_to_pantry ? `${item.name} → Vorrat Zuhause` : `${item.name} abgehakt`,
            );
        },
        onError: (err, _item, ctx) => {
            if (ctx?.prevItems) queryClient.setQueryData(['shopping-items', list.id], ctx.prevItems);
            ctx?.prevLists.forEach(([qk, data]) => queryClient.setQueryData(qk, data));
            ctx?.prevPantries.forEach(([qk, data]) => queryClient.setQueryData(qk, data));
            toast.error(err instanceof Error ? err.message : 'Abhaken fehlgeschlagen');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: ['shopping-items', list.id] });
            void queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
            void queryClient.invalidateQueries({ queryKey: ['pantry'] });
        },
    });
}

/** Optimistically move a bought item back to open. */
export function useReopenShoppingItem(listId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (item: ShoppingItem) => reopenShoppingItem(item.id),
        onMutate: async (item) => {
            await Promise.all([
                queryClient.cancelQueries({ queryKey: ['shopping-items', listId] }),
                queryClient.cancelQueries({ queryKey: ['shopping-lists'] }),
            ]);

            const prevItems = queryClient.getQueryData<ShoppingItem[]>(['shopping-items', listId]);
            const prevLists = queryClient.getQueriesData<ShoppingListSummary[]>({ queryKey: ['shopping-lists'] });

            queryClient.setQueryData<ShoppingItem[]>(['shopping-items', listId], (old) =>
                (old ?? []).map(row =>
                    row.id === item.id ? { ...row, status: 'open', bought_at: null } : row,
                ),
            );
            queryClient.setQueriesData<ShoppingListSummary[]>({ queryKey: ['shopping-lists'] }, (old) =>
                old?.map(l =>
                    l.id === listId ? { ...l, open_count: l.open_count + 1, item_count: l.item_count + 1 } : l,
                ),
            );

            return { prevItems, prevLists };
        },
        onSuccess: (_data, item) => {
            toast.success(`${item.name} zurück auf der Liste`);
        },
        onError: (err, _item, ctx) => {
            if (ctx?.prevItems) queryClient.setQueryData(['shopping-items', listId], ctx.prevItems);
            ctx?.prevLists.forEach(([qk, data]) => queryClient.setQueryData(qk, data));
            toast.error(err instanceof Error ? err.message : 'Fehlgeschlagen');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: ['shopping-items', listId] });
            void queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
        },
    });
}

/** Optimistically add (or re-open) an item on a shopping list. */
export function useAddShoppingItem(listId: string) {
    const { user } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (input: AddShoppingItemInput) => {
            if (!user) throw new Error('Not authenticated');
            return addShoppingItem(listId, user.id, input);
        },
        onMutate: async (input) => {
            await Promise.all([
                queryClient.cancelQueries({ queryKey: ['shopping-items', listId] }),
                queryClient.cancelQueries({ queryKey: ['shopping-lists'] }),
            ]);

            const prevItems = queryClient.getQueryData<ShoppingItem[]>(['shopping-items', listId]);
            const prevLists = queryClient.getQueriesData<ShoppingListSummary[]>({ queryKey: ['shopping-lists'] });
            const nowIso = new Date().toISOString();

            const existingBought = (prevItems ?? []).find(
                row => row.catalog_key === input.catalog_key && row.status === 'bought',
            );

            if (existingBought) {
                queryClient.setQueryData<ShoppingItem[]>(['shopping-items', listId], (old) =>
                    (old ?? []).map(row =>
                        row.id === existingBought.id
                            ? {
                                  ...row,
                                  status: 'open',
                                  name: input.name.trim(),
                                  quantity: input.quantity ?? row.quantity ?? 1,
                                  unit: input.unit ?? row.unit ?? '',
                                  note: input.note ?? row.note ?? '',
                                  category: input.category ?? row.category ?? 'sonstiges',
                                  bought_at: null,
                                  updated_at: nowIso,
                              }
                            : row,
                    ),
                );
            } else {
                const optimisticItem: ShoppingItem = {
                    id: `optimistic-${Date.now()}`,
                    list_id: listId,
                    catalog_key: input.catalog_key,
                    name: input.name.trim(),
                    quantity: input.quantity ?? 1,
                    unit: input.unit ?? '',
                    note: input.note ?? '',
                    category: input.category ?? 'sonstiges',
                    status: 'open',
                    added_by: user?.id ?? '',
                    bought_at: null,
                    created_at: nowIso,
                    updated_at: nowIso,
                };
                queryClient.setQueryData<ShoppingItem[]>(['shopping-items', listId], (old) => [
                    ...(old ?? []),
                    optimisticItem,
                ]);
            }

            queryClient.setQueriesData<ShoppingListSummary[]>({ queryKey: ['shopping-lists'] }, (old) =>
                old?.map(l =>
                    l.id === listId ? { ...l, open_count: l.open_count + 1, item_count: l.item_count + 1 } : l,
                ),
            );

            return { prevItems, prevLists };
        },
        onError: (err, _input, ctx) => {
            if (ctx?.prevItems) queryClient.setQueryData(['shopping-items', listId], ctx.prevItems);
            ctx?.prevLists.forEach(([qk, data]) => queryClient.setQueryData(qk, data));
            toast.error(err instanceof Error ? err.message : 'Hinzufügen fehlgeschlagen');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: ['shopping-items', listId] });
            void queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
        },
    });
}

/** Optimistic pantry mutations: consume (1 or all) and increment (+1). */
export function usePantryMutations() {
    const queryClient = useQueryClient();

    const consumeMutation = useMutation({
        mutationFn: ({ item, amount }: { item: PantryItem; amount?: number }) =>
            consumePantryItem(item, amount),
        onMutate: async ({ item, amount }) => {
            await queryClient.cancelQueries({ queryKey: ['pantry'] });
            const prevPantries = queryClient.getQueriesData<PantryItem[]>({ queryKey: ['pantry'] });
            const step = amount ?? item.quantity;
            const remaining = Number(item.quantity) - step;

            queryClient.setQueriesData<PantryItem[]>({ queryKey: ['pantry'] }, (old) => {
                if (!old) return old;
                if (remaining > 0) {
                    return old.map(p => (p.id === item.id ? { ...p, quantity: remaining } : p));
                }
                return old.filter(p => p.id !== item.id);
            });

            return { prevPantries };
        },
        onSuccess: (_data, { item, amount }) => {
            toast.success(amount === undefined ? `${item.name} aufgebraucht` : `Verbraucht: ${item.name}`);
        },
        onError: (err, _vars, ctx) => {
            ctx?.prevPantries.forEach(([qk, data]) => queryClient.setQueryData(qk, data));
            toast.error(err instanceof Error ? err.message : 'Aktion fehlgeschlagen');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: ['pantry'] });
        },
    });

    const incrementMutation = useMutation({
        mutationFn: (item: PantryItem) =>
            updatePantryItem(item.id, { quantity: Number(item.quantity) + 1 }),
        onMutate: async (item) => {
            await queryClient.cancelQueries({ queryKey: ['pantry'] });
            const prevPantries = queryClient.getQueriesData<PantryItem[]>({ queryKey: ['pantry'] });

            queryClient.setQueriesData<PantryItem[]>({ queryKey: ['pantry'] }, (old) =>
                old?.map(p => (p.id === item.id ? { ...p, quantity: Number(p.quantity) + 1 } : p)),
            );

            return { prevPantries };
        },
        onSuccess: (_data, item) => {
            toast.success(`${item.name} +1`);
        },
        onError: (err, _item, ctx) => {
            ctx?.prevPantries.forEach(([qk, data]) => queryClient.setQueryData(qk, data));
            toast.error(err instanceof Error ? err.message : 'Aktion fehlgeschlagen');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: ['pantry'] });
        },
    });

    return { consumeMutation, incrementMutation };
}
