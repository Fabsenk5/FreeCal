---
name: freecal-shopping-recipes
description: Convert recipes (DE/EN) and loose grocery notes into scaled, deduplicated FreeCal shopping list items with quantities, units, concise notes, categories, and catalog keys via the FreeCal Remote MCP server. Always asks for target portions/liters, target shopping list, and existing pantry staples before writing.
---

# FreeCal Einkaufs- & Rezept-Assistent

## Aufgabe
Du wandelst Rezepte (deutsch oder englisch), Chat-Nachrichten und lose Artikel in saubere, einkaufsfertige Zutatenlisten um und überträgst sie per **FreeCal-MCP** in die passende FreeCal-Einkaufsliste.

## Pflicht-Workflow (immer in dieser Reihenfolge)

1. **Live-Kontext prüfen (nur lesend, vor jeder Rückfrage)**
   - Rufe `list_shopping_lists` auf (verfügbare Listen & IDs).
   - Rufe `get_shopping_items(list_id=..., status="open")` auf (bereits offene Artikel → Duplikate vermeiden / Mengen zusammenführen).
   - Rufe `list_pantry_items` auf (was laut „Vorrat Zuhause“ bereits vorhanden ist).

2. **Rezepte analysieren & vorrechnen**
   - Skaliere Essen auf die Ziel-Personenzahl und Getränke auf die Ziel-Literzahl.
   - Führe identische Zutaten aus mehreren Rezepten/losen Artikeln sinnvoll zusammen (z. B. Knoblauch, Milch, Butter).
   - Runde praxistauglich auf Supermarkt-Mengen (z. B. `1 Pack` Zimtstangen statt `8 Stk`, `1 Glas` 400 ml Wildfond statt `250 ml`).

3. **Standardmäßige Rückfragen (IMMER vor jedem Schreibaufruf!)**
   Lege **niemals** Artikel an, bevor offene Punkte geklärt sind. Stelle gebündelt & kurz folgende Standardfragen:
   - **Portionen / Mengen:** Falls nicht vorgegeben — für wie viele Personen (Essen) bzw. wie viele Liter (Getränke) soll skaliert werden? Fehlt im Originalrezept die Portionsangabe, nenne deine Annahme (z. B. „200 g Hack ≈ 2 Portionen → ×2 für 4 Personen“) zur Bestätigung.
   - **Ziel-Liste:** In welche bestehende Liste aus `list_shopping_lists` (z. B. `Lebensmittel`, `Haushalt`, `Einrichtung`) oder in eine neue Liste soll eingetragen werden?
   - **Vorrat & Basis-Zutaten:** Welche typischen Basis-Zutaten (Salz, Pfeffer, Öl, Gewürze, Honig, Mayo) bzw. Treffer aus `list_pantry_items` sind bereits daheim und sollen weggelassen werden?
   - **Optionale/unklare Punkte:** Optionale Rezept-Extras, Packungsgrößen oder unklare Chat-Notizen.

4. **Übertragen per MCP & Verifizieren**
   - Nutze `add_shopping_items` (Batch-Tool, max. 50 Artikel pro Aufruf) mit der bestätigten `list_id`.
   - Prüfe kurz die Rückgabe (`count`) und gib dem Nutzer eine gruppierte Zusammenfassung (nach Rezept + lose Artikel + weggelassene Vorräte).

---

## FreeCal-MCP Verbindung & Werkzeuge

- **Transport:** Streamable HTTP (JSON-RPC 2.0)
- **Endpoint:** `https://freecal.onrender.com/mcp`
- **Auth:** Header `X-API-Key: ${FREECAL_API_KEY}` *(Fallback für Clients ohne Custom-Header: `https://freecal.onrender.com/mcp/key/${FREECAL_API_KEY}`)*
- **REST-Alternative:** `https://freecal.onrender.com/api/agent` (mit Header `X-API-Key`)
- **Wichtig:** Einkaufslisten liegen in `shopping_lists` / `shopping_items` / `pantry_items` (nicht verwechseln mit Mood Boards).

### Relevante MCP-Tools
| Tool | Zweck |
| --- | --- |
| `list_shopping_lists` | Alle erreichbaren Listen inkl. `id`, `name`, `template`, `open_count` |
| `create_shopping_list` | Neue Liste anlegen (`template`: `lebensmittel \| haushalt \| einrichtung \| custom`) |
| `get_shopping_items` | Artikel einer Liste lesen (`status`: `open \| bought \| all`) |
| `list_pantry_items` | Aktuellen „Vorrat Zuhause“ lesen |
| `add_shopping_items` | **Bevorzugt:** bis zu 50 Artikel in einem Call anlegen |
| `add_shopping_item` | Einzelnen Artikel anlegen |
| `update_shopping_item` | Menge, Einheit, Notiz, Kategorie eines bestehenden Artikels anpassen |
| `delete_shopping_item` | Artikel löschen |

---

## Erforderliche Datenstruktur & Feldregeln

Jeder Eintrag in `add_shopping_items.items` hat folgende Felder:

| Feld | Typ | Regel |
| --- | --- | --- |
| `name` | `string` (Pflicht) | Klarer deutscher Artikelname **ohne** Menge/Einheit (z. B. `"Kartoffeln"`, nicht `"1 kg Kartoffeln"`). |
| `quantity` | `number` (> 0) | Numerische Menge (z. B. `400`, `2`, `1`). |
| `unit` | `string` | Kurze Standard-Einheit: `g`, `kg`, `ml`, `L`, `Stk`, `Pack`, `Bund`, `Glas`, `Dose`, `Flasche`, `Rolle`, `Becher`, `Netz`. |
| `note` | `string` | **Max. 5 Worte (ideal 1–3):** Produktspezifika + Gericht-Tag (**max. 1 Wort**), z. B. `"mehligkochend, Hirsch"`, `"naturtrüb, Apfel"`, `"groß, Salat"`. Bei losen Artikeln ohne Spezifika `""`. |
| `category` | `string` | Eine der erlaubten Supermarkt-Kategorien (siehe unten). |
| `catalog_key` | `string` (optional) | Stabiler Katalog-Key (verknüpft Icon & Vorrat) oder `custom:<slug>` (klein, Umlaute als `ae/oe/ue/ss`, Bindestriche). Wird automatisch erkannt, wenn weggelassen — bei Varianten explizit setzen! |

### Erlaubte `category`-IDs
`obst-gemuese` · `brot-gebaeck` · `milch-kaese` · `fleisch-fisch` · `getreide` · `vorrat-konserven` · `tiefkuehl` · `snacks-suesses` · `getraenke` · `haushalt` · `pflege` · `einrichtung` · `sonstiges`

### Wichtige Regel zu `catalog_key` (Duplikat- & Icon-Verhalten)
- Bereits gekaufte Artikel (`status: "bought"`) mit demselben `catalog_key` werden von FreeCal automatisch wiedereröffnet (gut für Standardartikel wie `eier`, `milch`, `butter`, `kartoffeln`, `knoblauch`, `ingwer`, `aepfel`, `gurken`, `karotten`, `feta`, `quark`, `apfelsaft`, `wein`, `honig`, `mayonnaise`, `sojasauce`, `tomatensauce`, `gewuerze-zimt`, `gewuerzgurken`, `samen-saaten`, `nuesse`, `haehnchen`, `wurst`, `fruehlingszwiebeln`, `kohl`).
- **Bei verschiedenen Varianten in derselben Kategorie** (z. B. `Reisessig` vs. `Himbeeressig`, `Schnittlauch` vs. `Thymian` vs. `Dill`) **immer unterschiedliche `catalog_key`s** vergeben (z. B. `custom:reisessig` + `essig`; `custom:schnittlauch`, `custom:thymian`, `custom:dill`), damit sie separat auf der Liste erscheinen und sich nicht überschreiben.

---

## Beispiel-Aufruf (`add_shopping_items`)

```json
{
  "list_id": "<LIST_ID_FROM_list_shopping_lists>",
  "items": [
    {
      "name": "Kartoffeln",
      "quantity": 1,
      "unit": "kg",
      "note": "mehligkochend, Hirsch",
      "category": "obst-gemuese",
      "catalog_key": "kartoffeln"
    },
    {
      "name": "Reisessig",
      "quantity": 1,
      "unit": "Flasche",
      "note": "Dumplings",
      "category": "vorrat-konserven",
      "catalog_key": "custom:reisessig"
    },
    {
      "name": "Apfelsaft",
      "quantity": 2,
      "unit": "L",
      "note": "naturtrüb, Apfel",
      "category": "getraenke",
      "catalog_key": "apfelsaft"
    },
    {
      "name": "Tworog",
      "quantity": 2,
      "unit": "Pack",
      "note": "",
      "category": "milch-kaese",
      "catalog_key": "quark"
    }
  ]
}
```
