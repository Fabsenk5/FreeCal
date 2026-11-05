import { ChevronRight } from 'lucide-react';
import type { ShoppingListSummary } from '@/lib/api';
import { InitialAvatar } from '@/components/moodboards/InitialAvatar';
import { Badge } from '@/components/ui/badge';

interface ShoppingListCardProps {
    list: ShoppingListSummary;
    onOpen: (list: ShoppingListSummary) => void;
}

/** Bring!-style list card: colored header, article badge, member avatars. */
export function ShoppingListCard({ list, onOpen }: ShoppingListCardProps) {
    return (
        <button
            type="button"
            onClick={() => onOpen(list)}
            className="w-full overflow-hidden rounded-2xl text-left shadow-sm transition-transform active:scale-[0.98]"
            style={{ backgroundColor: list.color }}
        >
            <div className="flex items-center justify-between gap-2 p-4 text-white">
                <div className="min-w-0">
                    <div className="truncate text-lg font-bold leading-tight">{list.name}</div>
                    <Badge className="mt-1 bg-black/25 text-white hover:bg-black/25">
                        {list.open_count} {list.open_count === 1 ? 'Artikel' : 'Artikel'}
                    </Badge>
                    {list.track_to_pantry && (
                        <div className="mt-1 text-[11px] text-white/85">→ Vorrat Zuhause</div>
                    )}
                </div>
                <ChevronRight className="h-6 w-6 shrink-0 text-white/80" />
            </div>
            {(list.members.length > 0 || !list.is_owner) && (
                <div className="flex items-center gap-1.5 bg-black/15 px-4 py-2">
                    {!list.is_owner && (
                        <span className="mr-1 text-[11px] font-medium text-white/90">von {list.owner_name}</span>
                    )}
                    <div className="flex -space-x-1.5">
                        {list.members.slice(0, 4).map(member => (
                            <InitialAvatar
                                key={member.user_id}
                                name={member.display_name}
                                color={member.calendar_color}
                            />
                        ))}
                    </div>
                </div>
            )}
        </button>
    );
}
