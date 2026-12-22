import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    foldGerman,
    normalizeCustomKey,
    resolveShoppingItemMeta,
} from './shoppingCatalogMatcher';

describe('shoppingCatalogMatcher', () => {
    it('folds German umlauts and sharp s consistently', () => {
        assert.equal(foldGerman('Äpfel, Öl, Müll & Süßes'), 'aepfel, oel, muell & suesses');
    });

    it('matches core household and grocery items accurately', () => {
        assert.deepEqual(resolveShoppingItemMeta('Milch'), {
            catalog_key: 'milch',
            category: 'milch-kaese',
            matchedCatalogName: 'Milch',
        });

        assert.deepEqual(resolveShoppingItemMeta('Frischhaltefolie'), {
            catalog_key: 'frischhaltefolie',
            category: 'haushalt',
            matchedCatalogName: 'Frischhaltefolie',
        });

        assert.deepEqual(resolveShoppingItemMeta('Haushaltsrolle'), {
            catalog_key: 'kuechenrolle',
            category: 'haushalt',
            matchedCatalogName: 'Küchenrolle',
        });

        assert.deepEqual(resolveShoppingItemMeta('Salatkerne'), {
            catalog_key: 'salatkerne',
            category: 'vorrat-konserven',
            matchedCatalogName: 'Salatkerne',
        });
    });

    it('resolves multi-item slash text like "Seife/Duschgel"', () => {
        const res = resolveShoppingItemMeta('Seife/Duschgel');
        assert.equal(res.category, 'pflege');
        assert.equal(res.catalog_key, 'seife');
        assert.equal(res.matchedCatalogName, 'Seife');
    });

    it('resolves compound nouns and ignores qualifiers', () => {
        const res = resolveShoppingItemMeta('Zewa Haushaltsrolle 4er');
        assert.equal(res.catalog_key, 'kuechenrolle');
        assert.equal(res.category, 'haushalt');

        const bioCheese = resolveShoppingItemMeta('Kräuterfrischkäse');
        assert.equal(bioCheese.catalog_key, 'frischkaese');
        assert.equal(bioCheese.category, 'milch-kaese');
    });

    it('guards homographs like Schwein != Wein', () => {
        const res = resolveShoppingItemMeta('Schweinefilet');
        assert.notEqual(res.catalog_key, 'wein');
    });

    it('falls back to custom slug and template/keyword category for unknown items', () => {
        assert.equal(normalizeCustomKey('Süßes Extra-Gewürz!'), 'custom:suesses-extra-gewuerz');

        const unknownFood = resolveShoppingItemMeta('Trüffelöl Spezial', { template: 'lebensmittel' });
        assert.equal(unknownFood.category, 'vorrat-konserven');

        const unknownGeneric = resolveShoppingItemMeta('XYZ123', { template: 'haushalt' });
        assert.deepEqual(unknownGeneric, {
            catalog_key: 'custom:xyz123',
            category: 'haushalt',
            matchedCatalogName: null,
        });
    });

    it('respects explicit category and catalog_key overrides', () => {
        const res = resolveShoppingItemMeta('Milch', { category: 'tiefkuehl', catalogKey: 'custom:my-milk' });
        assert.equal(res.catalog_key, 'custom:my-milk');
        assert.equal(res.category, 'tiefkuehl');
    });
});
