import { useEffect, useMemo, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import type { ShoppingItem } from '@/lib/api';
import {
    getOrderedCategories,
    resolveCatalogMatch,
    resolveEffectiveCategory,
    type ShoppingCategoryId,
    type ShoppingListTemplate,
} from '@/data/shoppingCatalog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const QUICK_AMOUNTS = ['1', '2', '3', '4'];

interface EditShoppingItemDialogProps {
    item: ShoppingItem | null;
    template: ShoppingListTemplate;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSave: (updates: {
        name: string;
        quantity: number;
        unit: string;
        note: string;
        category: ShoppingCategoryId;
    }) => void;
    onDelete: () => void;
    saving?: boolean;
}

export function EditShoppingItemDialog({
    item,
    template,
    open,
    onOpenChange,
    onSave,
    onDelete,
    saving = false,
}: EditShoppingItemDialogProps) {
    const [name, setName] = useState('');
    const [quantity, setQuantity] = useState('1');
    const [unit, setUnit] = useState('');
    const [note, setNote] = useState('');
    const [category, setCategory] = useState<ShoppingCategoryId>('sonstiges');

    const orderedCategories = useMemo(() => getOrderedCategories(template), [template]);
    const unitOptions = useMemo(
        () => (item ? (resolveCatalogMatch(item.catalog_key, name || item.name)?.units ?? []) : []),
        [item, name],
    );

    useEffect(() => {
        if (!item || !open) return;
        setName(item.name);
        setQuantity(String(Number(item.quantity) || 1));
        setUnit(item.unit || '');
        setNote(item.note || '');
        setCategory(resolveEffectiveCategory(item));
    }, [item, open]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!item) return;
        const trimmedName = name.trim();
        if (!trimmedName) return;
        const parsedQty = Number(quantity.replace(',', '.'));
        onSave({
            name: trimmedName,
            quantity: Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1,
            unit: unit.trim(),
            note: note.trim(),
            category,
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[92%] rounded-2xl">
                <DialogHeader>
                    <DialogTitle>Artikel bearbeiten</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-3">
                    <div className="space-y-1.5">
                        <Label htmlFor="edit-item-name" className="text-xs">Name</Label>
                        <Input
                            id="edit-item-name"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="Artikelname"
                            required
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label className="text-xs">Menge</Label>
                        <div className="flex flex-wrap gap-1.5">
                            {QUICK_AMOUNTS.map(q => (
                                <button
                                    key={q}
                                    type="button"
                                    onClick={() => setQuantity(q)}
                                    className={cn(
                                        'rounded-lg px-3 py-1.5 text-sm font-medium',
                                        quantity === q
                                            ? 'bg-primary text-primary-foreground'
                                            : 'bg-muted text-foreground',
                                    )}
                                >
                                    {q}
                                </button>
                            ))}
                            <Input
                                value={quantity}
                                onChange={e => setQuantity(e.target.value.replace(/[^0-9.,]/g, ''))}
                                className="h-8 w-24 text-sm"
                                inputMode="decimal"
                                aria-label="Eigene Menge"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="edit-item-unit" className="text-xs">Einheit</Label>
                        {unitOptions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pb-1">
                                {unitOptions.map(u => (
                                    <button
                                        key={u}
                                        type="button"
                                        onClick={() => setUnit(prev => (prev === u ? '' : u))}
                                        className={cn(
                                            'rounded-full px-2.5 py-1 text-xs font-medium',
                                            unit === u
                                                ? 'bg-primary/15 text-primary ring-1 ring-primary/40'
                                                : 'bg-muted text-muted-foreground',
                                        )}
                                    >
                                        {u}
                                    </button>
                                ))}
                            </div>
                        )}
                        <Input
                            id="edit-item-unit"
                            value={unit}
                            onChange={e => setUnit(e.target.value)}
                            placeholder="z. B. Stk, g, Pack …"
                            maxLength={20}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label className="text-xs">Kategorie</Label>
                        <Select
                            value={category}
                            onValueChange={v => setCategory(v as ShoppingCategoryId)}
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
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="edit-item-note" className="text-xs">Notiz</Label>
                        <Input
                            id="edit-item-note"
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            placeholder="z. B. Bio, Vollkorn … (optional)"
                            maxLength={60}
                        />
                    </div>

                    <DialogFooter className="flex flex-row items-center justify-between gap-2 pt-2">
                        <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={saving}
                            onClick={onDelete}
                        >
                            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                            Löschen
                        </Button>
                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => onOpenChange(false)}
                            >
                                Abbrechen
                            </Button>
                            <Button type="submit" size="sm" disabled={saving || !name.trim()}>
                                {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                                Speichern
                            </Button>
                        </div>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
