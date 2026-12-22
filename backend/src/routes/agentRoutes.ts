import { Router, type Response } from 'express';
import { authenticateAgent, type AgentRequest, type AgentUser } from '../middleware/agentAuth';
import { agentLimiter } from '../middleware/rateLimit';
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
    listEventChecklist,
    listEventComments,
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

const router = Router();

router.use(agentLimiter, authenticateAgent);

type AsyncHandler = (req: AgentRequest, res: Response, user: AgentUser) => Promise<void>;

function wrap(handler: AsyncHandler) {
    return async (req: AgentRequest, res: Response) => {
        if (!req.agentUser) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }
        try {
            await handler(req, res, req.agentUser);
        } catch (err) {
            if (err instanceof AgentError) {
                res.status(err.status).json({ error: err.message });
                return;
            }
            console.error(`[AgentAPI] Unhandled error on ${req.method} ${req.path}:`, err);
            res.status(500).json({ error: 'Internal server error' });
        }
    };
}

function paramStr(req: AgentRequest, name: string): string {
    const val = req.params[name];
    return Array.isArray(val) ? val[0] ?? '' : val ?? '';
}

function queryStr(req: AgentRequest, name: string): string | undefined {
    const val = req.query[name];
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
}

// Discovery & Profile
router.get('/capabilities', (_req: AgentRequest, res: Response) => {
    res.json({
        name: 'freecal-agent-api',
        version: '1.0.0',
        mcpEndpoint: '/mcp',
        auth: ['X-API-Key: <AGENT_API_KEY>', 'Authorization: Bearer <AGENT_API_KEY or Supabase JWT>'],
        domains: {
            profile: ['GET /api/agent/me'],
            shopping: [
                'GET /api/agent/shopping/lists',
                'POST /api/agent/shopping/lists',
                'GET /api/agent/shopping/lists/:listId/items?status=open|bought|all',
                'POST /api/agent/shopping/lists/:listId/items',
                'POST /api/agent/shopping/lists/:listId/items/batch',
                'POST /api/agent/shopping/items',
                'PATCH /api/agent/shopping/items/:itemId',
                'DELETE /api/agent/shopping/items/:itemId',
                'POST /api/agent/shopping/items/:itemId/buy',
                'POST /api/agent/shopping/items/:itemId/reopen',
            ],
            pantry: [
                'GET /api/agent/pantry',
                'POST /api/agent/pantry',
                'POST /api/agent/pantry/:itemId/consume',
                'POST /api/agent/pantry/:itemId/to-list',
            ],
            locations: [
                'GET /api/agent/locations?is_wishlist=true|false&query=...',
                'POST /api/agent/locations',
                'PATCH /api/agent/locations/:id',
                'DELETE /api/agent/locations/:id',
            ],
            events: [
                'GET /api/agent/events?from=...&to=...&query=...&limit=...',
                'POST /api/agent/events',
                'POST /api/agent/events/free-time',
                'GET /api/agent/events/:id',
                'PATCH /api/agent/events/:id',
                'DELETE /api/agent/events/:id',
                'POST /api/agent/events/:id/respond',
                'GET /api/agent/events/:id/checklist',
                'POST /api/agent/events/:id/checklist',
                'PATCH /api/agent/events/:id/checklist/:itemId',
                'DELETE /api/agent/events/:id/checklist/:itemId',
                'GET /api/agent/events/:id/comments',
                'POST /api/agent/events/:id/comments',
            ],
        },
    });
});

router.get('/me', wrap(async (_req, res, user) => {
    res.json(await getMeAndContacts(user));
}));

// Shopping Lists & Items
router.get('/shopping/lists', wrap(async (_req, res, user) => {
    res.json(await listShoppingLists(user));
}));

router.post('/shopping/lists', wrap(async (req, res, user) => {
    res.status(201).json(await createShoppingList(user, req.body ?? {}));
}));

router.get('/shopping/lists/:listId/items', wrap(async (req, res, user) => {
    res.json(await listShoppingItems(user, {
        listId: paramStr(req, 'listId'),
        status: queryStr(req, 'status'),
    }));
}));

router.post('/shopping/lists/:listId/items', wrap(async (req, res, user) => {
    res.status(201).json(await addShoppingItem(user, {
        ...(req.body ?? {}),
        list_id: paramStr(req, 'listId'),
    }));
}));

router.post('/shopping/lists/:listId/items/batch', wrap(async (req, res, user) => {
    res.status(201).json(await addShoppingItemsBatch(user, {
        list_id: paramStr(req, 'listId'),
        items: req.body?.items,
    }));
}));

router.post('/shopping/items', wrap(async (req, res, user) => {
    res.status(201).json(await addShoppingItem(user, req.body ?? {}));
}));

router.patch('/shopping/items/:itemId', wrap(async (req, res, user) => {
    res.json(await updateShoppingItem(user, paramStr(req, 'itemId'), req.body ?? {}));
}));

router.delete('/shopping/items/:itemId', wrap(async (req, res, user) => {
    res.json(await deleteShoppingItem(user, paramStr(req, 'itemId')));
}));

router.post('/shopping/items/:itemId/buy', wrap(async (req, res, user) => {
    res.json(await buyShoppingItem(user, paramStr(req, 'itemId')));
}));

router.post('/shopping/items/:itemId/reopen', wrap(async (req, res, user) => {
    res.json(await reopenShoppingItem(user, paramStr(req, 'itemId')));
}));

// Pantry ("Vorrat Zuhause")
router.get('/pantry', wrap(async (_req, res, user) => {
    res.json(await listPantryItems(user));
}));

router.post('/pantry', wrap(async (req, res, user) => {
    res.status(201).json(await upsertPantryItem(user, req.body ?? {}));
}));

router.post('/pantry/:itemId/consume', wrap(async (req, res, user) => {
    res.json(await consumePantryItem(user, paramStr(req, 'itemId'), req.body?.amount));
}));

router.post('/pantry/:itemId/to-list', wrap(async (req, res, user) => {
    res.status(201).json(await movePantryItemToList(user, paramStr(req, 'itemId'), {
        list_id: typeof req.body?.list_id === 'string' ? req.body.list_id : undefined,
        list_name: typeof req.body?.list_name === 'string' ? req.body.list_name : undefined,
        quantity: req.body?.quantity,
    }));
}));

// Travel Locations / World Map
router.get('/locations', wrap(async (req, res, user) => {
    const rawWishlist = queryStr(req, 'is_wishlist');
    const isWishlist = rawWishlist === 'true' ? true : rawWishlist === 'false' ? false : undefined;
    res.json(await listTravelLocations(user, {
        isWishlist,
        query: queryStr(req, 'query'),
    }));
}));

router.post('/locations', wrap(async (req, res, user) => {
    res.status(201).json(await createTravelLocation(user, req.body ?? {}));
}));

router.patch('/locations/:id', wrap(async (req, res, user) => {
    res.json(await updateTravelLocation(user, paramStr(req, 'id'), req.body ?? {}));
}));

router.delete('/locations/:id', wrap(async (req, res, user) => {
    res.json(await deleteTravelLocation(user, paramStr(req, 'id')));
}));

// Events, Free Time, Checklists & Comments
router.post('/events/free-time', wrap(async (req, res, user) => {
    res.json(await findFreeTime(user, req.body ?? {}));
}));

router.get('/events', wrap(async (req, res, user) => {
    const limitRaw = queryStr(req, 'limit');
    res.json(await listEvents(user, {
        from: queryStr(req, 'from'),
        to: queryStr(req, 'to'),
        query: queryStr(req, 'query'),
        limit: limitRaw ? Number(limitRaw) : undefined,
    }));
}));

router.post('/events', wrap(async (req, res, user) => {
    res.status(201).json(await createEvent(user, req.body ?? {}));
}));

router.get('/events/:id', wrap(async (req, res, user) => {
    res.json(await getEventDetails(user, paramStr(req, 'id')));
}));

router.patch('/events/:id', wrap(async (req, res, user) => {
    res.json(await updateEvent(user, paramStr(req, 'id'), req.body ?? {}));
}));

router.delete('/events/:id', wrap(async (req, res, user) => {
    res.json(await deleteEvent(user, paramStr(req, 'id')));
}));

router.post('/events/:id/respond', wrap(async (req, res, user) => {
    res.json(await respondToEventInvite(user, paramStr(req, 'id'), String(req.body?.status ?? '')));
}));

router.get('/events/:id/checklist', wrap(async (req, res, user) => {
    res.json(await listEventChecklist(user, paramStr(req, 'id')));
}));

router.post('/events/:id/checklist', wrap(async (req, res, user) => {
    res.status(201).json(await addEventChecklistItem(user, paramStr(req, 'id'), req.body?.title));
}));

router.patch('/events/:id/checklist/:itemId', wrap(async (req, res, user) => {
    res.json(await toggleEventChecklistItem(
        user,
        paramStr(req, 'id'),
        paramStr(req, 'itemId'),
        req.body?.is_completed === true,
    ));
}));

router.delete('/events/:id/checklist/:itemId', wrap(async (req, res, user) => {
    res.json(await deleteEventChecklistItem(user, paramStr(req, 'id'), paramStr(req, 'itemId')));
}));

router.get('/events/:id/comments', wrap(async (req, res, user) => {
    res.json(await listEventComments(user, paramStr(req, 'id')));
}));

router.post('/events/:id/comments', wrap(async (req, res, user) => {
    res.status(201).json(await addEventComment(user, paramStr(req, 'id'), req.body?.content));
}));

export default router;
