import {
    Apple,
    Beef,
    Cookie,
    CupSoda,
    Fish,
    HeartPulse,
    Milk,
    ShoppingBag,
    Snowflake,
    SprayCan,
    Wheat,
    Croissant,
    type LucideIcon,
} from 'lucide-react';
import type { ShoppingCategoryId } from '@/data/shoppingCatalog';

export const CATEGORY_ICONS: Record<ShoppingCategoryId, LucideIcon> = {
    'obst-gemuese': Apple,
    'milch-kaese': Milk,
    'brot-gebaeck': Croissant,
    'fleisch-fisch': Fish,
    getreide: Wheat,
    'snacks-suesses': Cookie,
    getraenke: CupSoda,
    tiefkuehl: Snowflake,
    haushalt: SprayCan,
    pflege: HeartPulse,
    sonstiges: ShoppingBag,
};

export function categoryIcon(id: string): LucideIcon {
    return CATEGORY_ICONS[id as ShoppingCategoryId] ?? ShoppingBag;
}

/** Fallback icon for meat entries (kept separate for future per-item icons). */
export const MEAT_ICON: LucideIcon = Beef;
