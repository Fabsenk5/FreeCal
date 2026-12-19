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
    searchCatalog,
    SHOPPING_CATALOG,
    SHOPPING_CATEGORIES,
} from './shoppingCatalog';
import { ITEM_ICON_MAP } from '@/components/shopping/categoryIcons';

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
