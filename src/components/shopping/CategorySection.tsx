import { categoryLabel, formatAmount } from '@/data/shoppingCatalog';
import { categoryIcon } from './categoryIcons';
import { ShoppingTile } from './ShoppingTile';
import type { ShoppingItem } from '@/lib/api';

interface CategorySectionProps {
    categoryId: string;
    items: ShoppingItem[];
    onBuy: (item: ShoppingItem) => void;
    busyId?: string | null;
}

/** One auto-sorted group ("Obst & Gemüse", "Milch & Käse", …). */
export function CategorySection({ categoryId, items, onBuy, busyId }: CategorySectionProps) {
    return (
        <section>
            <h3 className="mb-2 text-sm font-semibold text-foreground">{categoryLabel(categoryId)}</h3>
            <div className="grid grid-cols-3 gap-2">
                {items.map(item => (
                    <ShoppingTile
                        key={item.id}
                        icon={categoryIcon(item.category)}
                        label={item.name}
                        sub={formatAmount(item)}
                        tone="open"
                        disabled={busyId === item.id}
                        onClick={() => onBuy(item)}
                    />
                ))}
            </div>
        </section>
    );
}
