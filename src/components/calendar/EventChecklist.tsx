import { useState } from 'react';
import { useEventChecklist } from '@/hooks/useEventDetails';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Trash } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

export function EventChecklist({ eventId }: { eventId: string }) {
    const { items, loading, loadError, refetch, addItem, toggleItem, deleteItem, isSubmitting } = useEventChecklist(eventId);
    const [newItem, setNewItem] = useState('');

    const handleAddItem = async () => {
        if (!newItem.trim() || isSubmitting) return;
        const text = newItem;
        setNewItem('');
        try {
            await addItem(text);
        } catch {
            // Keep the typed text so the user can retry without retyping.
            setNewItem(text);
        }
    };

    if (loading) return <Loader2 className="w-5 h-5 animate-spin mx-auto my-8 text-muted-foreground" />;

    if (loadError) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[220px] gap-3">
                <p className="text-sm text-muted-foreground">Checkliste konnte nicht geladen werden.</p>
                <Button variant="outline" size="sm" onClick={() => void refetch()}>Erneut versuchen</Button>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-[220px] max-h-[48dvh]">
            <ScrollArea className="flex-1 pr-2">
                <div className="space-y-2 min-w-0">
                    {items.map(item => (
                        <div key={item.id} className="flex items-start gap-2.5 group rounded-lg px-2 py-1.5 hover:bg-muted/50 min-w-0">
                            <Checkbox
                                className="mt-0.5 shrink-0"
                                checked={item.isCompleted}
                                onCheckedChange={(checked) => toggleItem({ id: item.id, isCompleted: Boolean(checked) })}
                            />
                            <span
                                className={`flex-1 min-w-0 text-sm leading-relaxed break-words [overflow-wrap:anywhere] select-text ${
                                    item.isCompleted ? 'line-through text-muted-foreground' : 'text-foreground'
                                }`}
                            >
                                {item.title}
                            </span>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Eintrag löschen"
                                className="h-7 w-7 shrink-0 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                                onClick={() => deleteItem(item.id)}
                            >
                                <Trash className="w-3.5 h-3.5 text-destructive" />
                            </Button>
                        </div>
                    ))}
                    {items.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-8">Noch keine Einträge.</p>
                    )}
                </div>
            </ScrollArea>
            <div className="flex gap-2 mt-4 pt-3 border-t border-border/60 shrink-0">
                <Input
                    value={newItem}
                    onChange={e => setNewItem(e.target.value)}
                    placeholder="Punkt hinzufügen…"
                    className="min-w-0"
                    onKeyDown={e => e.key === 'Enter' && void handleAddItem()}
                />
                <Button className="shrink-0" onClick={() => void handleAddItem()} disabled={isSubmitting || !newItem.trim()}>
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Hinzufügen'}
                </Button>
            </div>
        </div>
    );
}
