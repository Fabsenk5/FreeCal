import { useMemo, useState } from 'react';
import { Home, Loader2, Minus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
    movePantryToList,
    type PantryItem,
    type ShoppingListSummary,
} from '@/lib/api';
import { usePantryMutations } from '@/hooks/useShopping';
import { useAuth } from '@/contexts/AuthContext';
import { groupItemsByCategory } from '@/data/shoppingCatalog';
import { categoryIcon, itemIcon } from './categoryIcons';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

interface PantryViewProps {
    pantry: PantryItem[];
    loading: boolean;
    lists: ShoppingListSummary[];
    onChanged: () => void;
}

function formatQty(quantity: number): string {
    const n = Number(quantity);
    return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function PantryView({ pantry, loading, lists, onChanged }: PantryViewProps) {
    const { user } = useAuth();
    const { consumeMutation, incrementMutation } = usePantryMutations();
    const [busyId, setBusyId] = useState<string | null>(null);

    const grouped = useMemo(
        () => groupItemsByCategory(pantry, 'lebensmittel'),
        [pantry],
    );

    const run = async (id: string, action: () => Promise<void>, success: string) => {
        setBusyId(id);
        try {
            await action();
            toast.success(success);
            onChanged();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Aktion fehlgeschlagen');
        } finally {
            setBusyId(null);
        }
    };

    const handleConsumeOne = (item: PantryItem) =>
        consumeMutation.mutate({ item, amount: 1 });

    const handleRemoveAll = (item: PantryItem) =>
        consumeMutation.mutate({ item });

    const handleIncrement = (item: PantryItem) =>
        incrementMutation.mutate(item);

    const handleMoveToList = (item: PantryItem, listId: string) => {
        if (!user) return;
        void run(`move-${item.id}`, () => movePantryToList(item, listId, user.id), `${item.name} auf die Liste gesetzt`);
    };

    if (loading) {
        return (
            <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-28 rounded-xl" />
                ))}
            </div>
        );
    }

    if (pantry.length === 0) {
        return (
            <div className="flex h-[50vh] flex-col items-center justify-center gap-3 px-6 text-center">
                <Home className="h-12 w-12 text-muted-foreground/30" />
                <h3 className="font-medium">Vorrat ist leer</h3>
                <p className="text-sm text-muted-foreground">
                    Hake Artikel auf einer Liste mit „Vorrat Zuhause" ab — sie landen automatisch hier. Unterwegs siehst
                    du so immer, was noch zuhause ist.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {grouped.map(({ category, items }) => {
                const HeaderIcon = categoryIcon(category.id);
                return (
                <section key={category.id}>
                    <div className="mb-2 flex items-center gap-1.5">
                        <HeaderIcon className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                        <h3 className="text-sm font-semibold text-foreground">{category.label}</h3>
                        <span className="ml-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {items.length}
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        {items.map(item => {
                            const Icon = itemIcon(item.catalog_key, item.category, item.name);
                            const busy = busyId === `consume-${item.id}` || busyId === `move-${item.id}`;
                            return (
                                <div key={item.id} className="rounded-xl bg-[#6FA795] p-2.5 text-white">
                                    <button
                                        type="button"
                                        onClick={() => handleConsumeOne(item)}
                                        disabled={busy}
                                        title="1 verbrauchen (antippen)"
                                        className="flex w-full flex-col items-center gap-0.5 active:scale-95"
                                    >
                                        <Icon className="h-6 w-6" strokeWidth={1.5} />
                                        <span className="w-full truncate text-center text-[13px] font-semibold leading-tight">
                                            {item.name}
                                        </span>
                                        <span className="text-[11px] text-white/85">
                                            {formatQty(item.quantity)} {item.unit}
                                            {item.owner_name ? ` · ${item.owner_name}` : ''}
                                        </span>
                                    </button>
                                    <div className="mt-1.5 flex items-center justify-between gap-1">
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                aria-label="1 verbrauchen"
                                                disabled={busy}
                                                onClick={() => handleConsumeOne(item)}
                                                className="flex h-7 w-7 items-center justify-center rounded-full bg-black/20 active:scale-90"
                                            >
                                                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Minus className="h-3.5 w-3.5" />}
                                            </button>
                                            <button
                                                type="button"
                                                aria-label="Menge erhöhen"
                                                disabled={busy}
                                                onClick={() => handleIncrement(item)}
                                                className="flex h-7 w-7 items-center justify-center rounded-full bg-black/20 active:scale-90"
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label="Ganz entfernen"
                                                disabled={busy}
                                                onClick={() => handleRemoveAll(item)}
                                                className="flex h-7 w-7 items-center justify-center rounded-full bg-black/20 active:scale-90"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                        <Select disabled={busy} onValueChange={listId => handleMoveToList(item, listId)}>
                                            <SelectTrigger
                                                aria-label="Zurück auf die Liste"
                                                className="h-7 w-9 border-white/30 bg-black/20 px-1 text-white [&>svg]:mx-auto"
                                            >
                                                <RotateCcw className="h-3.5 w-3.5" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {lists.map(list => (
                                                    <SelectItem key={list.id} value={list.id}>
                                                        {list.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
                );
            })}
            <p className="pb-2 text-center text-xs text-muted-foreground">
                Antippen = 1 verbrauchen · −/+ = Menge · Papierkorb = alles raus · ↩ = zurück auf die Liste
            </p>
        </div>
    );
}
