import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import {
    attachQueryPersistence,
    clearPersistedQueryCache,
    hydrateQueryCache,
    QUERY_CACHE_MAX_AGE_MS,
    QUERY_CACHE_STORAGE_KEY,
} from './queryPersistence';

describe('queryPersistence', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.useRealTimers();
    });

    it('persists only whitelisted successful queries and hydrates them back', () => {
        vi.useFakeTimers();
        const now = Date.now();
        vi.setSystemTime(now);

        const client1 = new QueryClient();
        const detach = attachQueryPersistence(client1);

        client1.setQueryData(['shopping-lists', 'u1'], [{ id: 'l1', name: 'Einkauf' }]);
        client1.setQueryData(['events', 'u1', null], [{ id: 'e1', title: 'Dinner' }]);
        client1.setQueryData(['secret-admin-data'], { token: 'do-not-persist' });

        vi.advanceTimersByTime(600);
        detach();

        const raw = localStorage.getItem(QUERY_CACHE_STORAGE_KEY);
        expect(raw).not.toBeNull();
        expect(raw).not.toContain('secret-admin-data');

        const client2 = new QueryClient();
        const restored = hydrateQueryCache(client2, now + 1000);
        expect(restored).toBe(2);
        expect(client2.getQueryData(['shopping-lists', 'u1'])).toEqual([{ id: 'l1', name: 'Einkauf' }]);
        expect(client2.getQueryData(['events', 'u1', null])).toEqual([{ id: 'e1', title: 'Dinner' }]);
        expect(client2.getQueryData(['secret-admin-data'])).toBeUndefined();
    });

    it('skips expired persisted entries', () => {
        const oldTs = Date.now() - QUERY_CACHE_MAX_AGE_MS - 10_000;
        localStorage.setItem(
            QUERY_CACHE_STORAGE_KEY,
            JSON.stringify({
                version: 1,
                savedAt: oldTs,
                entries: [
                    { queryKey: ['pantry', 'u1'], data: [{ id: 'p1' }], updatedAt: oldTs },
                ],
            }),
        );

        const client = new QueryClient();
        const restored = hydrateQueryCache(client);
        expect(restored).toBe(0);
        expect(client.getQueryData(['pantry', 'u1'])).toBeUndefined();
    });

    it('clears persisted cache cleanly on logout', () => {
        localStorage.setItem(QUERY_CACHE_STORAGE_KEY, '{}');
        clearPersistedQueryCache();
        expect(localStorage.getItem(QUERY_CACHE_STORAGE_KEY)).toBeNull();
    });
});
