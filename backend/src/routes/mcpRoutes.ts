import { Router, type Response } from 'express';
import { authenticateAgent, type AgentRequest } from '../middleware/agentAuth';
import { agentLimiter } from '../middleware/rateLimit';
import {
    handleMcpRpcMessage,
    MCP_PROTOCOL_VERSION,
    MCP_RESOURCES,
    MCP_SERVER_INFO,
    MCP_TOOLS,
} from '../mcp/mcpServer';

const router = Router();

router.use(agentLimiter);

function handleGetMcpInfo(_req: AgentRequest, res: Response): void {
    res.json({
        ...MCP_SERVER_INFO,
        protocolVersion: MCP_PROTOCOL_VERSION,
        transport: 'streamable-http',
        endpoint: '/mcp',
        restBase: '/api/agent',
        toolCount: MCP_TOOLS.length,
        resourceCount: MCP_RESOURCES.length,
    });
}

async function handlePostMcpRpc(req: AgentRequest, res: Response): Promise<void> {
    const user = req.agentUser;
    if (!user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    if (Array.isArray(req.body)) {
        if (req.body.length === 0) {
            res.status(400).json({
                jsonrpc: '2.0',
                id: null,
                error: { code: -32600, message: 'Invalid Request: empty batch' },
            });
            return;
        }
        const results = await Promise.all(
            req.body.map((item) => handleMcpRpcMessage(item, user)),
        );
        const nonNull = results.filter((entry) => entry !== null);
        if (nonNull.length === 0) {
            res.status(202).end();
            return;
        }
        res.json(nonNull);
        return;
    }

    const response = await handleMcpRpcMessage(req.body, user);
    if (response === null) {
        res.status(202).end();
        return;
    }
    res.json(response);
}

// Mount authenticateAgent per route so req.params.apiKey is populated on /key/:apiKey
router.get('/', authenticateAgent, handleGetMcpInfo);
router.post('/', authenticateAgent, handlePostMcpRpc);
router.get('/key/:apiKey', authenticateAgent, handleGetMcpInfo);
router.post('/key/:apiKey', authenticateAgent, handlePostMcpRpc);

export default router;
