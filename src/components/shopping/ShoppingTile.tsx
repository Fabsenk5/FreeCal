import { useRef } from 'react';
import { Pencil, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const LONG_PRESS_MS = 500;

interface ShoppingTileProps {
    icon: LucideIcon;
    label: string;
    /** Small second line: "2 x 500g", "Milch", … */
    sub?: string;
    /** 'open' = coral red (to buy), 'muted' = teal (history / pantry). */
    tone?: 'open' | 'muted';
    onClick?: () => void;
    onEdit?: () => void;
    disabled?: boolean;
}

/**
 * Bring!-style article tile: rounded, big line icon, centered label.
 * Colors are fixed in both themes — like Bring!, which looks the same
 * in light and dark mode.
 */
export function ShoppingTile({
    icon: Icon,
    label,
    sub,
    tone = 'open',
    onClick,
    onEdit,
    disabled,
}: ShoppingTileProps) {
    const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const longPressFiredRef = useRef(false);

    const clearPressTimer = () => {
        if (pressTimerRef.current) {
            clearTimeout(pressTimerRef.current);
            pressTimerRef.current = null;
        }
    };

    const handlePointerDown = () => {
        if (!onEdit || tone !== 'open' || disabled) return;
        longPressFiredRef.current = false;
        clearPressTimer();
        pressTimerRef.current = setTimeout(() => {
            pressTimerRef.current = null;
            longPressFiredRef.current = true;
            onEdit();
        }, LONG_PRESS_MS);
    };

    const handleClick = () => {
        if (longPressFiredRef.current) {
            longPressFiredRef.current = false;
            return;
        }
        onClick?.();
    };

    return (
        <div className="relative">
            <button
                type="button"
                onClick={handleClick}
                onPointerDown={handlePointerDown}
                onPointerUp={clearPressTimer}
                onPointerLeave={clearPressTimer}
                onPointerCancel={clearPressTimer}
                onContextMenu={onEdit && tone === 'open' ? e => e.preventDefault() : undefined}
                disabled={disabled}
                className={cn(
                    'flex min-h-[92px] w-full flex-col items-center justify-center gap-1 rounded-xl px-2 py-3 text-white transition-transform active:scale-95',
                    tone === 'open' ? 'bg-[#E85D66]' : 'bg-[#6FA795]',
                    disabled && 'opacity-60',
                )}
            >
                <Icon className="h-7 w-7" strokeWidth={1.5} />
                <span className="w-full truncate text-center text-[13px] font-semibold leading-tight">{label}</span>
                {sub && <span className="w-full truncate text-center text-[11px] leading-tight text-white/85">{sub}</span>}
            </button>
            {onEdit && tone === 'open' && !disabled && (
                <button
                    type="button"
                    aria-label={`"${label}" bearbeiten`}
                    onClick={e => {
                        e.stopPropagation();
                        clearPressTimer();
                        onEdit();
                    }}
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/20 text-white/90 transition-colors hover:bg-black/35 active:scale-90"
                >
                    <Pencil className="h-3 w-3" strokeWidth={2} />
                </button>
            )}
        </div>
    );
}
