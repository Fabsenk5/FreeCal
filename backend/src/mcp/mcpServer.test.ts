import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import type { AgentUser } from '../middleware/agentAuth';

let handleMcpRpcMessage: typeof import('./mcpServer').handleMcpRpcMessage;
let MCP_TOOLS: typeof import('./mcpServer').MCP_TOOLS;
let MCP_RESOURCES: typeof import('./mcpServer').MCP_RESOURCES;
let MCP_PROTOCOL_VERSION: typeof import('./mcpServer').MCP_PROTOCOL_VERSION;

const mockUser: AgentUser = {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'test@example.com',
    displayName: 'Test User',
    calendarColor: 'hsl(217, 91%, 60%)',
    isAdmin: false,
};

before(async () => {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_ANON_KEY) {
        process.env.SUPABASE_ANON_KEY = 'test-anon-key';
    }
    const mod = await import('./mcpServer');
    handleMcpRpcMessage = mod.handleMcpRpcMessage;
    MCP_TOOLS = mod.MCP_TOOLS;
    MCP_RESOURCES = mod.MCP_RESOURCES;
    MCP_PROTOCOL_VERSION = mod.MCP_PROTOCOL_VERSION;
});

describe('mcpServer JSON-RPC handler', () => {
    it('handles initialize and ping', async () => {
        const initRes = await handleMcpRpcMessage(
            { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
            mockUser,
        );
        assert.ok(initRes && initRes.result);
        const initResult = initRes.result as { protocolVersion: string; serverInfo: { name: string } };
        assert.equal(initResult.protocolVersion, MCP_PROTOCOL_VERSION);
        assert.equal(initResult.serverInfo.name, 'freecal-mcp');

        const pingRes = await handleMcpRpcMessage(
            { jsonrpc: '2.0', id: 2, method: 'ping' },
            mockUser,
        );
        assert.deepEqual(pingRes, { jsonrpc: '2.0', id: 2, result: {} });
    });

    it('returns null for notifications', async () => {
        const res = await handleMcpRpcMessage(
            { jsonrpc: '2.0', method: 'notifications/initialized' },
            mockUser,
        );
        assert.equal(res, null);
    });

    it('lists shopping, travel, and event tools and resources', async () => {
        const toolsRes = await handleMcpRpcMessage(
            { jsonrpc: '2.0', id: 't1', method: 'tools/list' },
            mockUser,
        );
        assert.ok(toolsRes && toolsRes.result);
        const toolNames = MCP_TOOLS.map((t) => t.name);
        assert.ok(toolNames.includes('add_shopping_item'));
        assert.ok(toolNames.includes('list_shopping_lists'));
        assert.ok(toolNames.includes('create_travel_location'));
        assert.ok(toolNames.includes('list_travel_locations'));
        assert.ok(toolNames.includes('find_free_time'));
        assert.ok(toolNames.includes('create_event'));

        const resList = await handleMcpRpcMessage(
            { jsonrpc: '2.0', id: 'r1', method: 'resources/list' },
            mockUser,
        );
        assert.ok(resList && resList.result);
        assert.equal(MCP_RESOURCES.length, 5);
    });

    it('executes tools/call and formats tool errors as isError=true', async () => {
        const okRes = await handleMcpRpcMessage(
            {
                jsonrpc: '2.0',
                id: 10,
                method: 'tools/call',
                params: { name: 'add_shopping_item', arguments: { name: 'Milch' } },
            },
            mockUser,
            {
                executeTool: async (name, args) => ({ called: name, item: args.name }),
            },
        );
        assert.ok(okRes && okRes.result);
        const okResult = okRes.result as { isError: boolean; content: { text: string }[] };
        assert.equal(okResult.isError, false);
        assert.deepEqual(JSON.parse(okResult.content[0].text), {
            called: 'add_shopping_item',
            item: 'Milch',
        });

        const errRes = await handleMcpRpcMessage(
            {
                jsonrpc: '2.0',
                id: 11,
                method: 'tools/call',
                params: { name: 'add_shopping_item', arguments: {} },
            },
            mockUser,
            {
                executeTool: async () => {
                    throw new Error('name must be a non-empty string');
                },
            },
        );
        assert.ok(errRes && errRes.result);
        const errResult = errRes.result as { isError: boolean; content: { text: string }[] };
        assert.equal(errResult.isError, true);
        assert.equal(errResult.content[0].text, 'name must be a non-empty string');
    });

    it('returns standard JSON-RPC errors for invalid request and unknown method', async () => {
        const invalidRes = await handleMcpRpcMessage('bad', mockUser);
        assert.equal(invalidRes?.error?.code, -32600);

        const unknownRes = await handleMcpRpcMessage(
            { jsonrpc: '2.0', id: 99, method: 'unknown/method' },
            mockUser,
        );
        assert.equal(unknownRes?.error?.code, -32601);
    });
});
