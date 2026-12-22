/**
 * Redact secrets and strip query strings from request paths before logging.
 * Uses full `req.originalUrl` (not router-stripped `req.path`) so secret MCP
 * path keys like `/mcp/key/<apiKey>` are always masked.
 */
export function redactLogPath(rawUrl: string): string {
    const pathOnly = rawUrl.split(/[?#]/, 1)[0] || '/';
    return pathOnly
        .replace(/(\/mcp\/key\/|\/key\/)[^/]+/gi, '$1***')
        .replace(/fc_[0-9a-f]{16,}/gi, 'fc_***');
}
