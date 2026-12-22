import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

let parseConfiguredApiKeys: typeof import('./agentAuth').parseConfiguredApiKeys;
let matchApiKeyConstantTime: typeof import('./agentAuth').matchApiKeyConstantTime;

before(async () => {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_ANON_KEY) {
        process.env.SUPABASE_ANON_KEY = 'test-anon-key';
    }
    const mod = await import('./agentAuth');
    parseConfiguredApiKeys = mod.parseConfiguredApiKeys;
    matchApiKeyConstantTime = mod.matchApiKeyConstantTime;
});

describe('agentAuth helpers', () => {
    it('parses single key and JSON multi-key configurations', () => {
        const keys = parseConfiguredApiKeys({
            AGENT_API_KEY: 'fc_single',
            AGENT_USER_EMAIL: 'alice@example.com',
            AGENT_API_KEYS: JSON.stringify({
                fc_bob: 'bob@example.com',
                fc_empty: '   ',
            }),
        });

        assert.equal(keys.size, 2);
        assert.equal(keys.get('fc_single'), 'alice@example.com');
        assert.equal(keys.get('fc_bob'), 'bob@example.com');
        assert.equal(keys.has('fc_empty'), false);
    });

    it('ignores malformed AGENT_API_KEYS JSON without throwing', () => {
        const keys = parseConfiguredApiKeys({
            AGENT_API_KEYS: '{not-valid-json',
            AGENT_API_KEY: 'fc_ok',
            AGENT_USER_ID: '11111111-1111-1111-1111-111111111111',
        });

        assert.equal(keys.size, 1);
        assert.equal(keys.get('fc_ok'), '11111111-1111-1111-1111-111111111111');
    });

    it('matches valid API keys in constant time and rejects invalid keys', () => {
        const keys = new Map([
            ['fc_secret_alpha', 'alpha@example.com'],
            ['fc_secret_beta', 'beta@example.com'],
        ]);

        assert.equal(matchApiKeyConstantTime('fc_secret_alpha', keys), 'alpha@example.com');
        assert.equal(matchApiKeyConstantTime('  fc_secret_beta  ', keys), 'beta@example.com');
        assert.equal(matchApiKeyConstantTime('fc_secret_alph', keys), null);
        assert.equal(matchApiKeyConstantTime('', keys), null);
        assert.equal(matchApiKeyConstantTime('fc_unknown', new Map()), null);
    });
});
