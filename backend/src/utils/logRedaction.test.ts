import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { redactLogPath } from './logRedaction';

describe('redactLogPath', () => {
    it('masks secret keys in both full and router-stripped MCP paths', () => {
        assert.equal(
            redactLogPath('/mcp/key/fc_0123456789abcdef0123456789abcdef'),
            '/mcp/key/***',
        );
        assert.equal(
            redactLogPath('/key/fc_0123456789abcdef0123456789abcdef'),
            '/key/***',
        );
        assert.equal(
            redactLogPath('/mcp/key/my-custom-secret-key/extra'),
            '/mcp/key/***/extra',
        );
    });

    it('masks stray fc_ tokens and strips query strings', () => {
        assert.equal(
            redactLogPath('/api/agent/events?from=2026-01-01&token=secret'),
            '/api/agent/events',
        );
        assert.equal(
            redactLogPath('/other/fc_abcdef0123456789abcdef'),
            '/other/fc_***',
        );
    });

    it('leaves normal routes untouched', () => {
        assert.equal(redactLogPath('/health'), '/health');
        assert.equal(redactLogPath('/api/agent/me'), '/api/agent/me');
        assert.equal(redactLogPath('/mcp'), '/mcp');
        assert.equal(redactLogPath(''), '/');
    });
});
