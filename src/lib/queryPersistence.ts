import type { QueryClient, QueryKey } from '@tanstack/react-query';

const STORAGE_KEY = 'freecal_query_cache_v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEBOUNCE_MS = 500;

const PERSISTED_ROOT_KEYS = new Set<string>([
    'events',
    'shopping-lists',
    'shopping-items',
    'pantry',
    'relationships',
    'travel-locations',
]);

interface PersistedQueryEntry {
    queryKey: QueryKey;
    data: unknown;
    updatedAt: number;
}

interface PersistedQuerySnapshot {
    version: 1;
    savedAt: number;
    entries: PersistedQueryEntry[];
}

function shouldPersistKey(queryKey: QueryKey): boolean {
    const root = queryKey[0];
    return typeof root === 'string' && PERSISTED_ROOT_KEYS.has(root);
}

function getStorage(): Storage | null {
    try {
        if (typeof window === 'undefined' || !window.localStorage) return null;
        return window.localStorage;
    } catch {
        return null;
    }
}

/** Restore unexpired whitelisted queries from localStorage into the QueryClient. */
export function hydrateQueryCache(queryClient: QueryClient, now: number = Date.now()): number {
    const storage = getStorage();
    if (!storage) return 0;

    try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return 0;

        const parsed = JSON.parse(raw) as Partial<PersistedQuerySnapshot>;
        if (parsed.version !== 1 || !Array.isArray(parsed.entries)) {
            storage.removeItem(STORAGE_KEY);
            return 0;
        }

        let restored = 0;
        for (const entry of parsed.entries) {
            if (
                !entry ||
                !Array.isArray(entry.queryKey) ||
                !shouldPersistKey(entry.queryKey) ||
                typeof entry.updatedAt !== 'number' ||
                now - entry.updatedAt > MAX_AGE_MS
            ) {
                continue;
            }
            queryClient.setQueryData(entry.queryKey, entry.data, { updatedAt: entry.updatedAt });
            restored += 1;
        }
        return restored;
    } catch {
        try {
            storage.removeItem(STORAGE_KEY);
        } catch {
            // ignore
        }
        return 0;
    }
}

function persistSnapshot(queryClient: QueryClient, now: number = Date.now()): void {
    const storage = getStorage();
    if (!storage) return;

    const entries: PersistedQueryEntry[] = [];
    for (const query of queryClient.getQueryCache().getAll()) {
        if (query.state.status !== 'success') continue;
        if (!shouldPersistKey(query.queryKey)) continue;
        if (now - query.state.dataUpdatedAt > MAX_AGE_MS) continue;
        entries.push({
            queryKey: query.queryKey,
            data: query.state.data,
            updatedAt: query.state.dataUpdatedAt,
        });
    }

    const snapshot: PersistedQuerySnapshot = {
        version: 1,
        savedAt: now,
        entries,
    };

    try {
        storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
        // Ignore QuotaExceededError / private-mode storage errors.
    }
}

/**
 * Subscribe to the QueryCache and persist whitelisted successful queries
 * to localStorage (debounced 500ms). Returns an unsubscribe function.
 */
export function attachQueryPersistence(queryClient: QueryClient): () => void {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const scheduleSave = () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
            timer = null;
            persistSnapshot(queryClient);
        }, DEBOUNCE_MS);
    };

    const unsubscribe = queryClient.getQueryCache().subscribe(event => {
        if (event.type === 'updated' || event.type === 'added' || event.type === 'removed') {
            scheduleSave();
        }
    });

    return () => {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
        unsubscribe();
    };
}

/** Remove the persisted query cache (called on logout for shared-device privacy). */
export function clearPersistedQueryCache(): void {
    const storage = getStorage();
    if (!storage) return;
    try {
        storage.removeItem(STORAGE_KEY);
    } catch {
        // ignore
    }
}

export { STORAGE_KEY as QUERY_CACHE_STORAGE_KEY, MAX_AGE_MS as QUERY_CACHE_MAX_AGE_MS };
