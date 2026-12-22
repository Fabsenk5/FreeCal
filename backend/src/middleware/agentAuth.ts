import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { supabaseAdmin } from '../db/supabaseAdmin';

export interface AgentUser {
    id: string;
    email: string;
    displayName: string;
    calendarColor: string;
    isAdmin: boolean;
}

export interface AgentRequest extends Request {
    agentUser?: AgentUser;
}

interface ProfileRow {
    id: string;
    email: string;
    display_name: string | null;
    calendar_color: string | null;
    is_approved: boolean | null;
    is_admin: boolean | null;
}

interface CachedProfile {
    user: AgentUser;
    expiresAt: number;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROFILE_CACHE_TTL_MS = 60 * 1000;
const profileCache = new Map<string, CachedProfile>();

function sha256(value: string): Buffer {
    return crypto.createHash('sha256').update(value, 'utf8').digest();
}

/**
 * Parse configured agent API keys from environment variables.
 * Supports:
 *  - AGENT_API_KEYS: JSON object mapping apiKey -> userId or email
 *  - AGENT_API_KEY + (AGENT_USER_ID or AGENT_USER_EMAIL)
 */
export function parseConfiguredApiKeys(env: NodeJS.ProcessEnv): Map<string, string> {
    const keys = new Map<string, string>();

    const rawJson = env.AGENT_API_KEYS?.trim();
    if (rawJson) {
        try {
            const parsed: unknown = JSON.parse(rawJson);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
                    const key = k.trim();
                    const target = typeof v === 'string' ? v.trim() : '';
                    if (key && target) {
                        keys.set(key, target);
                    }
                }
            } else {
                console.warn('[AgentAuth] AGENT_API_KEYS must be a JSON object mapping apiKey -> userId/email');
            }
        } catch (err) {
            console.warn('[AgentAuth] Failed to parse AGENT_API_KEYS JSON:', err instanceof Error ? err.message : err);
        }
    }

    const singleKey = env.AGENT_API_KEY?.trim();
    const singleTarget = (env.AGENT_USER_ID || env.AGENT_USER_EMAIL || '').trim();
    if (singleKey && singleTarget) {
        keys.set(singleKey, singleTarget);
    }

    return keys;
}

/**
 * Match a presented API key against configured keys using SHA-256 digests
 * and constant-time comparison to avoid timing and length leaks.
 */
export function matchApiKeyConstantTime(
    presented: string,
    configuredKeys: Map<string, string>,
): string | null {
    const trimmed = presented.trim();
    if (!trimmed || configuredKeys.size === 0) return null;

    const presentedDigest = sha256(trimmed);
    let matchedTarget: string | null = null;

    for (const [key, target] of configuredKeys.entries()) {
        const keyDigest = sha256(key);
        if (crypto.timingSafeEqual(presentedDigest, keyDigest)) {
            matchedTarget = target;
        }
    }

    return matchedTarget;
}

// Parse once at startup; tests call parseConfiguredApiKeys directly.
const configuredApiKeys = parseConfiguredApiKeys(process.env);
if (configuredApiKeys.size === 0) {
    console.info('[AgentAuth] No AGENT_API_KEY(S) configured. /mcp and /api/agent accept Supabase JWTs only.');
} else {
    console.info(`[AgentAuth] Loaded ${configuredApiKeys.size} agent API key(s).`);
}

function getPresentedCredential(req: Request): string | null {
    const apiKeyHeader = req.headers['x-api-key'];
    if (typeof apiKeyHeader === 'string' && apiKeyHeader.trim()) {
        return apiKeyHeader.trim();
    }

    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string') {
        const match = authHeader.match(/^Bearer\s+(.+)$/i);
        if (match && match[1].trim()) {
            return match[1].trim();
        }
    }

    // Secret-path fallback for MCP clients without custom header support (/mcp/key/:apiKey)
    const paramKey = req.params?.apiKey;
    if (typeof paramKey === 'string' && paramKey.trim()) {
        return paramKey.trim();
    }

    return null;
}

function toAgentUser(row: ProfileRow): AgentUser {
    return {
        id: row.id,
        email: row.email,
        displayName: row.display_name || row.email,
        calendarColor: row.calendar_color || 'hsl(217, 91%, 60%)',
        isAdmin: row.is_admin === true,
    };
}

async function resolveProfileByIdentifier(identifier: string): Promise<{ user: AgentUser; approved: boolean } | null> {
    const cacheKey = `id:${identifier.toLowerCase()}`;
    const cached = profileCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return { user: cached.user, approved: true };
    }

    const query = supabaseAdmin
        .from('profiles')
        .select('id, email, display_name, calendar_color, is_approved, is_admin');

    const { data, error } = UUID_REGEX.test(identifier)
        ? await query.eq('id', identifier).maybeSingle()
        : await query.ilike('email', identifier).maybeSingle();

    if (error || !data) return null;

    const row = data as ProfileRow;
    const approved = row.is_approved === true || row.is_admin === true;
    const user = toAgentUser(row);

    if (approved) {
        profileCache.set(cacheKey, {
            user,
            expiresAt: Date.now() + PROFILE_CACHE_TTL_MS,
        });
    }

    return { user, approved };
}

function sendUnauthorized(res: Response, message = 'Unauthorized'): void {
    res.setHeader('WWW-Authenticate', 'Bearer realm="freecal-mcp"');
    res.status(401).json({ error: message });
}

/**
 * Authenticate requests to /api/agent/* and /mcp via either:
 *  1. Personal API key (X-API-Key or Authorization: Bearer <api-key>)
 *  2. Supabase user access token (Authorization: Bearer <jwt>)
 */
export const authenticateAgent = async (
    req: AgentRequest,
    res: Response,
    next: NextFunction,
): Promise<void> => {
    const credential = getPresentedCredential(req);
    if (!credential) {
        sendUnauthorized(res, 'Missing API key or Bearer token');
        return;
    }

    try {
        // Path A: configured static API key
        const apiKeyTarget = matchApiKeyConstantTime(credential, configuredApiKeys);
        if (apiKeyTarget) {
            const resolved = await resolveProfileByIdentifier(apiKeyTarget);
            if (!resolved) {
                console.error(`[AgentAuth] API key target profile not found: ${apiKeyTarget}`);
                res.status(403).json({ error: 'Configured agent user profile not found' });
                return;
            }
            if (!resolved.approved) {
                res.status(403).json({ error: 'User account is not approved' });
                return;
            }
            req.agentUser = resolved.user;
            next();
            return;
        }

        // Path B: Supabase JWT fallback
        const { data: { user }, error } = await supabaseAdmin.auth.getUser(credential);
        if (error || !user) {
            sendUnauthorized(res, 'Invalid API key or token');
            return;
        }

        const resolved = await resolveProfileByIdentifier(user.id);
        if (!resolved) {
            res.status(403).json({ error: 'User profile not found' });
            return;
        }
        if (!resolved.approved) {
            res.status(403).json({ error: 'User account is not approved' });
            return;
        }

        req.agentUser = resolved.user;
        next();
    } catch (err) {
        console.error('[AgentAuth] Error verifying agent credentials:', err);
        res.status(500).json({ error: 'Authentication error' });
    }
};
