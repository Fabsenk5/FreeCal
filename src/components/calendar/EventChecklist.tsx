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

    if (loading) return <Loader2 className="w-4 h-4 animate-spin mx-auto mt-4" />;

    if (loadError) {
        return (
            <div className="flex flex-col items-center justify-center h-[300px] gap-3">
                <p className="text-sm text-muted-foreground">Checklist could not be loaded.</p>
                <Button variant="outline" size="sm" onClick={() => void refetch()}>Retry</Button>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-[300px]">
            <ScrollArea className="flex-1 pr-4">
                <div className="space-y-2">
                    {items.map(item => (
                        <div key={item.id} className="flex items-center gap-2 group">
                            <Checkbox
                                checked={item.isCompleted}
                                onCheckedChange={(checked) => toggleItem({ id: item.id, isCompleted: Boolean(checked) })}
                            />
                            <span className={`flex-1 text-sm ${item.isCompleted ? 'line-through text-muted-foreground' : ''}`}>
                                {item.title}
                            </span>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => deleteItem(item.id)}
                            >
                                <Trash className="w-3 h-3 text-destructive" />
                            </Button>
                        </div>
                    ))}
                    {items.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center mt-4">Checklist is empty.</p>
                    )}
                </div>
            </ScrollArea>
            <div className="flex gap-2 mt-4 pt-2 border-t">
                <Input
                    value={newItem}
                    onChange={e => setNewItem(e.target.value)}
                    placeholder="Add an item..."
                    onKeyDown={e => e.key === 'Enter' && void handleAddItem()}
                />
                <Button onClick={() => void handleAddItem()} disabled={isSubmitting || !newItem.trim()}>
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add'}
                </Button>
            </div>
        </div>
    );
}
