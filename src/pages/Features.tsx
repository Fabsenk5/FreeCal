import { Suspense, lazy, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, LayoutGrid, Loader2, Sparkles } from 'lucide-react';
import { MobileHeader } from '@/components/calendar/MobileHeader';
import { Badge } from '@/components/ui/badge';
import { useMoodBoards } from '@/hooks/useMoodBoards';

const FreeTimeFinderV2 = lazy(() => import('./FreeTimeFinderV2').then(m => ({ default: m.FreeTimeFinderV2 })));
const MoodBoards = lazy(() => import('./MoodBoards'));

type FeatureSubTab = 'menu' | 'freetime' | 'boards';

/**
 * Features hub tab ("Mehr"): hosts Free Time Finder, MoodBoards (with live
 * count badge) and the Feature Wishlist so the bottom nav stays clean and
 * the Calendar header remains uncluttered on small screens.
 */
export function Features() {
    const navigate = useNavigate();
    const [sub, setSub] = useState<FeatureSubTab>('menu');
    const { boards } = useMoodBoards();

    if (sub !== 'menu') {
        return (
            <div className="flex h-[100dvh] flex-col bg-background">
                <MobileHeader
                    title={sub === 'freetime' ? 'Free Time' : 'Boards'}
                    showBack
                    onBack={() => setSub('menu')}
                />
                <div className="min-h-0 flex-1">
                    <Suspense
                        fallback={
                            <div className="flex h-full items-center justify-center">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            </div>
                        }
                    >
                        {sub === 'freetime' ? <FreeTimeFinderV2 /> : <MoodBoards />}
                    </Suspense>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-[100dvh] flex-col bg-background">
            <MobileHeader title="Mehr" />
            <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-24 pt-3">
                <button
                    type="button"
                    onClick={() => setSub('freetime')}
                    className="flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition-transform active:scale-[0.98]"
                >
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Clock className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block font-semibold">Free Time Finder</span>
                        <span className="block truncate text-sm text-muted-foreground">
                            Gemeinsam freie Zeit finden
                        </span>
                    </span>
                    <ArrowLeft className="h-5 w-5 rotate-180 text-muted-foreground" />
                </button>
                <button
                    type="button"
                    onClick={() => setSub('boards')}
                    className="flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition-transform active:scale-[0.98]"
                >
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <LayoutGrid className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 font-semibold">
                            Boards
                            {boards.length > 0 && (
                                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                                    {boards.length}
                                </Badge>
                            )}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">
                            Shopping-, Interior- &amp; Outfit-Ideen teilen
                        </span>
                    </span>
                    <ArrowLeft className="h-5 w-5 rotate-180 text-muted-foreground" />
                </button>
                <button
                    type="button"
                    onClick={() => navigate('/feature-wishlist')}
                    className="flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition-transform active:scale-[0.98]"
                >
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 text-indigo-400">
                        <Sparkles className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block font-semibold">Feature-Wunschliste</span>
                        <span className="block truncate text-sm text-muted-foreground">
                            Ideen vorschlagen &amp; abstimmen
                        </span>
                    </span>
                    <ArrowLeft className="h-5 w-5 rotate-180 text-muted-foreground" />
                </button>
            </div>
        </div>
    );
}

export default Features;
