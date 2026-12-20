import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMocks = vi.hoisted(() => ({
    addShoppingItem: vi.fn().mockResolvedValue(undefined),
    buyShoppingItem: vi.fn().mockResolvedValue(undefined),
    consumePantryItem: vi.fn().mockResolvedValue(undefined),
    deleteShoppingItem: vi.fn().mockResolvedValue(undefined),
    reopenShoppingItem: vi.fn().mockResolvedValue(undefined),
    updatePantryItem: vi.fn().mockResolvedValue(undefined),
    updateShoppingItem: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api/shopping', () => apiMocks);

import {
    clearOfflineQueue,
    enqueueOfflineMutation,
    flushOfflineQueue,
    getOfflineQueue,
    isNetworkOrOfflineError,
    subscribeOfflineQueue,
} from './offlineQueue';

describe('offlineQueue', () => {
    beforeEach(() => {
        localStorage.clear();
        clearOfflineQueue();
        Object.values(apiMocks).forEach(fn => fn.mockReset().mockResolvedValue(undefined));
    });

    it('enqueues, subscribes, persists, and clears mutations', () => {
        const listener = vi.fn();
        const unsub = subscribeOfflineQueue(listener);

        enqueueOfflineMutation({ type: 'shopping_delete', payload: { itemId: 'item-1' } });
        expect(getOfflineQueue()).toHaveLength(1);
        expect(listener).toHaveBeenCalledTimes(1);

        clearOfflineQueue();
        expect(getOfflineQueue()).toHaveLength(0);
        expect(listener).toHaveBeenCalledTimes(2);
        unsub();
    });

    it('flushes queued mutations in FIFO order', async () => {
        const calls: string[] = [];
        apiMocks.reopenShoppingItem.mockImplementation(async (id: string) => {
            calls.push(`reopen:${id}`);
        });
        apiMocks.deleteShoppingItem.mockImplementation(async (id: string) => {
            calls.push(`delete:${id}`);
        });

        enqueueOfflineMutation({ type: 'shopping_reopen', payload: { itemId: 'a' } });
        enqueueOfflineMutation({ type: 'shopping_delete', payload: { itemId: 'b' } });

        const result = await flushOfflineQueue();
        expect(result).toEqual({ synced: 2, remaining: 0 });
        expect(calls).toEqual(['reopen:a', 'delete:b']);
        expect(getOfflineQueue()).toHaveLength(0);
    });

    it('stops on network error and preserves remaining items', async () => {
        apiMocks.reopenShoppingItem.mockResolvedValueOnce(undefined);
        apiMocks.updateShoppingItem.mockRejectedValueOnce(new TypeError('Failed to fetch'));

        enqueueOfflineMutation({ type: 'shopping_reopen', payload: { itemId: 'ok-1' } });
        enqueueOfflineMutation({ type: 'shopping_update', payload: { itemId: 'net-1', updates: { quantity: 2 } } });
        enqueueOfflineMutation({ type: 'shopping_delete', payload: { itemId: 'after-1' } });

        const result = await flushOfflineQueue();
        expect(result).toEqual({ synced: 1, remaining: 2 });
        expect(getOfflineQueue().map(m => m.type)).toEqual(['shopping_update', 'shopping_delete']);
    });

    it('drops permanent errors so the queue does not deadlock', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        apiMocks.deleteShoppingItem
            .mockRejectedValueOnce(new Error('Row not found'))
            .mockResolvedValueOnce(undefined);

        enqueueOfflineMutation({ type: 'shopping_delete', payload: { itemId: 'gone' } });
        enqueueOfflineMutation({ type: 'shopping_delete', payload: { itemId: 'still-there' } });

        const result = await flushOfflineQueue();
        expect(result).toEqual({ synced: 1, remaining: 0 });
        expect(getOfflineQueue()).toHaveLength(0);
        warnSpy.mockRestore();
    });

    it('detects network error shapes', () => {
        expect(isNetworkOrOfflineError(new TypeError('Failed to fetch'))).toBe(true);
        expect(isNetworkOrOfflineError(new Error('NetworkError when attempting to fetch resource.'))).toBe(true);
        expect(isNetworkOrOfflineError(new Error('Validation failed'))).toBe(false);
    });
});
