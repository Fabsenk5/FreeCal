# OpenClaw & MCP Integration for FreeCal

FreeCal exposes both a **Remote MCP Server** (`/mcp`, Streamable HTTP JSON-RPC 2.0) and a mirroring **REST Agent API** (`/api/agent/*`) directly from the Express backend (`backend/` on Render).

Agents can read and write:

1. **Profile & Contacts** (`get_me` / `GET /api/agent/me`)
2. **Shopping Lists & Household Pantry ("Vorrat Zuhause")** — including automatic German catalog & aisle category detection (e.g. `Milch`, `Frischhaltefolie`, `Haushaltsrolle`, `Salatkerne`, `Seife/Duschgel`), batch add, buy-to-pantry, reopen, consume, and move back to list
3. **Travel Locations / World Map** — visited places and wishlist pins, including automatic geocoding via OpenStreetMap Nominatim when `latitude`/`longitude` are omitted
4. **Calendar Events, Checklists, Comments & Free Time Finder** — including RSVP responses and FreeCal's strict free-time rule (only owners and *accepted* attendees block time; viewers never do)

> Note: **Mood Boards** (Pinterest-style image collections) are separate from **Shopping Lists** (`shopping_lists` / `shopping_items` / `pantry_items`).

---

## 1. Generate a secure API key

Run locally:

```bash
node -e "console.log('fc_' + require('crypto').randomBytes(24).toString('hex'))"
```

---

## 2. Configure environment variables on Render (`backend`)

Required (likely already set):

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

New variables for agent access (choose Option A or B):

**Option A — Single user:**

```env
AGENT_API_KEY="fc_your-generated-secret"
AGENT_USER_EMAIL="fabiank5@hotmail.com"
```

(You can also use `AGENT_USER_ID="<uuid>"` instead of `AGENT_USER_EMAIL`.)

**Option B — Multiple users:**

```env
AGENT_API_KEYS='{"fc_key_alice":"alice@example.com","fc_key_bob":"bob-uuid"}'
```

Alternatively, both `/mcp` and `/api/agent/*` also accept a regular **Supabase access token** via `Authorization: Bearer <jwt>`.

All API keys are matched in constant time (SHA-256 + `crypto.timingSafeEqual`). Every service operation verifies ownership/membership against the resolved user ID before calling `supabaseAdmin`.

---

## 3. Connect OpenClaw

### Option 1: Remote MCP Server (recommended)

- **Endpoint:** `https://freecal.onrender.com/mcp`
- **Transport:** Streamable HTTP (JSON-RPC 2.0)
- **Header:** `X-API-Key: <AGENT_API_KEY>` (or `Authorization: Bearer <AGENT_API_KEY>`)
- **Headerless client fallback:** `https://freecal.onrender.com/mcp/key/<AGENT_API_KEY>` (secret path segment is automatically redacted as `***` in server logs)

Example MCP client config snippet:

```json
{
  "mcpServers": {
    "freecal": {
      "url": "https://freecal.onrender.com/mcp",
      "headers": {
        "X-API-Key": "fc_your-generated-secret"
      }
    }
  }
}
```

### Option 2: OpenClaw Skill + REST API

Copy [`docs/openclaw-skill/SKILL.md`](./openclaw-skill/SKILL.md) (general FreeCal skill) and/or [`docs/openclaw-skill/freecal-shopping-recipes/SKILL.md`](./openclaw-skill/freecal-shopping-recipes/SKILL.md) (dedicated recipe-to-shopping-list assistant with mandatory portion/list/pantry questions) into your OpenClaw skills directory and provide `FREECAL_API_URL` (`https://freecal.onrender.com`) and `FREECAL_API_KEY` (`fc_...`).

---

## 4. Quick smoke tests (`curl`)

```bash
# Discover capabilities
curl -s -H "X-API-Key: $FREECAL_API_KEY" \
  https://freecal.onrender.com/api/agent/capabilities | jq .

# List shopping lists
curl -s -H "X-API-Key: $FREECAL_API_KEY" \
  https://freecal.onrender.com/api/agent/shopping/lists | jq .

# Add an item to the default "lebensmittel" list (auto-categorizes Frischhaltefolie -> haushalt)
curl -s -X POST -H "X-API-Key: $FREECAL_API_KEY" -H "Content-Type: application/json" \
  -d '{"name":"Frischhaltefolie","quantity":1,"unit":"Rolle"}' \
  https://freecal.onrender.com/api/agent/shopping/items | jq .

# Add a travel location with automatic geocoding
curl -s -X POST -H "X-API-Key: $FREECAL_API_KEY" -H "Content-Type: application/json" \
  -d '{"name":"Kyoto","country":"Japan","is_wishlist":true,"notes":"Kirschblüte"}' \
  https://freecal.onrender.com/api/agent/locations | jq .

# MCP initialize & tools/list
curl -s -X POST -H "X-API-Key: $FREECAL_API_KEY" -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' \
  https://freecal.onrender.com/mcp | jq '.result.tools | map(.name)'
```

---

## 5. Available MCP Resources

| URI | Description |
| --- | --- |
| `freecal://profile` | Authenticated profile & accepted contacts |
| `freecal://shopping/lists` | All accessible shopping lists with open item counts |
| `freecal://shopping/pantry` | Household pantry ("Vorrat Zuhause") across shared lists |
| `freecal://locations` | Visited places & travel wishlist pins |
| `freecal://events/upcoming` | Accessible events over the next 14 days |
