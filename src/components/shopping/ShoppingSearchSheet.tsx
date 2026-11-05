import { useMemo, useState } from 'react';
import { Loader2, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import {
    addShoppingItem,
    type ShoppingItem,
    type ShoppingListSummary,
} from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import {
    getCatalogItem,
    getPairings,
    searchCatalog,
} from '@/data/shoppingCatalog';
import { categoryIcon } from './categoryIcons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const QUICK_AMOUNTS = ['1', '2', '3', '4'];

interface ShoppingSearchSheetProps {
    list: ShoppingListSummary;
    openItems: ShoppingItem[];
    boughtItems: ShoppingItem[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onAdded: () => void;
}

export function ShoppingSearchSheet({ list, openItems, boughtItems, open, onOpenChange, onAdded }: ShoppingSearchSheetProps) {
    const { user } = useAuth();
    const [query, setQuery] = useState('');
    const [selectedKey, setSelectedKey] = useState<string | null>(null);
    const [selectedName, setSelectedName] = useState('');
    const [amount, setAmount] = useState('1');
    const [customAmount, setCustomAmount] = useState('');
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);

    const exclude = useMemo(() => new Set(openItems.map(item => item.catalog_key)), [openItems]);
    const results = useMemo(() => searchCatalog(query, exclude), [query, exclude]);

    const selectedEntry = selectedKey ? getCatalogItem(selectedKey) : undefined;
    const pairings = useMemo(
        () => (selectedKey ? getPairings(selectedKey, exclude) : []),
        [selectedKey, exclude],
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
        setAmount('1');
        setCustomAmount('');
        setNote('');
    };

    const handleSelect = (key: string, name: string) => {
        setSelectedKey(key);
        setSelectedName(name);
        setAmount('1');
        setCustomAmount('');
        setNote('');
    };

    const handleAdd = async () => {
        if (!selectedKey || !user) return;
        setSaving(true);
        try {
            const entry = getCatalogItem(selectedKey);
            const qty = Number(customAmount.trim() || amount);
            await addShoppingItem(list.id, user.id, {
                catalog_key: selectedKey,
                name: selectedName || entry?.name || query.trim(),
                quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
                unit: entry?.units?.[0] && customAmount.trim() ? customAmountUnit(entry.units[0]) : (entry?.units?.[0] ?? ''),
                note: note.trim(),
                category: entry?.category ?? 'sonstiges',
            });
            toast.success(`${selectedName || 'Artikel'} hinzugefügt`);
            resetSelection();
            setQuery('');
            onAdded();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Hinzufügen fehlgeschlagen');
        } finally {
            setSaving(false);
        }
    };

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
                        placeholder="Ich brauche …"
                        className="h-11 rounded-xl pl-9"
                        autoFocus
                    />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                    {results.map(result => {
                        const Icon = result.entry ? categoryIcon(result.entry.category) : Plus;
                        const isSelected = selectedKey === result.key;
                        return (
                            <button
                                key={result.key}
                                type="button"
                                onClick={() => handleSelect(result.key, result.name)}
                                className={cn(
                                    'flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-white transition-transform active:scale-95',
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
                            </button>
                        );
                    })}
                </div>

                {selectedKey && pairings.length > 0 && (
                    <div className="mt-4">
                        <div className="mb-1.5 text-xs font-medium text-muted-foreground">
                            Das passt zu „{selectedName}":
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {pairings.map(pair => (
                                <button
                                    key={pair.key}
                                    type="button"
                                    onClick={() => handleSelect(pair.key, pair.name)}
                                    className="rounded-full bg-[#6FA795] px-3 py-1.5 text-xs font-medium text-white transition-transform active:scale-95"
                                >
                                    + {pair.name}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {selectedKey && (
                    <div className="mt-4 rounded-xl border border-border p-3">
                        <div className="mb-2 text-sm font-semibold">Details für „{selectedName}"</div>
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
                                placeholder="500g / 1kg …"
                                className="h-8 w-28 text-sm"
                                inputMode="decimal"
                            />
                        </div>
                        <Input
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            placeholder="Notiz, z. B. Bio, Vollkorn … (optional)"
                            className="mt-2 h-9 text-sm"
                            maxLength={60}
                        />
                        <Button className="mt-3 w-full bg-[#E85D66] hover:bg-[#E85D66]/90" onClick={handleAdd} disabled={saving}>
                            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Auf die Liste
                        </Button>
                    </div>
                )}

                {recent.length > 0 && (
                    <div className="mt-4">
                        <div className="mb-1.5 text-xs font-medium text-muted-foreground">Zuletzt verwendet</div>
                        <div className="grid grid-cols-3 gap-2">
                            {recent.map(item => (
                                <button
                                    key={item.catalog_key}
                                    type="button"
                                    onClick={() => handleSelect(item.catalog_key, item.name)}
                                    className="flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-xl bg-[#6FA795]/70 px-2 py-2 text-white transition-transform active:scale-95"
                                >
                                    <span className="w-full truncate text-center text-xs font-semibold">{item.name}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </SheetContent>
        </Sheet>
    );
}

/** Keep the stored unit simple: custom "500g" input stores amount 500 + base unit. */
function customAmountUnit(baseUnit: string): string {
    return baseUnit;
}
