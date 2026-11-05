import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface ShoppingTileProps {
    icon: LucideIcon;
    label: string;
    /** Small second line: "2 x 500g", "Milch", … */
    sub?: string;
    /** 'open' = coral red (to buy), 'muted' = teal (history / pantry). */
    tone?: 'open' | 'muted';
    onClick?: () => void;
    disabled?: boolean;
}

/**
 * Bring!-style article tile: rounded, big line icon, centered label.
 * Colors are fixed in both themes — like Bring!, which looks the same
 * in light and dark mode.
 */
export function ShoppingTile({ icon: Icon, label, sub, tone = 'open', onClick, disabled }: ShoppingTileProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className={cn(
                'flex min-h-[92px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-3 text-white transition-transform active:scale-95',
                tone === 'open' ? 'bg-[#E85D66]' : 'bg-[#6FA795]',
                disabled && 'opacity-60',
            )}
        >
            <Icon className="h-7 w-7" strokeWidth={1.5} />
            <span className="w-full truncate text-center text-[13px] font-semibold leading-tight">{label}</span>
            {sub && <span className="w-full truncate text-center text-[11px] leading-tight text-white/85">{sub}</span>}
        </button>
    );
}
