import { describe, expect, it } from 'vitest';
import {
    categoryOfKey,
    formatAmount,
    getPairings,
    normalizeKey,
    recentKeys,
    searchCatalog,
    SHOPPING_CATALOG,
} from './shoppingCatalog';

describe('searchCatalog', () => {
    it('finds exact and prefix matches first', () => {
        const results = searchCatalog('Milch');
        expect(results[0]?.key).toBe('milch');
    });

    it('matches synonyms', () => {
        const results = searchCatalog('passata');
        expect(results.some(r => r.key === 'tomatensauce')).toBe(true);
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
    it('has unique keys and valid pairings', () => {
        const keys = new Set(SHOPPING_CATALOG.map(e => e.key));
        expect(keys.size).toBe(SHOPPING_CATALOG.length);
        for (const entry of SHOPPING_CATALOG) {
            for (const paired of entry.pairing ?? []) {
                expect(keys.has(paired)).toBe(true);
            }
        }
    });
});
