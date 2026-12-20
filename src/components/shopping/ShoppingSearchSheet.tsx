import { useMemo, useState } from 'react';
import { Home, Loader2, Pencil, Plus, Search, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import {
    type PantryItem,
    type ShoppingItem,
    type ShoppingListSummary,
} from '@/lib/api';
import { useAddShoppingItem } from '@/hooks/useShopping';
import { useAuth } from '@/contexts/AuthContext';
import {
    getCatalogByCategory,
    getCatalogItem,
    getOrderedCategories,
    getPairings,
    getStarterSuggestions,
    inferCategoryForText,
    resolveCatalogMatch,
    searchCatalog,
    type ShoppingCategoryId,
} from '@/data/shoppingCatalog';
import { categoryIcon, hasSpecificItemIcon, itemIcon } from './categoryIcons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const QUICK_AMOUNTS = ['1', '2', '3', '4'];

interface ShoppingSearchSheetProps {
    list: ShoppingListSummary;
    openItems: ShoppingItem[];
    boughtItems: ShoppingItem[];
    pantry?: PantryItem[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onAdded: () => void;
}

function formatPantryQty(quantity: number, unit: string): string {
    const n = Number(quantity);
    const qtyStr = Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
    return unit ? `${qtyStr} ${unit}` : qtyStr;
}

export function ShoppingSearchSheet({
    list,
    openItems,
    boughtItems,
    pantry = [],
    open,
    onOpenChange,
}: ShoppingSearchSheetProps) {
    const { user } = useAuth();
    const addItemMutation = useAddShoppingItem(list.id);
    const [query, setQuery] = useState('');
    const [activeCategory, setActiveCategory] = useState<'popular' | ShoppingCategoryId>('popular');
    const [selectedKey, setSelectedKey] = useState<string | null>(null);
    const [selectedName, setSelectedName] = useState('');
    const [selectedIsCustom, setSelectedIsCustom] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<ShoppingCategoryId>('sonstiges');
    const [amount, setAmount] = useState('1');
    const [customAmount, setCustomAmount] = useState('');
    const [selectedUnit, setSelectedUnit] = useState('');
    const [note, setNote] = useState('');
    const [lastAdded, setLastAdded] = useState<{ key: string; name: string } | null>(null);
    const saving = addItemMutation.isPending;

    const orderedCategories = useMemo(() => getOrderedCategories(list.template), [list.template]);
    const exclude = useMemo(() => new Set(openItems.map(item => item.catalog_key)), [openItems]);

    // Map catalog keys (and resolved matches) to current household pantry stock.
    const pantryByKey = useMemo(() => {
        const map = new Map<string, { quantity: number; unit: string }>();
        for (const p of pantry) {
            const qty = Number(p.quantity);
            if (!(qty > 0)) continue;
            const entry = { quantity: qty, unit: p.unit || '' };
            const existing = map.get(p.catalog_key);
            if (existing) {
                map.set(p.catalog_key, { quantity: existing.quantity + qty, unit: existing.unit || entry.unit });
            } else {
                map.set(p.catalog_key, entry);
            }
            const resolved = resolveCatalogMatch(p.catalog_key, p.name);
            if (resolved && resolved.key !== p.catalog_key && !map.has(resolved.key)) {
                map.set(resolved.key, entry);
            }
        }
        return map;
    }, [pantry]);

    const getStockHint = (key: string, name?: string) => {
        const direct = pantryByKey.get(key);
        if (direct) return direct;
        if (name) {
            const resolved = resolveCatalogMatch(key, name);
            if (resolved) return pantryByKey.get(resolved.key);
        }
        return undefined;
    };

    const results = useMemo(() => {
        if (query.trim()) {
            return searchCatalog(query, exclude, { template: list.template });
        }
        if (activeCategory === 'popular') {
            return getStarterSuggestions(list.template, exclude, 15);
        }
        return getCatalogByCategory(activeCategory, exclude);
    }, [query, activeCategory, exclude, list.template]);

    const selectedMatched = useMemo(
        () => (selectedKey ? resolveCatalogMatch(selectedKey, selectedName) : undefined),
        [selectedKey, selectedName],
    );
    const unitOptions = selectedMatched?.units ?? [];

    const pairingAnchor = useMemo(
        () => (selectedKey ? { key: selectedKey, name: selectedName } : lastAdded),
        [selectedKey, selectedName, lastAdded],
    );
    const pairings = useMemo(
        () => (pairingAnchor ? getPairings(pairingAnchor.key, exclude) : []),
        [pairingAnchor, exclude],
    );

    // "Zuletzt verwendet": bought history, most recent first, not on the list.
    const recent = useMemo(() => {
        const seen = new Set<string>();
        return boughtItems
            .slice()
            .sort((a, b) => (b.bought_at || '').localeCompare(a.bought_at || ''))
            .filter(item => {
                if (seen.has(item.catalog_key) || exclude.has(item.catalog_key)) return false;
                seen.add(item.catalog_key);
                return true;
            })
            .slice(0, 9);
    }, [boughtItems, exclude]);

    const resetSelection = () => {
        setSelectedKey(null);
        setSelectedName('');
        setSelectedIsCustom(false);
        setSelectedCategory('sonstiges');
        setAmount('1');
        setCustomAmount('');
        setSelectedUnit('');
        setNote('');
    };

    const handleSelectForDetails = (key: string, name: string, isCustom = false, fallbackCategory?: string) => {
        const entry = getCatalogItem(key);
        const matched = resolveCatalogMatch(key, name);
        const effectiveFallback =
            fallbackCategory && fallbackCategory !== 'sonstiges'
                ? (fallbackCategory as ShoppingCategoryId)
                : undefined;
        setSelectedKey(key);
        setSelectedName(name);
        setSelectedIsCustom(isCustom);
        setSelectedCategory(
            entry?.category ??
                effectiveFallback ??
                matched?.category ??
                inferCategoryForText(name, list.template),
        );
        setAmount('1');
        setCustomAmount('');
        setSelectedUnit(matched?.units?.[0] ?? '');
        setNote('');
    };

    const handleQuickAdd = (key: string, name: string, fallbackCategory?: string) => {
        if (!user) return;
        const entry = getCatalogItem(key);
        const matched = resolveCatalogMatch(key, name);
        const effectiveFallback =
            fallbackCategory && fallbackCategory !== 'sonstiges'
                ? (fallbackCategory as ShoppingCategoryId)
                : undefined;
        const category =
            entry?.category ??
            effectiveFallback ??
            matched?.category ??
            inferCategoryForText(name, list.template);

        addItemMutation.mutate({
            catalog_key: key,
            name,
            quantity: 1,
            unit: matched?.units?.[0] ?? '',
            note: '',
            category,
        });
        setLastAdded({ key, name });
        resetSelection();
        toast.success(`${name} hinzugefügt`);
    };

    const handleAdd = () => {
        if (!selectedKey || !user) return;
        const entry = getCatalogItem(selectedKey);
        const qty = Number(customAmount.trim().replace(',', '.') || amount);
        const itemName = selectedName || entry?.name || query.trim();
        addItemMutation.mutate({
            catalog_key: selectedKey,
            name: itemName,
            quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
            unit: selectedUnit || entry?.units?.[0] || '',
            note: note.trim(),
            category: selectedIsCustom ? selectedCategory : (entry?.category ?? selectedCategory),
        });
        setLastAdded({ key: selectedKey, name: itemName });
        resetSelection();
        setQuery('');
    };

    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key !== 'Enter') return;
        const trimmed = query.trim();
        if (!trimmed || results.length === 0) return;
        e.preventDefault();
        const first = results[0];
        if (first.isCustom) {
            handleQuickAdd(first.key, first.name, inferCategoryForText(first.name, list.template));
            setQuery('');
        } else {
            handleQuickAdd(first.key, first.name, first.entry?.category);
            setQuery('');
        }
    };

    const selectedStockHint = selectedKey ? getStockHint(selectedKey, selectedName) : undefined;

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto rounded-t-3xl">
                <SheetHeader>
                    <SheetTitle>„{list.name}" — Artikel hinzufügen</SheetTitle>
                </SheetHeader>

                <div className="relative mt-3">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        placeholder="Ich brauche … (Tippen = sofort drauf)"
                        className="h-11 rounded-xl pl-9"
                        autoFocus
                    />
                </div>

                {/* Scrollable category filter bar (hidden while typing a search query) */}
                {!query.trim() && (
                    <div className="-mx-6 mt-3 flex gap-1.5 overflow-x-auto px-6 pb-1">
                        <button
                            type="button"
                            onClick={() => setActiveCategory('popular')}
                            className={cn(
                                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                                activeCategory === 'popular'
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Sparkles className="h-3.5 w-3.5" />
                            Beliebt
                        </button>
                        {orderedCategories.map(cat => {
                            const CatIcon = categoryIcon(cat.id);
                            return (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => setActiveCategory(cat.id)}
                                    className={cn(
                                        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                                        activeCategory === cat.id
                                            ? 'bg-primary text-primary-foreground'
                                            : 'bg-muted text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    <CatIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                                    {cat.label}
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className="mt-3 grid grid-cols-3 gap-2">
                    {results.map(result => {
                        const hasCustomIcon = result.isCustom && hasSpecificItemIcon(result.key, result.name);
                        const Icon = result.isCustom && !hasCustomIcon
                            ? Plus
                            : itemIcon(result.key, result.entry?.category, result.name);
                        const isSelected = selectedKey === result.key;
                        const stockHint = getStockHint(result.key, result.name);

                        return (
                            <div key={result.key} className="relative">
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (result.isCustom) {
                                            handleSelectForDetails(result.key, result.name, true, result.entry?.category);
                                        } else {
                                            handleQuickAdd(result.key, result.name, result.entry?.category);
                                        }
                                    }}
                                    className={cn(
                                        'flex min-h-[84px] w-full flex-col items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-white transition-transform active:scale-95',
                                        result.isCustom
                                            ? 'border-2 border-dashed border-muted-foreground/50 bg-transparent text-foreground'
                                            : 'bg-[#6FA795]',
                                        isSelected && !result.isCustom && 'bg-[#E85D66] ring-2 ring-foreground/30',
                                        isSelected && result.isCustom && 'border-primary bg-primary/10',
                                    )}
                                >
                                    <Icon className="h-6 w-6" strokeWidth={1.5} />
                                    <span className="w-full truncate text-center text-xs font-semibold">
                                        {result.isCustom ? `"${result.name}"` : result.name}
                                    </span>
                                    {stockHint && (
                                        <span
                                            className={cn(
                                                'inline-flex max-w-full items-center gap-0.5 truncate rounded-full px-1.5 py-0.5 text-[9px] font-medium leading-none',
                                                result.isCustom
                                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                                    : 'bg-black/20 text-white/95',
                                            )}
                                        >
                                            <Home className="h-2.5 w-2.5 shrink-0" />
                                            <span className="truncate">{formatPantryQty(stockHint.quantity, stockHint.unit)}</span>
                                        </span>
                                    )}
                                </button>
                                {!result.isCustom ? (
                                    <button
                                        type="button"
                                        aria-label={`Details für "${result.name}"`}
                                        onClick={e => {
                                            e.stopPropagation();
                                            handleSelectForDetails(result.key, result.name, false, result.entry?.category);
                                        }}
                                        className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/20 text-white/90 hover:bg-black/35 active:scale-90"
                                    >
                                        <Pencil className="h-2.5 w-2.5" strokeWidth={2} />
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        aria-label={`"${result.name}" sofort hinzufügen`}
                                        onClick={e => {
                                            e.stopPropagation();
                                            handleQuickAdd(result.key, result.name, inferCategoryForText(result.name, list.template));
                                            setQuery('');
                                        }}
                                        className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-primary hover:bg-primary/25 active:scale-90"
                                    >
                                        <Plus className="h-3 w-3" strokeWidth={2.25} />
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>

                {pairingAnchor && pairings.length > 0 && (
                    <div className="mt-4">
                        <div className="mb-1.5 text-xs font-medium text-muted-foreground">
                            Das passt zu „{pairingAnchor.name}":
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {pairings.map(pair => {
                                const PairIcon = itemIcon(pair.key, pair.category, pair.name);
                                return (
                                    <button
                                        key={pair.key}
                                        type="button"
                                        onClick={() => handleQuickAdd(pair.key, pair.name, pair.category)}
                                        className="inline-flex items-center gap-1 rounded-full bg-[#6FA795] px-3 py-1.5 text-xs font-medium text-white transition-transform active:scale-95"
                                    >
                                        <PairIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                                        {pair.name}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {selectedKey && (
                    <div className="mt-4 space-y-2 rounded-xl border border-border p-3">
                        <div className="flex items-center justify-between gap-2">
                            <div className="text-sm font-semibold">Details für „{selectedName}"</div>
                            {selectedStockHint && (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                    <Home className="h-3 w-3" />
                                    Noch {formatPantryQty(selectedStockHint.quantity, selectedStockHint.unit)} zuhause
                                </span>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {QUICK_AMOUNTS.map(q => (
                                <button
                                    key={q}
                                    type="button"
                                    onClick={() => { setAmount(q); setCustomAmount(''); }}
                                    className={cn(
                                        'rounded-lg px-3 py-1.5 text-sm font-medium',
                                        amount === q && !customAmount
                                            ? 'bg-primary text-primary-foreground'
                                            : 'bg-muted text-foreground',
                                    )}
                                >
                                    {q}
                                </button>
                            ))}
                            <Input
                                value={customAmount}
                                onChange={e => setCustomAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                                placeholder="Menge …"
                                className="h-8 w-24 text-sm"
                                inputMode="decimal"
                            />
                        </div>

                        {unitOptions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                                {unitOptions.map(u => (
                                    <button
                                        key={u}
                                        type="button"
                                        onClick={() => setSelectedUnit(prev => (prev === u ? '' : u))}
                                        className={cn(
                                            'rounded-full px-2.5 py-1 text-xs font-medium',
                                            selectedUnit === u
                                                ? 'bg-primary/15 text-primary ring-1 ring-primary/40'
                                                : 'bg-muted text-muted-foreground',
                                        )}
                                    >
                                        {u}
                                    </button>
                                ))}
                            </div>
                        )}

                        {selectedIsCustom && (
                            <Select
                                value={selectedCategory}
                                onValueChange={v => setSelectedCategory(v as ShoppingCategoryId)}
                            >
                                <SelectTrigger className="h-9 text-sm">
                                    <SelectValue placeholder="Kategorie wählen" />
                                </SelectTrigger>
                                <SelectContent>
                                    {orderedCategories.map(cat => (
                                        <SelectItem key={cat.id} value={cat.id}>
                                            {cat.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}

                        <Input
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            placeholder="Notiz, z. B. Bio, Vollkorn … (optional)"
                            className="h-9 text-sm"
                            maxLength={60}
                        />
                        <Button className="w-full bg-[#E85D66] hover:bg-[#E85D66]/90" onClick={handleAdd} disabled={saving}>
                            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Auf die Liste
                        </Button>
                    </div>
                )}

                {recent.length > 0 && (
                    <div className="mt-4">
                        <div className="mb-1.5 text-xs font-medium text-muted-foreground">Zuletzt verwendet</div>
                        <div className="grid grid-cols-3 gap-2">
                            {recent.map(item => {
                                const RecentIcon = itemIcon(item.catalog_key, item.category, item.name);
                                const stockHint = getStockHint(item.catalog_key, item.name);
                                return (
                                    <div key={item.catalog_key} className="relative">
                                        <button
                                            type="button"
                                            onClick={() => handleQuickAdd(item.catalog_key, item.name, item.category)}
                                            className="flex min-h-[72px] w-full flex-col items-center justify-center gap-1 rounded-xl bg-[#6FA795]/70 px-2 py-2 text-white transition-transform active:scale-95"
                                        >
                                            <RecentIcon className="h-5 w-5" strokeWidth={1.5} />
                                            <span className="w-full truncate text-center text-xs font-semibold">{item.name}</span>
                                            {stockHint && (
                                                <span className="inline-flex max-w-full items-center gap-0.5 truncate rounded-full bg-black/20 px-1.5 py-0.5 text-[9px] font-medium leading-none">
                                                    <Home className="h-2.5 w-2.5 shrink-0" />
                                                    <span className="truncate">{formatPantryQty(stockHint.quantity, stockHint.unit)}</span>
                                                </span>
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={`Details für "${item.name}"`}
                                            onClick={e => {
                                                e.stopPropagation();
                                                handleSelectForDetails(
                                                    item.catalog_key,
                                                    item.name,
                                                    item.catalog_key.startsWith('custom:'),
                                                    item.category,
                                                );
                                            }}
                                            className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/20 text-white/90 hover:bg-black/35 active:scale-90"
                                        >
                                            <Pencil className="h-2.5 w-2.5" strokeWidth={2} />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </SheetContent>
        </Sheet>
    );
}
