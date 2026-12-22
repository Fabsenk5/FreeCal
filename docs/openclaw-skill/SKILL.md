---
name: freecal
description: Read and manage FreeCal calendar events, checklists, comments, shared free time, Bring!-style shopping lists, household pantry ("Vorrat Zuhause"), and travel map locations via the FreeCal Remote MCP server or REST API.
---

# FreeCal Agent Skill

FreeCal is a shared calendar, shopping list, pantry, and travel location app.
(Important: **Shopping Lists** are transactional lists stored in `shopping_lists`, `shopping_items`, and `pantry_items`. They are separate from **Mood Boards**, which are image collections.)

## Connection & Authentication

- **Base URL:** `${FREECAL_API_URL}` (production: `https://freecal.onrender.com`)
- **MCP Endpoint:** `${FREECAL_API_URL}/mcp` (Streamable HTTP JSON-RPC 2.0)
- **Headerless MCP Endpoint:** `${FREECAL_API_URL}/mcp/key/${FREECAL_API_KEY}`
- **REST Base:** `${FREECAL_API_URL}/api/agent`
- **Auth Header:** `X-API-Key: ${FREECAL_API_KEY}` (or `Authorization: Bearer ${FREECAL_API_KEY}`)

If you prefer discovering routes dynamically, call `GET /api/agent/capabilities` or MCP `tools/list`.

## Core Domains & MCP Tools

### 1. Profile & Contacts
- `get_me` (`GET /api/agent/me`) — returns the user's profile and accepted contacts (use their UUIDs for `attendee_ids`, `viewer_ids`, `with_relationship_id`, or `user_ids`).

### 2. Shopping Lists & Pantry ("Vorrat Zuhause")
- `list_shopping_lists` (`GET /api/agent/shopping/lists`) — all accessible lists with `open_count`, `template`, `track_to_pantry`, and `my_role`.
- `create_shopping_list` (`POST /api/agent/shopping/lists`) — templates: `lebensmittel`, `haushalt`, `einrichtung`, `custom`.
- `get_shopping_items` (`GET /api/agent/shopping/lists/:listId/items?status=open|bought|all`) — defaults to the most recent `lebensmittel` list if omitted.
- `add_shopping_item` (`POST /api/agent/shopping/items` or `/shopping/lists/:listId/items`) — accepts `list_id` or `list_name` (or defaults to `lebensmittel`). Automatically detects German `catalog_key` & aisle `category` (e.g. `Milch`, `Frischhaltefolie`, `Haushaltsrolle`, `Salatkerne`, `Seife/Duschgel`) and reopens bought rows instead of duplicating history.
- `add_shopping_items` (`POST /api/agent/shopping/lists/:listId/items/batch`) — add up to 50 items at once.
- `update_shopping_item` (`PATCH /api/agent/shopping/items/:itemId`)
- `buy_shopping_item` (`POST /api/agent/shopping/items/:itemId/buy`) — marks bought and moves into `pantry_items` when `track_to_pantry=true`.
- `reopen_shopping_item` (`POST /api/agent/shopping/items/:itemId/reopen`)
- `delete_shopping_item` (`DELETE /api/agent/shopping/items/:itemId`)
- `list_pantry_items` (`GET /api/agent/pantry`)
- `upsert_pantry_item` (`POST /api/agent/pantry`)
- `consume_pantry_item` (`POST /api/agent/pantry/:itemId/consume`)
- `move_pantry_to_shopping_list` (`POST /api/agent/pantry/:itemId/to-list`)

### 3. Travel Locations / World Map
- `list_travel_locations` (`GET /api/agent/locations?is_wishlist=true|false&query=...`)
- `create_travel_location` (`POST /api/agent/locations`) — pass `name` (+ optional `city`, `country`, `is_wishlist`, `notes`, `visited_date`, `with_relationship_id`). If `latitude`/`longitude` are omitted, FreeCal automatically geocodes via OpenStreetMap Nominatim.
- `update_travel_location` (`PATCH /api/agent/locations/:id`)
- `delete_travel_location` (`DELETE /api/agent/locations/:id`)

### 4. Events, Checklists, Comments & Free Time Finder
- `list_events` (`GET /api/agent/events?from=...&to=...&query=...&limit=...`)
- `get_event` (`GET /api/agent/events/:id`) — includes attendees, viewers, checklist, and comments.
- `create_event` (`POST /api/agent/events`) — `attendee_ids` block the calendar; `viewer_ids` are visible without blocking.
- `update_event` (`PATCH /api/agent/events/:id`)
- `delete_event` (`DELETE /api/agent/events/:id`)
- `respond_to_event_invite` (`POST /api/agent/events/:id/respond`) — `status`: `accepted` | `declined`.
- `add_event_checklist_item` (`POST /api/agent/events/:id/checklist`)
- `toggle_event_checklist_item` (`PATCH /api/agent/events/:id/checklist/:itemId`)
- `delete_event_checklist_item` (`DELETE /api/agent/events/:id/checklist/:itemId`)
- `add_event_comment` (`POST /api/agent/events/:id/comments`)
- `find_free_time` (`POST /api/agent/events/free-time`) — only event owners and *accepted* attendees block time.

## Live MCP Resources
- `freecal://profile`
- `freecal://shopping/lists`
- `freecal://shopping/pantry`
- `freecal://locations`
- `freecal://events/upcoming`

## Usage Tips
- When the user says "Pack X auf die Einkaufsliste" without naming a list, call `add_shopping_item` directly — it defaults to the most recent `lebensmittel` list.
- When adding multiple groceries at once, prefer `add_shopping_items`.
- For converting recipes or loose grocery notes into scaled, deduplicated shopping lists (with mandatory upfront questions), use the companion skill [`freecal-shopping-recipes/SKILL.md`](./freecal-shopping-recipes/SKILL.md).
- When adding a travel destination without coordinates, pass `name`, `city`, and `country`; FreeCal handles geocoding automatically.
- Before creating a meeting with a partner/family member, call `get_me` to resolve their UUID and `find_free_time` to check mutual availability.
