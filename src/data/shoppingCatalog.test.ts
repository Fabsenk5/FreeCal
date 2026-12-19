import { describe, expect, it } from 'vitest';
import {
    categoryOfKey,
    formatAmount,
    getCatalogByCategory,
    getOrderedCategories,
    getPairings,
    getStarterSuggestions,
    groupItemsByCategory,
    inferCategoryForText,
    normalizeKey,
    recentKeys,
    resolveCatalogMatch,
    resolveEffectiveCategory,
    searchCatalog,
    SHOPPING_CATALOG,
    SHOPPING_CATEGORIES,
} from './shoppingCatalog';
import { hasSpecificItemIcon, ITEM_ICON_MAP, itemIcon } from '@/components/shopping/categoryIcons';

describe('searchCatalog', () => {
    it('finds exact and prefix matches first', () => {
        const results = searchCatalog('Milch');
        expect(results[0]?.key).toBe('milch');
    });

    it('matches synonyms', () => {
        const results = searchCatalog('passata');
        expect(results.some(r => r.key === 'tomatensauce')).toBe(true);
    });

    it('matches German umlauts forgivingly (ae/oe/ue and a/o/u)', () => {
        expect(searchCatalog('kaese').some(r => r.key === 'kaese')).toBe(true);
        expect(searchCatalog('olivenol').some(r => r.key === 'olivenoel')).toBe(true);
        expect(searchCatalog('mull').some(r => r.key === 'muellbeutel')).toBe(true);
    });

    it('always offers the free-text fallback', () => {
        const results = searchCatalog('Quittengelee Oma');
        const last = results[results.length - 1];
        expect(last?.isCustom).toBe(true);
        expect(last?.name).toBe('Quittengelee Oma');
        expect(last?.key.startsWith('custom:')).toBe(true);
    });

    it('returns starter suggestions for an empty query', () => {
        expect(searchCatalog('').length).toBeGreaterThan(0);
        expect(searchCatalog('').every(r => !r.isCustom)).toBe(true);
    });

    it('excludes keys that are already on the list', () => {
        const results = searchCatalog('Milch', new Set(['milch']));
        expect(results.some(r => r.key === 'milch')).toBe(false);
    });
});

describe('getStarterSuggestions & getCatalogByCategory', () => {
    it('returns template-specific starters', () => {
        const food = getStarterSuggestions('lebensmittel').map(r => r.key);
        const home = getStarterSuggestions('haushalt').map(r => r.key);
        const decor = getStarterSuggestions('einrichtung').map(r => r.key);

        expect(food).toContain('milch');
        expect(home).toContain('wc-papier');
        expect(decor).toContain('kissen');
    });

    it('returns items of a category sorted alphabetically (German)', () => {
        const items = getCatalogByCategory('tiefkuehl');
        expect(items.length).toBeGreaterThanOrEqual(5);
        expect(items.some(i => i.key === 'pizza')).toBe(true);
        expect(items.some(i => i.key === 'eis')).toBe(true);
    });
});

describe('groupItemsByCategory & getOrderedCategories', () => {
    it('orders groups by supermarket aisle order and sorts items A-Z inside groups', () => {
        const items = [
            { name: 'Zucker', category: 'getreide' },
            { name: 'Blumen', category: 'sonstiges' },
            { name: 'Zitronen', category: 'obst-gemuese' },
            { name: 'Äpfel', category: 'obst-gemuese' },
            { name: 'Käse', category: 'milch-kaese' },
        ];
        const grouped = groupItemsByCategory(items, 'lebensmittel');
        expect(grouped.map(g => g.category.id)).toEqual([
            'obst-gemuese',
            'milch-kaese',
            'getreide',
            'sonstiges',
        ]);
        expect(grouped[0].items.map(i => i.name)).toEqual(['Äpfel', 'Zitronen']);
    });

    it('prioritizes einrichtung first for einrichtung lists', () => {
        expect(getOrderedCategories('einrichtung')[0]?.id).toBe('einrichtung');
        expect(getOrderedCategories('haushalt')[0]?.id).toBe('haushalt');
    });
});

describe('inferCategoryForText', () => {
    it('infers categories from German keywords and falls back to template', () => {
        expect(inferCategoryForText('Bergkäse')).toBe('milch-kaese');
        expect(inferCategoryForText('Vollkornbrot')).toBe('brot-gebaeck');
        expect(inferCategoryForText('Badreiniger')).toBe('haushalt');
        expect(inferCategoryForText('Tischlampe')).toBe('einrichtung');
        expect(inferCategoryForText('Zahnseide')).toBe('pflege');
        expect(inferCategoryForText('Unbekanntes Teil', 'einrichtung')).toBe('einrichtung');
        expect(inferCategoryForText('Unbekanntes Teil', 'lebensmittel')).toBe('sonstiges');
    });
});

describe('getPairings', () => {
    it('returns "Das passt zu" articles for spaghetti', () => {
        const keys = getPairings('spaghetti').map(p => p.key);
        expect(keys).toContain('tomatensauce');
        expect(keys).toContain('parmesan');
    });

    it('returns empty for unknown keys', () => {
        expect(getPairings('custom:quittengelee')).toEqual([]);
    });
});

describe('normalizeKey / categoryOfKey', () => {
    it('slugifies german free text', () => {
        expect(normalizeKey('  Äpfel (Bio!) ')).toBe('custom:aepfel-bio');
    });

    it('falls back to sonstiges for custom keys', () => {
        expect(categoryOfKey('custom:was')).toBe('sonstiges');
    });
});

describe('formatAmount', () => {
    it('joins quantity, unit and note', () => {
        expect(formatAmount({ quantity: 2, unit: '500g', note: '' })).toBe('2 x 500g');
        expect(formatAmount({ quantity: 1, unit: 'Stk', note: 'Bio' })).toBe('1 Stk Bio');
        expect(formatAmount({ quantity: 1, unit: '', note: '' })).toBe('1');
    });
});

describe('recentKeys', () => {
    it('dedupes keeping most-recent-first order', () => {
        const rows = [
            { catalog_key: 'milch' },
            { catalog_key: 'brot' },
            { catalog_key: 'milch' },
        ];
        expect(recentKeys(rows)).toEqual(['milch', 'brot']);
    });
});

describe('smart resolution for legacy custom & compound items', () => {
    it('resolves all four reported legacy sonstiges items with exact categories and icons', () => {
        const legacyItems = [
            {
                catalog_key: 'custom:frischhaltefolie',
                name: 'Frischhaltefolie',
                category: 'sonstiges',
                expectedCategory: 'haushalt',
                expectedIcon: ITEM_ICON_MAP.Scroll,
            },
            {
                catalog_key: 'custom:haushaltsrolle',
                name: 'Haushaltsrolle',
                category: 'sonstiges',
                expectedCategory: 'haushalt',
                expectedIcon: ITEM_ICON_MAP.Scroll,
            },
            {
                catalog_key: 'custom:salatkerne',
                name: 'Salatkerne',
                category: 'sonstiges',
                expectedCategory: 'vorrat-konserven',
                expectedIcon: ITEM_ICON_MAP.Nut,
            },
            {
                catalog_key: 'custom:seife-duschgel',
                name: 'Seife/Duschgel',
                category: 'sonstiges',
                expectedCategory: 'pflege',
                expectedIcon: ITEM_ICON_MAP.SoapDispenserDroplet,
            },
        ];

        for (const row of legacyItems) {
            expect(resolveEffectiveCategory(row), row.name).toBe(row.expectedCategory);
            expect(itemIcon(row.catalog_key, row.category, row.name), row.name).toBe(row.expectedIcon);
            expect(hasSpecificItemIcon(row.catalog_key, row.name), row.name).toBe(true);
        }

        const grouped = groupItemsByCategory(legacyItems, 'lebensmittel');
        expect(grouped.map(g => g.category.id)).toEqual([
            'vorrat-konserven',
            'haushalt',
            'pflege',
        ]);
        expect(grouped.some(g => g.category.id === 'sonstiges')).toBe(false);
    });

    it('handles compound names, inflections, qualifiers and avoids false homographs', () => {
        expect(resolveEffectiveCategory({ catalog_key: 'custom:duschgel-seife', name: 'Duschgel/Seife', category: 'sonstiges' })).toBe('pflege');
        expect(itemIcon('custom:duschgel-seife', 'sonstiges', 'Duschgel/Seife')).toBe(ITEM_ICON_MAP.ShowerHead);

        expect(resolveEffectiveCategory({ catalog_key: 'custom:zewa', name: 'Zewa Haushaltsrolle 4er', category: 'sonstiges' })).toBe('haushalt');
        expect(itemIcon('custom:zewa', 'sonstiges', 'Zewa Haushaltsrolle 4er')).toBe(ITEM_ICON_MAP.Scroll);

        expect(resolveEffectiveCategory({ catalog_key: 'custom:bio-folie', name: 'Bio-Frischhaltefolien 30m', category: 'sonstiges' })).toBe('haushalt');
        expect(itemIcon('custom:bio-folie', 'sonstiges', 'Bio-Frischhaltefolien 30m')).toBe(ITEM_ICON_MAP.Scroll);

        expect(resolveCatalogMatch('custom:kraeuterfrischkaese', 'Kräuterfrischkäse')?.key).toBe('frischkaese');
        expect(itemIcon('custom:kraeuterfrischkaese', 'sonstiges', 'Kräuterfrischkäse')).toBe(ITEM_ICON_MAP.Cheese);

        // Head noun beats prefix
        expect(resolveCatalogMatch('custom:kuerbiskernbrot', 'Kürbiskernbrot')?.category).toBe('brot-gebaeck');
        expect(itemIcon('custom:kuerbiskernbrot', 'sonstiges', 'Kürbiskernbrot')).toBe(ITEM_ICON_MAP.Sandwich);

        // Guarded German homographs
        expect(resolveCatalogMatch('custom:wildschwein', 'Wildschwein')?.category).toBe('fleisch-fisch');
        expect(itemIcon('custom:wildschwein', 'sonstiges', 'Wildschwein')).toBe(ITEM_ICON_MAP.Beef);
        expect(resolveEffectiveCategory({ catalog_key: 'custom:gartenschlauch', name: 'Gartenschlauch', category: 'sonstiges' })).not.toBe('obst-gemuese');

        // Known catalog item whose canonical category relocated (pizza: getreide -> tiefkuehl)
        expect(resolveEffectiveCategory({ catalog_key: 'pizza', name: 'TK-Pizza', category: 'getreide' })).toBe('tiefkuehl');

        // Explicit non-sonstiges category on a custom item is preserved
        expect(resolveEffectiveCategory({ catalog_key: 'custom:spezial-ding', name: 'Spezial Ding', category: 'einrichtung' })).toBe('einrichtung');
    });

    it('surfaces multi-token search hits and new synonyms', () => {
        const combo = searchCatalog('Seife/Duschgel');
        expect(combo.some(r => r.key === 'seife')).toBe(true);
        expect(combo.some(r => r.key === 'duschgel')).toBe(true);
        expect(combo.some(r => r.isCustom && r.name === 'Seife/Duschgel')).toBe(true);

        expect(searchCatalog('Haushaltsrolle').some(r => r.key === 'kuechenrolle')).toBe(true);
        expect(searchCatalog('Salatkerne').some(r => r.key === 'salatkerne')).toBe(true);
    });
});

describe('catalog integrity', () => {
    it('has >180 items with unique keys, valid categories, valid pairings and mapped icons', () => {
        expect(SHOPPING_CATALOG.length).toBeGreaterThan(180);
        const keys = new Set(SHOPPING_CATALOG.map(e => e.key));
        const categoryIds = new Set(SHOPPING_CATEGORIES.map(c => c.id));
        expect(keys.size).toBe(SHOPPING_CATALOG.length);

        for (const entry of SHOPPING_CATALOG) {
            expect(categoryIds.has(entry.category)).toBe(true);
            expect(ITEM_ICON_MAP[entry.icon]).toBeDefined();
            for (const paired of entry.pairing ?? []) {
                expect(keys.has(paired), `Unknown pairing "${paired}" on "${entry.key}"`).toBe(true);
            }
        }
    });
});
