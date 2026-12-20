import { useState } from 'react';
import { useEventComments } from '@/hooks/useEventDetails';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2 } from 'lucide-react';

const COMMENT_DATE_DE = new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
});

export function EventComments({ eventId }: { eventId: string }) {
    const { comments, loading, loadError, refetch, addComment, isSubmitting } = useEventComments(eventId);
    const [newComment, setNewComment] = useState('');

    const handleAddComment = async () => {
        if (!newComment.trim() || isSubmitting) return;
        const text = newComment;
        setNewComment('');
        try {
            await addComment(text);
        } catch {
            // Keep the typed text so the user can retry without retyping.
            setNewComment(text);
        }
    };

    if (loading) return <Loader2 className="w-5 h-5 animate-spin mx-auto my-8 text-muted-foreground" />;

    if (loadError) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[220px] gap-3">
                <p className="text-sm text-muted-foreground">Kommentare konnten nicht geladen werden.</p>
                <Button variant="outline" size="sm" onClick={() => void refetch()}>Erneut versuchen</Button>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-[220px] max-h-[48dvh]">
            <ScrollArea className="flex-1 pr-2">
                <div className="space-y-3 min-w-0">
                    {comments.map(comment => (
                        <div key={comment.id} className="bg-muted/60 border border-border/50 p-3 rounded-xl text-sm min-w-0">
                            <div className="flex justify-between items-center gap-2 mb-1 min-w-0">
                                <span className="font-semibold text-xs truncate">
                                    {comment.user?.displayName || 'Jemand'}
                                </span>
                                <span className="text-[11px] text-muted-foreground shrink-0">
                                    {COMMENT_DATE_DE.format(new Date(comment.createdAt))}
                                </span>
                            </div>
                            <p className="leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] select-text">
                                {comment.content}
                            </p>
                        </div>
                    ))}
                    {comments.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-8">
                            Noch keine Kommentare. Schreib die erste Nachricht!
                        </p>
                    )}
                </div>
            </ScrollArea>
            <div className="flex gap-2 mt-4 pt-3 border-t border-border/60 shrink-0">
                <Input
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    placeholder="Kommentar schreiben…"
                    className="min-w-0"
                    onKeyDown={e => e.key === 'Enter' && void handleAddComment()}
                />
                <Button className="shrink-0" onClick={() => void handleAddComment()} disabled={isSubmitting || !newComment.trim()}>
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Senden'}
                </Button>
            </div>
        </div>
    );
}
