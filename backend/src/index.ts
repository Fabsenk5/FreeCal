import express from 'express';
import cors from 'cors';
import * as dotenv from 'dotenv';
import apiRoutes from './routes/apiRoutes';
import agentRoutes from './routes/agentRoutes';
import mcpRoutes from './routes/mcpRoutes';
import { db } from './db';
import { sql } from 'drizzle-orm';
import { warmUpPool, pingDatabase, closePool } from './db/connectionPool';
import { redactLogPath } from './utils/logRedaction';


dotenv.config();

// Keep-alive mechanism to prevent DB sleep (uses the shared pool via drizzle)
const performKeepAlive = async () => {
    try {
        console.log(`[${new Date().toISOString()}] Performing DB keep-alive check...`);
        // Simple ping to keep connection alive
        await db.execute(sql`SELECT 1`);
        console.log(`[${new Date().toISOString()}] DB keep-alive check successful`);
    } catch (error) {
        console.error(`[${new Date().toISOString()}] DB keep-alive check failed:`, error);
    }
};

// Run every 14 minutes (keeps Render awake, but allows Neon to sleep)
const KEEP_ALIVE_INTERVAL = 14 * 60 * 1000;
const keepAliveTimer = setInterval(performKeepAlive, KEEP_ALIVE_INTERVAL);

// Warm up the connection pool on startup
warmUpPool().then(() => {
    console.log('[Server] Database connection pool ready');
});

// Initial keep-alive check
performKeepAlive();


const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// Security headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
});

// CORS: restrict to the configured frontend origin (plus local dev).
// If FRONTEND_URL is not set, CORS stays open (previous behavior) but we warn loudly.
// FRONTEND_URL may contain multiple origins separated by commas (e.g. "https://freecal.vercel.app,https://freecal-preview.vercel.app").
if (!process.env.FRONTEND_URL) {
    console.warn('[Server] FRONTEND_URL is not set - CORS allows ALL origins. Set FRONTEND_URL to your production frontend origin.');
    app.use(cors({ credentials: true }));
} else {
    const allowedOrigins = [
        ...process.env.FRONTEND_URL.split(',').map(o => o.trim().replace(/\/+$/, '')),
        'http://localhost:5173',
    ];
    console.log('[Server] CORS allowed origins:', allowedOrigins);
    app.use(cors({
        origin: (origin, callback) => {
            // Allow non-browser requests (no Origin header: curl, health checks, server-to-server)
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                console.warn(`[CORS] Blocked request from origin: ${origin}`);
                callback(new Error(`Origin ${origin} not allowed by CORS`));
            }
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'Mcp-Session-Id'],
    }));
}
app.use(express.json({ limit: '100kb' }));

// Request Logger: method/path/status/duration only in production; mask sensitive
// auth and Web Push subscription/payload fields in non-production logs.
const SENSITIVE_BODY_FIELDS = [
    'password',
    'newPassword',
    'token',
    'resetToken',
    'endpoint',
    'keys',
    'p256dh',
    'auth',
    'body',
    'apiKey',
    'api_key',
    'x-api-key',
];
const IS_PROD = process.env.NODE_ENV === 'production';

function redactObject(value: unknown): unknown {
    if (!value || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(redactObject);
    const copy: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        copy[k] = SENSITIVE_BODY_FIELDS.includes(k) ? '***' : redactObject(v);
    }
    return copy;
}

app.use((req, res, next) => {
    const start = Date.now();
    if (!IS_PROD && req.body && Object.keys(req.body).length > 0) {
        console.log('Body:', JSON.stringify(redactObject(req.body)));
    }
    res.on('finish', () => {
        const durationMs = Date.now() - start;
        console.log(`[${new Date().toISOString()}] ${req.method} ${redactLogPath(req.originalUrl || req.path)} ${res.statusCode} ${durationMs}ms`);
    });
    next();
});

// Routes
app.use('/api/agent', agentRoutes);
app.use('/mcp', mcpRoutes);
app.use('/api', apiRoutes);

// Enhanced health endpoint with DB validation
app.get('/health', async (req, res) => {
    const startTime = Date.now();
    const dbAlive = await pingDatabase();
    const responseTime = Date.now() - startTime;

    res.status(dbAlive ? 200 : 503).json({
        status: 'ok',
        database: dbAlive ? 'connected' : 'error',
        uptime: process.uptime(),
        responseTime: `${responseTime}ms`,
        timestamp: new Date().toISOString()
    });
});

// JSON error middleware (must be registered AFTER the routes):
// returns a generic message to clients, details go to the server log only.
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error(`[${new Date().toISOString()}] Unhandled error on ${req.method} ${redactLogPath(req.originalUrl || req.path)}:`, err);
    if (res.headersSent) return next(err);
    const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
    res.status(status).json({ error: status === 500 ? 'Internal server error' : String(err?.message || 'Request failed') });
});

const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

// Graceful shutdown: stop accepting connections, drain, close the DB pool.
const SHUTDOWN_TIMEOUT_MS = 10 * 1000;
const shutdown = (signal: string) => {
    console.log(`[Server] ${signal} received, shutting down gracefully...`);
    clearInterval(keepAliveTimer);

    const forceExit = setTimeout(() => {
        console.error('[Server] Graceful shutdown timed out, forcing exit');
        process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    server.close(async () => {
        await closePool();
        console.log('[Server] Shutdown complete');
        process.exit(0);
    });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
    console.error('[Server] Unhandled promise rejection:', reason);
});
