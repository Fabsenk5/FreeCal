import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { createShoppingList, updateShoppingList, type ShoppingListSummary, type ShoppingListTemplate } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

const TEMPLATES: { id: ShoppingListTemplate; label: string; hint: string }[] = [
    { id: 'lebensmittel', label: 'Lebensmittel', hint: 'Gekauftes landet im Vorrat' },
    { id: 'haushalt', label: 'Haushalt', hint: 'Reinigung, Papier & Co.' },
    { id: 'einrichtung', label: 'Einrichtung', hint: 'Möbel, Deko & mehr' },
    { id: 'custom', label: 'Sonstiges', hint: 'Freie Liste' },
];

const COLORS = ['#E85D66', '#E8A13D', '#6FA795', '#5B8DD9', '#9B7ED9', '#D97FB0'];

interface ListFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSaved: () => void;
    /** Set when editing; omitted when creating. */
    list?: ShoppingListSummary | null;
}

export function ListFormDialog({ open, onOpenChange, onSaved, list }: ListFormDialogProps) {
    const { user } = useAuth();
    const [name, setName] = useState(list?.name ?? '');
    const [template, setTemplate] = useState<ShoppingListTemplate>(list?.template ?? 'lebensmittel');
    const [color, setColor] = useState(list?.color ?? COLORS[0]);
    const [trackToPantry, setTrackToPantry] = useState(list?.track_to_pantry ?? true);
    const [saving, setSaving] = useState(false);

    const handleTemplate = (id: ShoppingListTemplate) => {
        setTemplate(id);
        if (!list) setTrackToPantry(id === 'lebensmittel');
    };

    const handleSave = async () => {
        if (!name.trim()) {
            toast.error('Bitte einen Namen eingeben');
            return;
        }
        setSaving(true);
        try {
            if (list) {
                await updateShoppingList(list.id, { name: name.trim(), color, track_to_pantry: trackToPantry });
                toast.success('Liste aktualisiert');
            } else {
                if (!user) throw new Error('Not authenticated');
                await createShoppingList(user.id, { name: name.trim(), template, color, track_to_pantry: trackToPantry });
                toast.success('Liste erstellt');
            }
            onSaved();
            onOpenChange(false);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Speichern fehlgeschlagen');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[92%] rounded-xl">
                <DialogHeader>
                    <DialogTitle>{list ? 'Liste bearbeiten' : 'Neue Liste'}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="shopping-list-name">Name</Label>
                        <Input
                            id="shopping-list-name"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder='z. B. "Wocheneinkauf"'
                            maxLength={60}
                        />
                    </div>

                    {!list && (
                        <div className="space-y-1.5">
                            <Label>Vorlage</Label>
                            <div className="grid grid-cols-2 gap-2">
                                {TEMPLATES.map(t => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => handleTemplate(t.id)}
                                        className={cn(
                                            'rounded-xl border p-2.5 text-left transition-colors',
                                            template === t.id
                                                ? 'border-primary bg-primary/10'
                                                : 'border-border bg-card',
                                        )}
                                    >
                                        <div className="text-sm font-semibold">{t.label}</div>
                                        <div className="text-[11px] text-muted-foreground">{t.hint}</div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label>Farbe</Label>
                        <div className="flex gap-2">
                            {COLORS.map(c => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => setColor(c)}
                                    aria-label={`Farbe ${c}`}
                                    className={cn(
                                        'h-8 w-8 rounded-full transition-transform',
                                        color === c && 'ring-2 ring-foreground ring-offset-2 ring-offset-background',
                                    )}
                                    style={{ backgroundColor: c }}
                                />
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                        <div>
                            <div className="text-sm font-medium">In „Vorrat Zuhause" übernehmen</div>
                            <div className="text-xs text-muted-foreground">
                                Gekaufte Artikel landen automatisch im Vorrat.
                            </div>
                        </div>
                        <Switch checked={trackToPantry} onCheckedChange={setTrackToPantry} />
                    </div>

                    <Button className="w-full" onClick={handleSave} disabled={saving}>
                        {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {list ? 'Speichern' : 'Liste erstellen'}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
