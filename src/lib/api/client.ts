import { supabase } from '../supabase';

// Helper to format dates for notification titles
export function formatDateForNotification(isoString: string): string {
    try {
        const date = new Date(isoString);
        if (isNaN(date.getTime())) return '';
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}.${month}.${year}`;
    } catch {
        return '';
    }
}

// HELPER: Throw on Supabase error
// ============================================================
export function throwOnError<T>(result: { data: T | null; error: { message?: string } | null }): T {
    if (result.error) {
        console.error('[Supabase Error]', result.error);
        throw new Error(result.error.message || 'Database error');
    }
    return result.data as T;
}

/**
 * Pure helper exported for unit testing: check whether a PostgREST error
 * indicates that a relationship embed or RPC function is unavailable.
 */
export function isMissingRpcError(error: { code?: string; message?: string } | null | undefined): boolean {
    if (!error) return false;
    return (
        error.code === 'PGRST202' ||
        error.code === '42883' ||
        /does not exist|could not find the function/i.test(error.message || '')
    );
}

// ============================================================
// LEGACY BACKEND COMPATIBILITY: `api` object
// For endpoints that cannot be migrated to direct Supabase 
// calls (like Push Notifications which require private keys).
// ============================================================
// R14: warn once when the backend URL is missing instead of failing
// silently on every request (module-level flag so it fires only once).
let hasWarnedAboutMissingApiUrl = false;
const getApiUrl = () => {
    const url = import.meta.env.VITE_API_URL || '';
    if (!url && !hasWarnedAboutMissingApiUrl) {
        hasWarnedAboutMissingApiUrl = true;
        console.warn(
            '[api] Push notifications and comments require VITE_API_URL to be set. ' +
            'Add VITE_API_URL=<your backend URL> to .env.local and restart the dev server; ' +
            'until then, calls to the Express backend will fail.'
        );
    }
    return url;
};

const getHeaders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return {
        'Content-Type': 'application/json',
        ...(session?.access_token ? { 'Authorization': `Bearer ${session.access_token}` } : {})
    };
};

export const api = {
    get: async (url: string) => {
        const res = await fetch(`${getApiUrl()}/api${url}`, { headers: await getHeaders() });
        if (!res.ok) throw new Error(`API error: ${res.statusText}`);
        return res.json();
    },
    post: async (url: string, data?: unknown) => {
        const res = await fetch(`${getApiUrl()}/api${url}`, { 
            method: 'POST',
            headers: await getHeaders(),
            body: data ? JSON.stringify(data) : undefined
        });
        if (!res.ok) {
            const errBody = await res.text().catch(() => '');
            console.error(`API Error on POST ${url}:`, errBody);
            throw new Error(`API error: ${res.statusText} - ${errBody}`);
        }
        return res.json();
    },
    put: async (url: string, data?: unknown) => {
        const res = await fetch(`${getApiUrl()}/api${url}`, { 
            method: 'PUT',
            headers: await getHeaders(),
            body: data ? JSON.stringify(data) : undefined
        });
        if (!res.ok) throw new Error(`API error: ${res.statusText}`);
        return res.json();
    },
    delete: async (url: string) => {
        const res = await fetch(`${getApiUrl()}/api${url}`, { 
            method: 'DELETE',
            headers: await getHeaders()
        });
        if (!res.ok) throw new Error(`API error: ${res.statusText}`);
        return res.json();
    },
};

