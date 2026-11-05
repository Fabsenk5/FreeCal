/**
 * Static shopping catalog — Bring!-style suggestions, categories and
 * pairings ("Das passt zu …"). No DB table in the MVP: this file is the
 * single source for search, category grouping and tile metadata.
 *
 * Conventions:
 * - `key` is stable and used as `catalog_key` in shopping_items/pantry_items.
 *   Free-text items use `custom:<normalized-name>`.
 * - `pairing` holds catalog keys that go well with this article.
 */

export type ShoppingCategoryId =
    | 'obst-gemuese'
    | 'milch-kaese'
    | 'brot-gebaeck'
    | 'fleisch-fisch'
    | 'getreide'
    | 'snacks-suesses'
    | 'getraenke'
    | 'tiefkuehl'
    | 'haushalt'
    | 'pflege'
    | 'sonstiges';

export interface ShoppingCategory {
    id: ShoppingCategoryId;
    label: string;
}

export const SHOPPING_CATEGORIES: ShoppingCategory[] = [
    { id: 'obst-gemuese', label: 'Obst & Gemüse' },
    { id: 'milch-kaese', label: 'Milch & Käse' },
    { id: 'brot-gebaeck', label: 'Brot & Gebäck' },
    { id: 'fleisch-fisch', label: 'Fleisch & Fisch' },
    { id: 'getreide', label: 'Getreideprodukte' },
    { id: 'snacks-suesses', label: 'Snacks & Süsswaren' },
    { id: 'getraenke', label: 'Getränke' },
    { id: 'tiefkuehl', label: 'Tiefkühl' },
    { id: 'haushalt', label: 'Haushalt' },
    { id: 'pflege', label: 'Pflege & Gesundheit' },
    { id: 'sonstiges', label: 'Sonstiges' },
];

export function categoryLabel(id: string): string {
    return SHOPPING_CATEGORIES.find(c => c.id === id)?.label ?? 'Sonstiges';
}

export interface CatalogItem {
    key: string;
    name: string;
    category: ShoppingCategoryId;
    /** Alternative spellings / plurals matched by the search. */
    synonyms?: string[];
    /** Keys of articles that go well with this one ("Das passt zu …"). */
    pairing?: string[];
    /** Unit suggestions offered in the detail chips. */
    units?: string[];
}

const STK = ['Stk', 'Pack', 'Bund'];
const G = ['g', 'kg', 'Stk'];
const ML = ['ml', 'L', 'Stk'];

function item(
    key: string,
    name: string,
    category: ShoppingCategoryId,
    extra?: Partial<Pick<CatalogItem, 'synonyms' | 'pairing' | 'units'>>,
): CatalogItem {
    return { key, name, category, ...extra };
}

export const SHOPPING_CATALOG: CatalogItem[] = [
    // ---- Obst & Gemüse ----
    item('aepfel', 'Äpfel', 'obst-gemuese', { synonyms: ['apfel', 'äpfel'], units: ['kg', 'Stk'] }),
    item('bananen', 'Bananen', 'obst-gemuese', { synonyms: ['banane'], units: ['Stk', 'kg'] }),
    item('birnen', 'Birnen', 'obst-gemuese', { synonyms: ['birne'], units: STK }),
    item('erdbeeren', 'Erdbeeren', 'obst-gemuese', { synonyms: ['erdbeere'], units: ['g', 'Schale'] }),
    item('heidelbeeren', 'Heidelbeeren', 'obst-gemuese', { synonyms: ['blaubeeren', 'heidelbeere'], units: ['g'] }),
    item('himbeeren', 'Himbeeren', 'obst-gemuese', { synonyms: ['himbeere'], units: ['g'] }),
    item('trauben', 'Trauben', 'obst-gemuese', { synonyms: ['weintrauben'], units: ['kg', 'g'] }),
    item('orangen', 'Orangen', 'obst-gemuese', { synonyms: ['orange', 'apfelsinen'], units: ['kg', 'Stk', 'Netz'] }),
    item('zitronen', 'Zitronen', 'obst-gemuese', { synonyms: ['zitrone', 'limetten', 'limette'], units: STK }),
    item('avocado', 'Avocado', 'obst-gemuese', { synonyms: ['avocados'], units: STK }),
    item('tomaten', 'Tomaten', 'obst-gemuese', { synonyms: ['tomate'], units: ['kg', 'Stk'] }),
    item('gurken', 'Gurken', 'obst-gemuese', { synonyms: ['gurke', 'salatgurke'], units: STK }),
    item('karotten', 'Karotten', 'obst-gemuese', { synonyms: ['möhren', 'mohren', 'karotte'], units: ['kg', 'Bund'] }),
    item('kartoffeln', 'Kartoffeln', 'obst-gemuese', { synonyms: ['kartoffel', 'erdäpfel'], pairing: ['zwiebeln', 'knoblauch'], units: ['kg'] }),
    item('zwiebeln', 'Zwiebeln', 'obst-gemuese', { synonyms: ['zwiebel'], pairing: ['kartoffeln', 'hackfleisch'], units: ['kg', 'Stk', 'Netz'] }),
    item('knoblauch', 'Knoblauch', 'obst-gemuese', { synonyms: ['knoblauchzehe'], pairing: ['spaghetti', 'tomatensauce', 'olivenoel'], units: STK }),
    item('paprika', 'Paprika', 'obst-gemuese', { synonyms: ['paprikaschote'], units: STK }),
    item('zucchini', 'Zucchini', 'obst-gemuese', { synonyms: ['zucchinis'], units: STK }),
    item('brokkoli', 'Brokkoli', 'obst-gemuese', { synonyms: ['broccoli'], units: STK }),
    item('blumenkohl', 'Blumenkohl', 'obst-gemuese', { synonyms: ['karfiol'], units: STK }),
    item('spinat', 'Spinat', 'obst-gemuese', { synonyms: ['blattspinat'], units: G }),
    item('salat', 'Salat', 'obst-gemuese', { synonyms: ['kopfsalat', 'eisbergsalat', 'rucola', 'feldsalat'], units: STK }),
    item('pilze', 'Pilze', 'obst-gemuese', { synonyms: ['champignons', 'champignon'], pairing: ['sahne', 'spaghetti'], units: G }),
    item('kuerbis', 'Kürbis', 'obst-gemuese', { synonyms: ['kürbis', 'hokkaido'], units: STK }),
    item('lauch', 'Lauch', 'obst-gemuese', { synonyms: ['porree'], units: ['Stk', 'Bund'] }),
    item('sellerie', 'Sellerie', 'obst-gemuese', { units: STK }),
    item('melone', 'Melone', 'obst-gemuese', { synonyms: ['wassermelone', 'honigmelone'], units: STK }),
    item('ananas', 'Ananas', 'obst-gemuese', { units: STK }),
    item('mango', 'Mango', 'obst-gemuese', { units: STK }),
    item('kiwi', 'Kiwi', 'obst-gemuese', { synonyms: ['kiwis'], units: STK }),
    item('pfirsiche', 'Pfirsiche', 'obst-gemuese', { synonyms: ['pfirsich', 'nektarinen'], units: STK }),
    // ---- Milch & Käse ----
    item('milch', 'Milch', 'milch-kaese', { synonyms: ['vollmilch', 'h-milch'], pairing: ['muesli', 'kaffee'], units: ML }),
    item('butter', 'Butter', 'milch-kaese', { synonyms: ['margarine'], units: ['Stk', 'g'] }),
    item('eier', 'Eier', 'milch-kaese', { synonyms: ['ei', 'freilandeier'], pairing: ['mehl', 'milch'], units: ['Stk', 'Pack'] }),
    item('joghurt', 'Joghurt', 'milch-kaese', { synonyms: ['jogurt', 'naturjoghurt'], units: ['Stk', 'g'] }),
    item('quark', 'Quark', 'milch-kaese', { synonyms: ['topfen', 'skyr'], units: ['g', 'Stk'] }),
    item('sahne', 'Sahne', 'milch-kaese', { synonyms: ['schlagobers', 'schlagsahne', 'rahm'], pairing: ['pilze', 'spaghetti'], units: ML }),
    item('kaese', 'Käse', 'milch-kaese', { synonyms: ['käse', 'gouda', 'emmentaler', 'scheibenkäse'], units: ['g', 'Stk', 'Pack'] }),
    item('parmesan', 'Parmesan', 'milch-kaese', { pairing: ['spaghetti', 'tomatensauce'], units: G }),
    item('reibekaese', 'Reibkäse', 'milch-kaese', { synonyms: ['reibekäse', 'geriebener käse', 'streukäse'], pairing: ['spaghetti', 'pizza'], units: G }),
    item('mozzarella', 'Mozzarella', 'milch-kaese', { pairing: ['tomaten', 'pizza'], units: STK }),
    item('frischkaese', 'Frischkäse', 'milch-kaese', { synonyms: ['frischkäse', 'philadelphia'], units: ['g', 'Stk'] }),
    item('milchersatz', 'Hafermilch', 'milch-kaese', { synonyms: ['hafermilch', 'mandelmilch', 'sojamilch', 'pflanzenmilch'], units: ML }),
    // ---- Brot & Gebäck ----
    item('brot', 'Brot', 'brot-gebaeck', { synonyms: ['vollkornbrot', 'mischbrot', 'toastbrot', 'toast'], units: ['Stk', 'Laib'] }),
    item('broetchen', 'Brötchen', 'brot-gebaeck', { synonyms: ['brötchen', 'semmeln', 'schrippen', 'weggli'], units: STK }),
    item('croissant', 'Croissants', 'brot-gebaeck', { synonyms: ['croissant', 'gipfeli'], units: STK }),
    item('kuchen', 'Kuchen', 'brot-gebaeck', { synonyms: ['torte', 'muffins', 'muffin'], units: STK }),
    item('kekse', 'Kekse', 'brot-gebaeck', { synonyms: ['keks', 'cookies', 'guetzli'], pairing: ['milch', 'kaffee'], units: ['Pack'] }),
    // ---- Fleisch & Fisch ----
    item('haehnchen', 'Hähnchen', 'fleisch-fisch', { synonyms: ['hähnchen', 'huhn', 'hähnchenbrust', 'poulet'], units: G }),
    item('hackfleisch', 'Hackfleisch', 'fleisch-fisch', { synonyms: ['gehacktes', 'faschiertes'], pairing: ['spaghetti', 'tomatensauce', 'zwiebeln'], units: G }),
    item('rindfleisch', 'Rindfleisch', 'fleisch-fisch', { synonyms: ['steak', 'rinderfilet'], units: G }),
    item('schweinefleisch', 'Schweinefleisch', 'fleisch-fisch', { synonyms: ['schnitzel', 'schwein'], units: G }),
    item('wurst', 'Wurst', 'fleisch-fisch', { synonyms: ['aufschnitt', 'salami', 'schinken'], units: ['Pack', 'g'] }),
    item('lachs', 'Lachs', 'fleisch-fisch', { pairing: ['reis', 'spinat'], units: G }),
    item('thunfisch', 'Thunfisch', 'fleisch-fisch', { synonyms: ['tuna', 'thon'], units: ['Dose', 'g'] }),
    item('garnelen', 'Garnelen', 'fleisch-fisch', { synonyms: ['garnelen', 'shrimps', 'crevetten'], pairing: ['spaghetti', 'knoblauch'], units: G }),
    item('fischstaebchen', 'Fischstäbchen', 'fleisch-fisch', { synonyms: ['fischstäbchen'], pairing: ['kartoffeln', 'reis'], units: ['Pack'] }),
    // ---- Getreideprodukte ----
    item('mehl', 'Mehl', 'getreide', { pairing: ['eier', 'milch', 'hefe'], units: ['kg', 'g'] }),
    item('zucker', 'Zucker', 'getreide', { units: ['kg', 'g'] }),
    item('reis', 'Reis', 'getreide', { pairing: ['haehnchen', 'lachs', 'gewuerze-curry'], units: G }),
    item('nudeln', 'Nudeln', 'getreide', { synonyms: ['pasta', 'penne', 'fusilli'], pairing: ['tomatensauce', 'parmesan'], units: G }),
    item('spaghetti', 'Spaghetti', 'getreide', { pairing: ['tomatensauce', 'parmesan', 'reibekaese', 'hackfleisch'], units: G }),
    item('muesli', 'Müsli', 'getreide', { synonyms: ['müsli', 'cornflakes', 'haferflocken'], pairing: ['milch', 'joghurt'], units: ['g', 'Pack'] }),
    item('haferflocken', 'Haferflocken', 'getreide', { synonyms: ['oats'], pairing: ['milch', 'bananen'], units: G }),
    item('brotaufstrich-konfituere', 'Konfitüre', 'getreide', { synonyms: ['konfitüre', 'marmelade'], pairing: ['brot', 'broetchen'], units: ['Glas'] }),
    item('honig', 'Honig', 'getreide', { pairing: ['brot', 'tee'], units: ['Glas'] }),
    item('olivenoel', 'Olivenöl', 'getreide', { synonyms: ['olivenöl', 'öl', 'oel', 'sonnenblumenöl'], pairing: ['spaghetti', 'salat'], units: ML }),
    item('tomatensauce', 'Tomatensauce', 'getreide', { synonyms: ['passata', 'dosentomaten', 'tomatensosse'], pairing: ['spaghetti', 'parmesan', 'hackfleisch'], units: ['Glas', 'Dose'] }),
    item('pizza', 'Pizza', 'getreide', { synonyms: ['tiefkühlpizza'], pairing: ['reibekaese', 'tomatensauce'], units: STK }),
    item('hefe', 'Hefe', 'getreide', { synonyms: ['trockenhefe'], pairing: ['mehl'], units: ['Stk', 'Pack'] }),
    item('backpulver', 'Backpulver', 'getreide', { pairing: ['mehl'], units: ['Pack'] }),
    item('essig', 'Essig', 'getreide', { synonyms: ['balsamico'], pairing: ['olivenoel', 'salat'], units: ML }),
    item('gewuerze-salz', 'Salz', 'getreide', { synonyms: ['meersalz'], units: ['Pack'] }),
    item('gewuerze-pfeffer', 'Pfeffer', 'getreide', { units: ['Pack', 'Mühle'] }),
    item('gewuerze-curry', 'Curry', 'getreide', { pairing: ['reis', 'haehnchen', 'kokosmilch'], units: ['Pack'] }),
    item('kokosmilch', 'Kokosmilch', 'getreide', { pairing: ['reis', 'gewuerze-curry'], units: ['Dose', 'ml'] }),
    // ---- Snacks & Süsswaren ----
    item('schokolade', 'Schokolade', 'snacks-suesses', { synonyms: ['schoggi', 'tafel'], units: ['Tafel', 'Pack'] }),
    item('chips', 'Chips', 'snacks-suesses', { synonyms: ['tortilla', 'nachos'], units: ['Pack'] }),
    item('popcorn', 'Popcorn', 'snacks-suesses', { synonyms: ['pop-corn'], units: ['Pack'] }),
    item('eis', 'Eis', 'snacks-suesses', { synonyms: ['glace', 'speiseeis'], units: ['Pack', 'L'] }),
    item('gummibaerchen', 'Gummibärchen', 'snacks-suesses', { synonyms: ['gummibärchen', 'weingummi'], units: ['Pack'] }),
    item('nuesse', 'Nüsse', 'snacks-suesses', { synonyms: ['nüsse', 'mandeln', 'cashews', 'erdnüsse'], units: G }),
    // ---- Getränke ----
    item('kaffee', 'Kaffee', 'getraenke', { synonyms: ['kaffeepulver', 'bohnen', 'espresso'], pairing: ['milch', 'kekse'], units: ['Pack', 'g'] }),
    item('tee', 'Tee', 'getraenke', { synonyms: ['teebeutel', 'schwarztee', 'kräutertee'], pairing: ['honig', 'zitronen'], units: ['Pack'] }),
    item('orangensaft', 'Orangensaft', 'getraenke', { synonyms: ['o-saft', 'multivitaminsaft', 'apfelsaft'], units: ML }),
    item('wasser', 'Wasser', 'getraenke', { synonyms: ['mineralwasser', 'sprudel'], units: ML }),
    item('cola', 'Cola', 'getraenke', { synonyms: ['limonade', 'limo', 'fanta', 'sprite'], units: ML }),
    item('bier', 'Bier', 'getraenke', { units: ['Kasten', 'Flasche'] }),
    item('wein', 'Wein', 'getraenke', { synonyms: ['rotwein', 'weisswein'], pairing: ['kaese'], units: ['Flasche'] }),
    item('energydrink', 'Energy Drink', 'getraenke', { synonyms: ['energy-drink'], units: ['Dose'] }),
    item('sirup', 'Sirup', 'getraenke', { synonyms: ['sirop', 'holundersirup'], units: ['Flasche'] }),
    item('sportgetraenk', 'Sportgetränk', 'getraenke', { synonyms: ['sportgetränk', 'isodrink'], units: ['Flasche'] }),
    // ---- Tiefkühl ----
    item('tk-gemuese', 'TK-Gemüse', 'tiefkuehl', { synonyms: ['tiefkühlgemüse', 'erbsen'], units: ['Pack'] }),
    item('tk-beeren', 'TK-Beeren', 'tiefkuehl', { synonyms: ['tiefkühlbeeren'], units: ['Pack'] }),
    item('tk-pommes', 'Pommes (TK)', 'tiefkuehl', { synonyms: ['pommes', 'fritten'], pairing: ['wurst'], units: ['Pack'] }),
    // ---- Haushalt ----
    item('wc-papier', 'WC-Papier', 'haushalt', { synonyms: ['wc-papier', 'klopapier', 'toilettenpapier'], units: ['Pack'] }),
    item('kuechenrolle', 'Küchenrolle', 'haushalt', { synonyms: ['küchenrolle', 'haushaltspapier'], units: ['Pack'] }),
    item('muellbeutel', 'Müllbeutel', 'haushalt', { synonyms: ['müllbeutel', 'kehrichtsäcke', 'abfallsäcke'], units: ['Pack', 'Rolle'] }),
    item('spuelmittel', 'Spülmittel', 'haushalt', { synonyms: ['spülmittel', 'abwaschmittel'], units: ['Flasche'] }),
    item('waschmittel', 'Waschmittel', 'haushalt', { units: ['Pack', 'Flasche'] }),
    item('putzmittel', 'Putzmittel', 'haushalt', { synonyms: ['allzweckreiniger', 'badreiniger', 'essigreiniger'], units: ['Flasche'] }),
    item('schwaemme', 'Schwämme', 'haushalt', { synonyms: ['schwämme', 'schwamm', 'putztücher'], units: ['Pack'] }),
    item('batterien', 'Batterien', 'haushalt', { synonyms: ['aa-batterien', 'aaa'], units: ['Pack'] }),
    item('kerzen', 'Kerzen', 'haushalt', { synonyms: ['teelichter'], units: ['Pack'] }),
    item('katzenfutter', 'Katzenfutter', 'haushalt', { synonyms: ['katzenstreu', 'tierfutter'], units: ['Pack', 'Dose'] }),
    item('hundefutter', 'Hundefutter', 'haushalt', { synonyms: ['hundesnack', 'tierfutter'], units: ['Pack'] }),
    // ---- Pflege & Gesundheit ----
    item('seife', 'Seife', 'pflege', { synonyms: ['handseife', 'duschgel'], units: STK }),
    item('shampoo', 'Shampoo', 'pflege', { units: ['Flasche'] }),
    item('zahnpasta', 'Zahnpasta', 'pflege', { synonyms: ['zahnbürste', 'zahnbuerste'], units: ['Tube'] }),
    item('haarspray', 'Haarspray', 'pflege', { units: ['Dose'] }),
    item('makeup', 'Make-up', 'pflege', { synonyms: ['makeup', 'schminke'], units: STK }),
    item('pflaster', 'Pflaster', 'pflege', { synonyms: ['verband'], units: ['Pack'] }),
    item('vitamine', 'Vitamine', 'pflege', { synonyms: ['magnesium', 'tabletten'], units: ['Pack'] }),
    item('taschentuecher', 'Taschentücher', 'pflege', { synonyms: ['taschentücher', 'tempo'], units: ['Pack'] }),
    // ---- Sonstiges ----
    item('blumen', 'Blumen', 'sonstiges', { synonyms: ['strauss', 'rosen'], units: ['Strauss'] }),
    item('geschenkpapier', 'Geschenkpapier', 'sonstiges', { units: ['Rolle'] }),
];

const byKey = new Map(SHOPPING_CATALOG.map(entry => [entry.key, entry]));

/** Normalize free text to a stable catalog key (`custom:<slug>`). */
export function normalizeKey(name: string): string {
    const slug = name
        .trim()
        .toLowerCase()
        .replace(/[ä]/g, 'ae')
        .replace(/[ö]/g, 'oe')
        .replace(/[ü]/g, 'ue')
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return `custom:${slug || 'artikel'}`;
}

/** Find a catalog entry by key (undefined for custom items). */
export function getCatalogItem(key: string): CatalogItem | undefined {
    return byKey.get(key);
}

/** Articles already on the list / in the pantry to deprioritize. */
function knownKeys(exclude?: Set<string>): (entry: CatalogItem) => boolean {
    return entry => !exclude || !exclude.has(entry.key);
}

export interface CatalogSearchResult {
    entry: CatalogItem | null;
    /** Display name for the tile (catalog name or free text). */
    name: string;
    /** Key to store (`catalog_key`). */
    key: string;
    isCustom: boolean;
}

/**
 * Bring!-style smart search: prefix/substring match over names +
 * synonyms, catalog hits first, then the free-text fallback so the user
 * can always add exactly what they typed (Enter).
 */
export function searchCatalog(query: string, exclude?: Set<string>): CatalogSearchResult[] {
    const q = query.trim().toLowerCase();
    if (!q) {
        return SHOPPING_CATALOG.filter(knownKeys(exclude))
            .slice(0, 12)
            .map(entry => ({ entry, name: entry.name, key: entry.key, isCustom: false }));
    }
    const scored: { entry: CatalogItem; score: number }[] = [];
    for (const entry of SHOPPING_CATALOG) {
        if (exclude?.has(entry.key)) continue;
        const name = entry.name.toLowerCase();
        let score = -1;
        if (name === q) score = 0;
        else if (name.startsWith(q)) score = 1;
        else if (name.includes(q)) score = 2;
        else if (entry.synonyms?.some(s => s.toLowerCase() === q)) score = 0;
        else if (entry.synonyms?.some(s => s.toLowerCase().startsWith(q))) score = 1;
        else if (entry.synonyms?.some(s => s.toLowerCase().includes(q))) score = 2;
        if (score >= 0) scored.push({ entry, score });
    }
    scored.sort((a, b) => a.score - b.score || a.entry.name.localeCompare(b.entry.name, 'de'));
    const results: CatalogSearchResult[] = scored
        .slice(0, 12)
        .map(({ entry }) => ({ entry, name: entry.name, key: entry.key, isCustom: false }));

    // Free-text fallback: always allow adding exactly what was typed.
    const exactKnown = scored.some(
        ({ entry, score }) => score === 0 && entry.name.toLowerCase() === q,
    );
    if (!exactKnown) {
        results.push({ entry: null, name: query.trim(), key: normalizeKey(query), isCustom: true });
    }
    return results;
}

/** "Das passt zu …" pairings for an article (catalog keys only). */
export function getPairings(key: string, exclude?: Set<string>): CatalogItem[] {
    const entry = byKey.get(key);
    if (!entry?.pairing) return [];
    return entry.pairing
        .map(k => byKey.get(k))
        .filter((candidate): candidate is CatalogItem => !!candidate && !exclude?.has(candidate.key));
}

/** Category of a key (catalog entry or 'sonstiges' for custom items). */
export function categoryOfKey(key: string): ShoppingCategoryId {
    return byKey.get(key)?.category ?? 'sonstiges';
}

/** Display name of a key, falling back to the stored item name. */
export function nameOfKey(key: string, fallback: string): string {
    return byKey.get(key)?.name ?? fallback;
}

/** Recently bought catalog keys, most recent first (for "Zuletzt verwendet"). */
export function recentKeys<T extends { catalog_key: string }>(boughtRows: T[], limit = 12): string[] {
    const seen = new Set<string>();
    const keys: string[] = [];
    for (const row of boughtRows) {
        if (!seen.has(row.catalog_key)) {
            seen.add(row.catalog_key);
            keys.push(row.catalog_key);
        }
        if (keys.length >= limit) break;
    }
    return keys;
}

/** Human-readable amount line for a tile ("2 x 500 g", "Bio", …). */
export function formatAmount(item: { quantity: number; unit: string; note: string }): string | undefined {
    const qty = Number(item.quantity);
    const qtyStr = Number.isInteger(qty) ? String(qty) : String(qty);
    const parts = [qtyStr, item.unit, item.note].map(p => (p || '').trim()).filter(Boolean);
    if (parts.length === 0) return undefined;
    if (parts.length >= 2 && /^\d/.test(parts[1])) return `${parts[0]} x ${parts.slice(1).join(' ')}`;
    return parts.join(' ');
}
