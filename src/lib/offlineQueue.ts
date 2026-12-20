import {
    addShoppingItem,
    buyShoppingItem,
    consumePantryItem,
    deleteShoppingItem,
    reopenShoppingItem,
    updatePantryItem,
    updateShoppingItem,
    type AddShoppingItemInput,
    type PantryItem,
    type ShoppingItem,
    type ShoppingListSummary,
} from '@/lib/api';

const STORAGE_KEY = 'freecal_offline_queue_v1';

export type OfflineMutation =
    | {
          id: string;
          createdAt: number;
          type: 'shopping_buy';
          payload: {
              item: ShoppingItem;
              list: Pick<ShoppingListSummary, 'id' | 'name' | 'owner_id' | 'track_to_pantry' | 'members'>;
              actorId?: string;
          };
      }
    | {
          id: string;
          createdAt: number;
          type: 'shopping_reopen';
          payload: { itemId: string };
      }
    | {
          id: string;
          createdAt: number;
          type: 'shopping_add';
          payload: { listId: string; userId: string; input: AddShoppingItemInput };
      }
    | {
          id: string;
          createdAt: number;
          type: 'shopping_update';
          payload: {
              itemId: string;
              updates: { name?: string; quantity?: number; unit?: string; note?: string; category?: string };
          };
      }
    | {
          id: string;
          createdAt: number;
          type: 'shopping_delete';
          payload: { itemId: string };
      }
    | {
          id: string;
          createdAt: number;
          type: 'pantry_consume';
          payload: { item: PantryItem; amount?: number };
      }
    | {
          id: string;
          createdAt: number;
          type: 'pantry_increment';
          payload: { itemId: string; nextQuantity: number };
      };

export type OfflineMutationInput =
    | { type: 'shopping_buy'; payload: Extract<OfflineMutation, { type: 'shopping_buy' }>['payload'] }
    | { type: 'shopping_reopen'; payload: Extract<OfflineMutation, { type: 'shopping_reopen' }>['payload'] }
    | { type: 'shopping_add'; payload: Extract<OfflineMutation, { type: 'shopping_add' }>['payload'] }
    | { type: 'shopping_update'; payload: Extract<OfflineMutation, { type: 'shopping_update' }>['payload'] }
    | { type: 'shopping_delete'; payload: Extract<OfflineMutation, { type: 'shopping_delete' }>['payload'] }
    | { type: 'pantry_consume'; payload: Extract<OfflineMutation, { type: 'pantry_consume' }>['payload'] }
    | { type: 'pantry_increment'; payload: Extract<OfflineMutation, { type: 'pantry_increment' }>['payload'] };

type QueueListener = (queue: OfflineMutation[]) => void;

const listeners = new Set<QueueListener>();
let flushingPromise: Promise<{ synced: number; remaining: number }> | null = null;

function getStorage(): Storage | null {
    try {
        if (typeof window === 'undefined' || !window.localStorage) return null;
        return window.localStorage;
    } catch {
        return null;
    }
}

function makeId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `oq-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function writeQueue(queue: OfflineMutation[]): void {
    const storage = getStorage();
    if (storage) {
        try {
            if (queue.length === 0) storage.removeItem(STORAGE_KEY);
            else storage.setItem(STORAGE_KEY, JSON.stringify(queue));
        } catch {
            // ignore storage errors
        }
    }
    for (const listener of listeners) {
        listener(queue);
    }
}

export function getOfflineQueue(): OfflineMutation[] {
    const storage = getStorage();
    if (!storage) return [];
    try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw) as unknown;
        return Array.isArray(parsed) ? (parsed as OfflineMutation[]) : [];
    } catch {
        return [];
    }
}

export function enqueueOfflineMutation(input: OfflineMutationInput): OfflineMutation {
    const entry: OfflineMutation = {
        ...input,
        id: makeId(),
        createdAt: Date.now(),
    } as OfflineMutation;
    const next = [...getOfflineQueue(), entry];
    writeQueue(next);
    return entry;
}

export function clearOfflineQueue(): void {
    writeQueue([]);
}

export function subscribeOfflineQueue(listener: QueueListener): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** Detect offline / transient network errors where queueing is safe. */
export function isNetworkOrOfflineError(err: unknown): boolean {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
    if (err instanceof TypeError) {
        const msg = err.message.toLowerCase();
        return msg.includes('fetch') || msg.includes('network') || msg.includes('load failed');
    }
    if (err instanceof Error) {
        const msg = err.message.toLowerCase();
        return (
            msg.includes('failed to fetch') ||
            msg.includes('networkerror') ||
            msg.includes('network request failed') ||
            msg.includes('load failed') ||
            msg.includes('err_internet_disconnected') ||
            msg.includes('err_network_changed') ||
            msg.includes('timeout')
        );
    }
    return false;
}

async function executeMutation(entry: OfflineMutation): Promise<void> {
    switch (entry.type) {
        case 'shopping_buy':
            await buyShoppingItem(entry.payload.item, entry.payload.list, entry.payload.actorId);
            return;
        case 'shopping_reopen':
            await reopenShoppingItem(entry.payload.itemId);
            return;
        case 'shopping_add':
            await addShoppingItem(entry.payload.listId, entry.payload.userId, entry.payload.input);
            return;
        case 'shopping_update':
            await updateShoppingItem(entry.payload.itemId, entry.payload.updates);
            return;
        case 'shopping_delete':
            await deleteShoppingItem(entry.payload.itemId);
            return;
        case 'pantry_consume':
            await consumePantryItem(entry.payload.item, entry.payload.amount);
            return;
        case 'pantry_increment':
            await updatePantryItem(entry.payload.itemId, { quantity: entry.payload.nextQuantity });
            return;
    }
}

/**
 * Replay queued mutations sequentially. Stops on network errors and keeps
 * remaining entries. Drops permanent errors after logging so the queue
 * never deadlocks on a deleted/invalid row.
 */
export async function flushOfflineQueue(): Promise<{ synced: number; remaining: number }> {
    if (flushingPromise) return flushingPromise;

    flushingPromise = (async () => {
        const initial = getOfflineQueue();
        if (initial.length === 0) return { synced: 0, remaining: 0 };

        let synced = 0;
        let idx = 0;

        while (idx < initial.length) {
            const entry = initial[idx];
            try {
                await executeMutation(entry);
                synced += 1;
                idx += 1;
            } catch (err) {
                if (isNetworkOrOfflineError(err)) {
                    // Preserve this item and all following items for the next online flush.
                    break;
                }
                // Permanent failure (e.g. validation / deleted row): drop and continue.
                console.warn('[offlineQueue] Dropping permanently failed mutation:', entry.type, err);
                idx += 1;
            }
        }

        const remainingItems = initial.slice(idx);
        writeQueue(remainingItems);
        return { synced, remaining: remainingItems.length };
    })().finally(() => {
        flushingPromise = null;
    });

    return flushingPromise;
}

export { STORAGE_KEY as OFFLINE_QUEUE_STORAGE_KEY };
