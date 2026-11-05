import { useState } from 'react';
import { Loader2, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import {
    addShoppingListMember,
    removeShoppingListMember,
    updateShoppingListMemberRole,
    type ShoppingListRole,
    type ShoppingListSummary,
} from '@/lib/api';
import { useShoppingContacts } from '@/hooks/useShopping';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { InitialAvatar } from '@/components/moodboards/InitialAvatar';

const ROLES: ShoppingListRole[] = ['editor', 'viewer'];

const ROLE_LABELS: Record<ShoppingListRole, string> = {
    editor: 'Kann einkaufen',
    viewer: 'Nur ansehen',
};

interface ShareListDialogProps {
    list: ShoppingListSummary;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onChanged: () => void;
}

export function ShareListDialog({ list, open, onOpenChange, onChanged }: ShareListDialogProps) {
    const { contacts, loading: contactsLoading } = useShoppingContacts(open);
    const [roles, setRoles] = useState<Record<string, ShoppingListRole>>({});
    const [busyId, setBusyId] = useState<string | null>(null);

    const memberIds = new Set(list.members.map(member => member.user_id));
    const addableContacts = contacts.filter(contact => !memberIds.has(contact.id));

    const run = async (id: string, action: () => Promise<void>, successMessage: string) => {
        setBusyId(id);
        try {
            await action();
            toast.success(successMessage);
            onChanged();
        } catch (err) {
            console.error('Share list action failed:', err);
            toast.error(err instanceof Error ? err.message : 'Aktion fehlgeschlagen');
        } finally {
            setBusyId(null);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] max-w-[92%] overflow-y-auto rounded-xl">
                <DialogHeader>
                    <DialogTitle>„{list.name}" teilen</DialogTitle>
                    <DialogDescription>
                        Nur bestätigte Kontakte können hinzugefügt werden. Der Vorrat wird automatisch mit allen
                        Mitgliedern deiner Vorrats-Listen geteilt.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-5">
                    <div>
                        <h4 className="mb-2 text-sm font-semibold">Mitglieder</h4>
                        {list.members.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                                Noch nicht geteilt — nur du siehst diese Liste.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {list.members.map(member => (
                                    <div key={member.user_id} className="flex items-center gap-2">
                                        <InitialAvatar name={member.display_name} color={member.calendar_color} />
                                        <span className="min-w-0 flex-1 truncate text-sm">{member.display_name}</span>
                                        <Select
                                            value={member.role}
                                            onValueChange={value => void run(member.user_id, () => updateShoppingListMemberRole(list.id, member.user_id, value as ShoppingListRole), 'Rolle aktualisiert')}
                                            disabled={busyId === member.user_id || !list.is_owner}
                                        >
                                            <SelectTrigger className="h-8 w-[132px] text-xs">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {ROLES.map(role => (
                                                    <SelectItem key={role} value={role}>
                                                        {ROLE_LABELS[role]}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                            disabled={busyId === member.user_id || !list.is_owner}
                                            onClick={() => void run(member.user_id, () => removeShoppingListMember(list.id, member.user_id), `${member.display_name} entfernt`)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {list.is_owner && (
                        <div>
                            <h4 className="mb-2 text-sm font-semibold">Kontakt hinzufügen</h4>
                            {contactsLoading ? (
                                <div className="flex justify-center py-4">
                                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                </div>
                            ) : addableContacts.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                    {contacts.length === 0
                                        ? 'Noch keine bestätigten Kontakte. Verbinde dich zuerst mit Personen.'
                                        : 'Alle deine Kontakte haben bereits Zugriff.'}
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {addableContacts.map(contact => (
                                        <div key={contact.id} className="flex items-center gap-2">
                                            <InitialAvatar name={contact.display_name} color={contact.calendar_color} />
                                            <span className="min-w-0 flex-1 truncate text-sm">{contact.display_name}</span>
                                            <Select
                                                value={roles[contact.id] ?? 'editor'}
                                                onValueChange={value =>
                                                    setRoles(prev => ({ ...prev, [contact.id]: value as ShoppingListRole }))
                                                }
                                                disabled={busyId === contact.id}
                                            >
                                                <SelectTrigger className="h-8 w-[132px] text-xs">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {ROLES.map(role => (
                                                        <SelectItem key={role} value={role}>
                                                            {ROLE_LABELS[role]}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <Button
                                                size="icon"
                                                className="h-8 w-8"
                                                disabled={busyId === contact.id}
                                                onClick={() => void run(contact.id, () => addShoppingListMember(list.id, contact.id, roles[contact.id] ?? 'editor'), `${contact.display_name} hinzugefügt`)}
                                            >
                                                {busyId === contact.id ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                ) : (
                                                    <UserPlus className="h-4 w-4" />
                                                )}
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
