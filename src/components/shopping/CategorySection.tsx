import { categoryLabel, formatAmount } from '@/data/shoppingCatalog';
import { categoryIcon, itemIcon } from './categoryIcons';
import { ShoppingTile } from './ShoppingTile';
import type { ShoppingItem } from '@/lib/api';

interface CategorySectionProps {
    categoryId: string;
    items: ShoppingItem[];
    onBuy: (item: ShoppingItem) => void;
    onEdit?: (item: ShoppingItem) => void;
    busyId?: string | null;
}

/** One auto-sorted supermarket aisle group ("Obst & Gemüse", "Milch, Eier & Käse", …). */
export function CategorySection({ categoryId, items, onBuy, onEdit, busyId }: CategorySectionProps) {
    const HeaderIcon = categoryIcon(categoryId);

    return (
        <section>
            <div className="mb-2 flex items-center gap-1.5">
                <HeaderIcon className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                <h3 className="text-sm font-semibold text-foreground">{categoryLabel(categoryId)}</h3>
                <span className="ml-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {items.length}
                </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
                {items.map(item => (
                    <ShoppingTile
                        key={item.id}
                        icon={itemIcon(item.catalog_key, item.category, item.name)}
                        label={item.name}
                        sub={formatAmount(item)}
                        tone="open"
                        disabled={busyId === item.id}
                        onClick={() => onBuy(item)}
                        onEdit={onEdit ? () => onEdit(item) : undefined}
                    />
                ))}
            </div>
        </section>
    );
}
