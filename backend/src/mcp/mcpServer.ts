import type { AgentUser } from '../middleware/agentAuth';
import { getMeAndContacts } from '../services/agent/contactsService';
import { AgentError } from '../services/agent/errors';
import {
    addEventChecklistItem,
    addEventComment,
    createEvent,
    deleteEvent,
    deleteEventChecklistItem,
    findFreeTime,
    getEventDetails,
    listEvents,
    respondToEventInvite,
    toggleEventChecklistItem,
    updateEvent,
} from '../services/agent/eventsService';
import {
    addShoppingItem,
    addShoppingItemsBatch,
    buyShoppingItem,
    consumePantryItem,
    createShoppingList,
    deleteShoppingItem,
    listPantryItems,
    listShoppingItems,
    listShoppingLists,
    movePantryItemToList,
    reopenShoppingItem,
    updateShoppingItem,
    upsertPantryItem,
} from '../services/agent/shoppingService';
import {
    createTravelLocation,
    deleteTravelLocation,
    listTravelLocations,
    updateTravelLocation,
} from '../services/agent/travelService';

export const MCP_SERVER_INFO = {
    name: 'freecal-mcp',
    version: '1.0.0',
};
export const MCP_PROTOCOL_VERSION = '2025-03-26';

export interface JsonRpcRequest {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
    jsonrpc: '2.0';
    id: string | number | null;
    result?: unknown;
    error?: { code: number; message: string; data?: unknown };
}

export interface McpToolDefinition {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
}

export interface McpResourceDefinition {
    uri: string;
    name: string;
    description: string;
    mimeType: string;
}

export const MCP_TOOLS: McpToolDefinition[] = [
    // Profile & Contacts
    {
        name: 'get_me',
        description: 'Return the authenticated FreeCal user profile and all accepted contacts (useful for assigning attendees, viewers, or travel companions).',
        inputSchema: { type: 'object', properties: {} },
    },

    // Shopping Lists & Pantry
    {
        name: 'list_shopping_lists',
        description: 'List all accessible FreeCal shopping lists (owned and shared) with open item counts, template, pantry tracking flag, and members.',
        inputSchema: { type: 'object', properties: {} },
    },
    {
        name: 'create_shopping_list',
        description: 'Create a new FreeCal shopping list. Templates: lebensmittel (tracks pantry by default), haushalt, einrichtung, custom.',
        inputSchema: {
            type: 'object',
            required: ['name'],
            properties: {
                name: { type: 'string', description: 'List display name, e.g. "Wocheneinkauf" or "Drogerie".' },
                template: { type: 'string', enum: ['lebensmittel', 'haushalt', 'einrichtung', 'custom'] },
                color: { type: 'string', description: 'Hex color, e.g. "#E85D66".' },
                track_to_pantry: { type: 'boolean', description: 'If true, bought items automatically move into the household pantry ("Vorrat Zuhause").' },
            },
        },
    },
    {
        name: 'get_shopping_items',
        description: 'Read items from a shopping list (defaults to the most recent "lebensmittel" list if neither list_id nor list_name is supplied).',
        inputSchema: {
            type: 'object',
            properties: {
                list_id: { type: 'string', description: 'UUID of the shopping list.' },
                list_name: { type: 'string', description: 'Case-insensitive name (or partial name) of the shopping list.' },
                status: { type: 'string', enum: ['open', 'bought', 'all'], default: 'open' },
            },
        },
    },
    {
        name: 'add_shopping_item',
        description: 'Add a single item to a shopping list with automatic German catalog key & aisle category detection (e.g. Milch, Frischhaltefolie, Haushaltsrolle, Salatkerne, Seife/Duschgel). Reopens a previously bought row with the same catalog key instead of duplicating history.',
        inputSchema: {
            type: 'object',
            required: ['name'],
            properties: {
                list_id: { type: 'string', description: 'Optional shopping list UUID.' },
                list_name: { type: 'string', description: 'Optional shopping list name.' },
                name: { type: 'string', description: 'Item name, e.g. "Hafermilch" or "Frischhaltefolie".' },
                quantity: { type: 'number', description: 'Positive quantity (default 1).' },
                unit: { type: 'string', description: 'Optional unit, e.g. "L", "g", "Pack", "Rolle".' },
                note: { type: 'string', description: 'Optional note, e.g. "Bio" or "ohne Zucker".' },
                category: { type: 'string', description: 'Optional explicit category override.' },
                catalog_key: { type: 'string', description: 'Optional explicit catalog_key override.' },
            },
        },
    },
    {
        name: 'add_shopping_items',
        description: 'Add multiple items (up to 50) to a shopping list in one call with automatic German catalog & category detection.',
        inputSchema: {
            type: 'object',
            required: ['items'],
            properties: {
                list_id: { type: 'string' },
                list_name: { type: 'string' },
                items: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 50,
                    items: {
                        type: 'object',
                        required: ['name'],
                        properties: {
                            name: { type: 'string' },
                            quantity: { type: 'number' },
                            unit: { type: 'string' },
                            note: { type: 'string' },
                            category: { type: 'string' },
                            catalog_key: { type: 'string' },
                        },
                    },
                },
            },
        },
    },
    {
        name: 'update_shopping_item',
        description: 'Update name, quantity, unit, note, or category of an existing shopping item.',
        inputSchema: {
            type: 'object',
            required: ['item_id'],
            properties: {
                item_id: { type: 'string' },
                name: { type: 'string' },
                quantity: { type: 'number' },
                unit: { type: 'string' },
                note: { type: 'string' },
                category: { type: 'string' },
            },
        },
    },
    {
        name: 'buy_shopping_item',
        description: 'Mark a shopping item as bought. If the list has track_to_pantry=true, automatically adds/increments it in "Vorrat Zuhause" (pantry_items).',
        inputSchema: {
            type: 'object',
            required: ['item_id'],
            properties: {
                item_id: { type: 'string' },
            },
        },
    },
    {
        name: 'reopen_shopping_item',
        description: 'Move a previously bought shopping item back to open status.',
        inputSchema: {
            type: 'object',
            required: ['item_id'],
            properties: {
                item_id: { type: 'string' },
            },
        },
    },
    {
        name: 'delete_shopping_item',
        description: 'Permanently delete a shopping item from a list.',
        inputSchema: {
            type: 'object',
            required: ['item_id'],
            properties: {
                item_id: { type: 'string' },
            },
        },
    },
    {
        name: 'list_pantry_items',
        description: 'List all items currently in the household pantry ("Vorrat Zuhause"), including shared pantries from pantry-tracked lists.',
        inputSchema: { type: 'object', properties: {} },
    },
    {
        name: 'upsert_pantry_item',
        description: 'Add a new item or increment an existing item quantity in the user\'s household pantry.',
        inputSchema: {
            type: 'object',
            required: ['name'],
            properties: {
                name: { type: 'string' },
                quantity: { type: 'number' },
                unit: { type: 'string' },
                category: { type: 'string' },
                catalog_key: { type: 'string' },
            },
        },
    },
    {
        name: 'consume_pantry_item',
        description: 'Consume an amount from a pantry item (deletes the row when quantity reaches 0 or if amount is omitted).',
        inputSchema: {
            type: 'object',
            required: ['item_id'],
            properties: {
                item_id: { type: 'string' },
                amount: { type: 'number', description: 'Optional positive amount to subtract. Omit to consume everything.' },
            },
        },
    },
    {
        name: 'move_pantry_to_shopping_list',
        description: 'Put a pantry item back onto a shopping list.',
        inputSchema: {
            type: 'object',
            required: ['item_id'],
            properties: {
                item_id: { type: 'string' },
                list_id: { type: 'string' },
                list_name: { type: 'string' },
                quantity: { type: 'number' },
            },
        },
    },

    // Travel Locations / World Map
    {
        name: 'list_travel_locations',
        description: 'List saved Travel Locations / World Map pins (visited places and wishlist) owned by or tagged with the user.',
        inputSchema: {
            type: 'object',
            properties: {
                is_wishlist: { type: 'boolean', description: 'Filter by wishlist status (true = bucket list, false = visited).' },
                query: { type: 'string', description: 'Optional text search over name, city, country, or notes.' },
            },
        },
    },
    {
        name: 'create_travel_location',
        description: 'Create a Travel Location / World Map pin. If latitude/longitude are omitted, FreeCal automatically geocodes name + city + country via OpenStreetMap Nominatim.',
        inputSchema: {
            type: 'object',
            required: ['name'],
            properties: {
                name: { type: 'string', description: 'Location name, e.g. "Kyoto" or "Eiffelturm".' },
                latitude: { type: 'number', description: 'Optional latitude (-90..90).' },
                longitude: { type: 'number', description: 'Optional longitude (-180..180).' },
                country: { type: 'string' },
                city: { type: 'string' },
                visited_date: { type: 'string', description: 'Optional ISO-8601 date.' },
                with_relationship_id: { type: 'string', description: 'Optional UUID of an accepted contact to tag.' },
                is_wishlist: { type: 'boolean', description: 'True for bucket list, false for visited (default false).' },
                notes: { type: 'string' },
            },
        },
    },
    {
        name: 'update_travel_location',
        description: 'Update an owned Travel Location pin.',
        inputSchema: {
            type: 'object',
            required: ['id'],
            properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                latitude: { type: 'number' },
                longitude: { type: 'number' },
                country: { type: 'string' },
                city: { type: 'string' },
                visited_date: { type: 'string' },
                with_relationship_id: { type: 'string' },
                is_wishlist: { type: 'boolean' },
                notes: { type: 'string' },
            },
        },
    },
    {
        name: 'delete_travel_location',
        description: 'Delete an owned Travel Location pin.',
        inputSchema: {
            type: 'object',
            required: ['id'],
            properties: {
                id: { type: 'string' },
            },
        },
    },

    // Events, Checklists, Comments & Free Time Finder
    {
        name: 'list_events',
        description: 'List accessible calendar events (owned, attending, viewing) with optional ISO date range and text search.',
        inputSchema: {
            type: 'object',
            properties: {
                from: { type: 'string', description: 'Optional ISO-8601 start filter.' },
                to: { type: 'string', description: 'Optional ISO-8601 end filter.' },
                query: { type: 'string', description: 'Optional search string matching title, location, or description.' },
                limit: { type: 'number', description: 'Max number of events (1..200, default 50).' },
            },
        },
    },
    {
        name: 'get_event',
        description: 'Get full details of a single calendar event including attendees, viewers, checklist items, and comments.',
        inputSchema: {
            type: 'object',
            required: ['event_id'],
            properties: {
                event_id: { type: 'string' },
            },
        },
    },
    {
        name: 'create_event',
        description: 'Create a calendar event, optionally inviting accepted contacts as attendees (block their calendar) or viewers (visible without blocking).',
        inputSchema: {
            type: 'object',
            required: ['title', 'start_time', 'end_time'],
            properties: {
                title: { type: 'string' },
                start_time: { type: 'string', description: 'ISO-8601 timestamp.' },
                end_time: { type: 'string', description: 'ISO-8601 timestamp (must be after start_time).' },
                is_all_day: { type: 'boolean' },
                description: { type: 'string' },
                location: { type: 'string' },
                url: { type: 'string' },
                color: { type: 'string' },
                is_tentative: { type: 'boolean' },
                travel_time: { type: 'string' },
                recurrence_type: { type: 'string', enum: ['none', 'daily', 'weekly', 'monthly', 'custom'] },
                recurrence_interval: { type: 'number' },
                recurrence_days: { type: 'array', items: { type: 'string' } },
                recurrence_end_date: { type: 'string' },
                attendee_ids: { type: 'array', items: { type: 'string' } },
                viewer_ids: { type: 'array', items: { type: 'string' } },
            },
        },
    },
    {
        name: 'update_event',
        description: 'Update an event (owner or editor; attendee_ids/viewer_ids owner only).',
        inputSchema: {
            type: 'object',
            required: ['event_id'],
            properties: {
                event_id: { type: 'string' },
                title: { type: 'string' },
                start_time: { type: 'string' },
                end_time: { type: 'string' },
                is_all_day: { type: 'boolean' },
                description: { type: 'string' },
                location: { type: 'string' },
                url: { type: 'string' },
                color: { type: 'string' },
                is_tentative: { type: 'boolean' },
                travel_time: { type: 'string' },
                attendee_ids: { type: 'array', items: { type: 'string' } },
                viewer_ids: { type: 'array', items: { type: 'string' } },
            },
        },
    },
    {
        name: 'delete_event',
        description: 'Delete an owned calendar event.',
        inputSchema: {
            type: 'object',
            required: ['event_id'],
            properties: {
                event_id: { type: 'string' },
            },
        },
    },
    {
        name: 'respond_to_event_invite',
        description: 'Accept or decline an event invitation for the authenticated user.',
        inputSchema: {
            type: 'object',
            required: ['event_id', 'status'],
            properties: {
                event_id: { type: 'string' },
                status: { type: 'string', enum: ['accepted', 'declined'] },
            },
        },
    },
    {
        name: 'add_event_checklist_item',
        description: 'Add a checklist item to an accessible event.',
        inputSchema: {
            type: 'object',
            required: ['event_id', 'title'],
            properties: {
                event_id: { type: 'string' },
                title: { type: 'string' },
            },
        },
    },
    {
        name: 'toggle_event_checklist_item',
        description: 'Mark an event checklist item completed or incomplete.',
        inputSchema: {
            type: 'object',
            required: ['event_id', 'item_id', 'is_completed'],
            properties: {
                event_id: { type: 'string' },
                item_id: { type: 'string' },
                is_completed: { type: 'boolean' },
            },
        },
    },
    {
        name: 'delete_event_checklist_item',
        description: 'Delete an event checklist item.',
        inputSchema: {
            type: 'object',
            required: ['event_id', 'item_id'],
            properties: {
                event_id: { type: 'string' },
                item_id: { type: 'string' },
            },
        },
    },
    {
        name: 'add_event_comment',
        description: 'Post a comment on an accessible event.',
        inputSchema: {
            type: 'object',
            required: ['event_id', 'content'],
            properties: {
                event_id: { type: 'string' },
                content: { type: 'string' },
            },
        },
    },
    {
        name: 'find_free_time',
        description: 'Compute shared free time slots across the user and optional accepted contacts. Only event owners and accepted attendees block time (viewers and pending/declined invites never block).',
        inputSchema: {
            type: 'object',
            required: ['from', 'to'],
            properties: {
                from: { type: 'string', description: 'ISO-8601 range start.' },
                to: { type: 'string', description: 'ISO-8601 range end.' },
                user_ids: { type: 'array', items: { type: 'string' }, description: 'Optional list of user UUIDs (self + accepted contacts). Defaults to self.' },
                min_duration_minutes: { type: 'number', description: 'Minimum slot length in minutes (default 30).' },
                day_start_hour: { type: 'number', description: 'UTC day window start hour 0..23 (default 8).' },
                day_end_hour: { type: 'number', description: 'UTC day window end hour 1..24 (default 22).' },
            },
        },
    },
];

export const MCP_RESOURCES: McpResourceDefinition[] = [
    {
        uri: 'freecal://profile',
        name: 'User Profile & Contacts',
        description: 'Authenticated FreeCal profile and accepted relationships.',
        mimeType: 'application/json',
    },
    {
        uri: 'freecal://shopping/lists',
        name: 'Shopping Lists',
        description: 'All accessible FreeCal shopping lists with open item counts.',
        mimeType: 'application/json',
    },
    {
        uri: 'freecal://shopping/pantry',
        name: 'Household Pantry (Vorrat Zuhause)',
        description: 'All visible pantry items across shared households.',
        mimeType: 'application/json',
    },
    {
        uri: 'freecal://locations',
        name: 'Travel Locations',
        description: 'Visited locations and travel wishlist pins on the world map.',
        mimeType: 'application/json',
    },
    {
        uri: 'freecal://events/upcoming',
        name: 'Upcoming Events (Next 14 Days)',
        description: 'Accessible calendar events over the next 14 days.',
        mimeType: 'application/json',
    },
];

function asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};
}

async function executeTool(name: string, args: Record<string, unknown>, user: AgentUser): Promise<unknown> {
    switch (name) {
        case 'get_me':
            return getMeAndContacts(user);
        case 'list_shopping_lists':
            return listShoppingLists(user);
        case 'create_shopping_list':
            return createShoppingList(user, args);
        case 'get_shopping_items':
            return listShoppingItems(user, {
                listId: typeof args.list_id === 'string' ? args.list_id : undefined,
                listName: typeof args.list_name === 'string' ? args.list_name : undefined,
                status: typeof args.status === 'string' ? args.status : undefined,
            });
        case 'add_shopping_item':
            return addShoppingItem(user, args as unknown as Parameters<typeof addShoppingItem>[1]);
        case 'add_shopping_items':
            return addShoppingItemsBatch(user, args as unknown as Parameters<typeof addShoppingItemsBatch>[1]);
        case 'update_shopping_item':
            return updateShoppingItem(user, String(args.item_id ?? ''), args);
        case 'buy_shopping_item':
            return buyShoppingItem(user, String(args.item_id ?? ''));
        case 'reopen_shopping_item':
            return reopenShoppingItem(user, String(args.item_id ?? ''));
        case 'delete_shopping_item':
            return deleteShoppingItem(user, String(args.item_id ?? ''));
        case 'list_pantry_items':
            return listPantryItems(user);
        case 'upsert_pantry_item':
            return upsertPantryItem(user, args);
        case 'consume_pantry_item':
            return consumePantryItem(user, String(args.item_id ?? ''), args.amount);
        case 'move_pantry_to_shopping_list':
            return movePantryItemToList(user, String(args.item_id ?? ''), {
                list_id: typeof args.list_id === 'string' ? args.list_id : undefined,
                list_name: typeof args.list_name === 'string' ? args.list_name : undefined,
                quantity: args.quantity,
            });
        case 'list_travel_locations':
            return listTravelLocations(user, {
                isWishlist: typeof args.is_wishlist === 'boolean' ? args.is_wishlist : undefined,
                query: typeof args.query === 'string' ? args.query : undefined,
            });
        case 'create_travel_location':
            return createTravelLocation(user, args);
        case 'update_travel_location':
            return updateTravelLocation(user, String(args.id ?? ''), args);
        case 'delete_travel_location':
            return deleteTravelLocation(user, String(args.id ?? ''));
        case 'list_events':
            return listEvents(user, {
                from: typeof args.from === 'string' ? args.from : undefined,
                to: typeof args.to === 'string' ? args.to : undefined,
                query: typeof args.query === 'string' ? args.query : undefined,
                limit: typeof args.limit === 'number' ? args.limit : undefined,
            });
        case 'get_event':
            return getEventDetails(user, String(args.event_id ?? ''));
        case 'create_event':
            return createEvent(user, args);
        case 'update_event':
            return updateEvent(user, String(args.event_id ?? ''), args);
        case 'delete_event':
            return deleteEvent(user, String(args.event_id ?? ''));
        case 'respond_to_event_invite':
            return respondToEventInvite(user, String(args.event_id ?? ''), String(args.status ?? ''));
        case 'add_event_checklist_item':
            return addEventChecklistItem(user, String(args.event_id ?? ''), args.title);
        case 'toggle_event_checklist_item':
            return toggleEventChecklistItem(
                user,
                String(args.event_id ?? ''),
                String(args.item_id ?? ''),
                args.is_completed === true,
            );
        case 'delete_event_checklist_item':
            return deleteEventChecklistItem(user, String(args.event_id ?? ''), String(args.item_id ?? ''));
        case 'add_event_comment':
            return addEventComment(user, String(args.event_id ?? ''), args.content);
        case 'find_free_time':
            return findFreeTime(user, args);
        default:
            throw new AgentError(404, `Unknown MCP tool: ${name}`);
    }
}

async function readResource(uri: string, user: AgentUser): Promise<unknown> {
    switch (uri) {
        case 'freecal://profile':
            return getMeAndContacts(user);
        case 'freecal://shopping/lists':
            return listShoppingLists(user);
        case 'freecal://shopping/pantry':
            return listPantryItems(user);
        case 'freecal://locations':
            return listTravelLocations(user);
        case 'freecal://events/upcoming': {
            const now = new Date();
            const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
            return listEvents(user, {
                from: now.toISOString(),
                to: in14Days.toISOString(),
                limit: 100,
            });
        }
        default:
            throw new AgentError(404, `Unknown resource URI: ${uri}`);
    }
}

export interface McpHandlerDeps {
    executeTool?: (name: string, args: Record<string, unknown>, user: AgentUser) => Promise<unknown>;
    readResource?: (uri: string, user: AgentUser) => Promise<unknown>;
}

/**
 * Process a single JSON-RPC 2.0 MCP message.
 * Returns `null` for notifications (no `id` present).
 */
export async function handleMcpRpcMessage(
    rawMessage: unknown,
    user: AgentUser,
    deps?: McpHandlerDeps,
): Promise<JsonRpcResponse | null> {
    if (!rawMessage || typeof rawMessage !== 'object' || Array.isArray(rawMessage)) {
        return {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32600, message: 'Invalid Request' },
        };
    }

    const msg = rawMessage as JsonRpcRequest;
    const isNotification = msg.id === undefined;
    const id = msg.id ?? null;

    if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
        return {
            jsonrpc: '2.0',
            id,
            error: { code: -32600, message: 'Invalid Request: expected jsonrpc "2.0" and string method' },
        };
    }

    if (isNotification && msg.method.startsWith('notifications/')) {
        return null;
    }

    const params = asRecord(msg.params);
    const toolRunner = deps?.executeTool ?? executeTool;
    const resourceReader = deps?.readResource ?? readResource;

    try {
        switch (msg.method) {
            case 'initialize': {
                return {
                    jsonrpc: '2.0',
                    id,
                    result: {
                        protocolVersion: MCP_PROTOCOL_VERSION,
                        serverInfo: MCP_SERVER_INFO,
                        capabilities: {
                            tools: { listChanged: false },
                            resources: { listChanged: false },
                        },
                        instructions:
                            'FreeCal MCP Server provides full access to Calendar Events (plus checklists, comments & free-time finder), Shopping Lists & Pantry ("Vorrat Zuhause" with automatic German category recognition), and Travel Locations / World Map (with automatic Nominatim geocoding).',
                    },
                };
            }
            case 'notifications/initialized':
                return null;
            case 'ping':
                return { jsonrpc: '2.0', id, result: {} };
            case 'tools/list':
                return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
            case 'tools/call': {
                const toolName = typeof params.name === 'string' ? params.name : '';
                if (!toolName) {
                    return {
                        jsonrpc: '2.0',
                        id,
                        error: { code: -32602, message: 'Invalid params: tool "name" is required' },
                    };
                }
                const toolArgs = asRecord(params.arguments);
                try {
                    const data = await toolRunner(toolName, toolArgs, user);
                    return {
                        jsonrpc: '2.0',
                        id,
                        result: {
                            content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
                            isError: false,
                        },
                    };
                } catch (toolErr) {
                    const message = toolErr instanceof Error ? toolErr.message : String(toolErr);
                    return {
                        jsonrpc: '2.0',
                        id,
                        result: {
                            content: [{ type: 'text', text: message }],
                            isError: true,
                        },
                    };
                }
            }
            case 'resources/list':
                return { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } };
            case 'resources/read': {
                const uri = typeof params.uri === 'string' ? params.uri : '';
                if (!uri) {
                    return {
                        jsonrpc: '2.0',
                        id,
                        error: { code: -32602, message: 'Invalid params: resource "uri" is required' },
                    };
                }
                const data = await resourceReader(uri, user);
                return {
                    jsonrpc: '2.0',
                    id,
                    result: {
                        contents: [
                            {
                                uri,
                                mimeType: 'application/json',
                                text: JSON.stringify(data, null, 2),
                            },
                        ],
                    },
                };
            }
            default:
                return {
                    jsonrpc: '2.0',
                    id,
                    error: { code: -32601, message: `Method not found: ${msg.method}` },
                };
        }
    } catch (err) {
        if (err instanceof AgentError) {
            return {
                jsonrpc: '2.0',
                id,
                error: { code: err.status === 400 ? -32602 : -32000, message: err.message },
            };
        }
        console.error(`[MCP] Unhandled error on ${msg.method}:`, err);
        return {
            jsonrpc: '2.0',
            id,
            error: { code: -32603, message: 'Internal error' },
        };
    }
}
