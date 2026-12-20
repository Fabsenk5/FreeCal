import { useState } from 'react';
import { Loader2, Plus, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createRelationship, deleteRelationship } from '@/lib/api';
import type { RelationshipWithProfile } from '@/hooks/useRelationships';

interface RelationshipsSectionProps {
  userId: string | undefined;
  relationships: RelationshipWithProfile[];
  onChanged: () => void;
}

export function RelationshipsSection({ userId, relationships, onChanged }: RelationshipsSectionProps) {
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [searchEmail, setSearchEmail] = useState('');
  const [searching, setSearching] = useState(false);

  const handleAddRelationship = async () => {
    if (!userId || !searchEmail.trim()) return;
    setSearching(true);

    try {
      await createRelationship(userId, searchEmail.trim());
      toast.success('Request sent!', {
        description: 'You will see their calendar once they accept your request.',
      });
      setSearchEmail('');
      setAddDialogOpen(false);
      onChanged();
    } catch (err: unknown) {
      console.error('Add relationship error:', err);
      toast.error(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`, {
        description: 'Copy this error and paste in chat for help',
        duration: 10000,
      });
    } finally {
      setSearching(false);
    }
  };

  const handleRemoveRelationship = async (relationshipId: string, userName: string) => {
    try {
      await deleteRelationship(relationshipId);
      toast.success('Relationship removed', {
        description: `${userName} has been removed from your relationships.`,
      });
      onChanged();
    } catch (err: unknown) {
      console.error('Remove relationship error:', err);
      toast.error(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`, {
        description: 'Copy this error and paste in chat for help',
        duration: 10000,
      });
    }
  };

  return (
    <>
      <div className="pb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Relationships</h2>
          <Button
            size="sm"
            onClick={() => setAddDialogOpen(true)}
            className="flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            Add
          </Button>
        </div>

        <div className="space-y-2">
          {relationships.map((rel) => (
            <div
              key={rel.id}
              className="bg-card rounded-xl p-4 flex items-center gap-3"
            >
              <div className="flex items-center gap-3 flex-1">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold text-white shadow-sm"
                  style={{ backgroundColor: rel.profile.calendar_color }}
                >
                  {rel.profile.display_name.split(' ').map((n) => n[0]).join('')}
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-sm">
                    {rel.profile.display_name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {rel.profile.email}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  handleRemoveRelationship(rel.id, rel.profile.display_name)
                }
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}

          {relationships.length === 0 && (
            <button
              onClick={() => setAddDialogOpen(true)}
              className="w-full mt-3 bg-muted/50 hover:bg-muted rounded-xl p-6 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border transition-colors"
            >
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <UserPlus className="w-6 h-6 text-primary" />
              </div>
              <p className="text-sm font-medium">Add New Relationship</p>
              <p className="text-xs text-muted-foreground">
                Connect with partners or family members
              </p>
            </button>
          )}
        </div>
      </div>

      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-[90%] rounded-xl">
          <DialogHeader>
            <DialogTitle>Add Relationship</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="search-email">Enter Email Address</Label>
              <Input
                id="search-email"
                type="email"
                placeholder="partner@example.com"
                value={searchEmail}
                onChange={(e) => setSearchEmail(e.target.value)}
                className="bg-card"
              />
              <p className="text-xs text-muted-foreground">
                Search for users by their email address
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setAddDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                onClick={handleAddRelationship}
                disabled={searching || !searchEmail.trim()}
              >
                {searching ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Searching...
                  </>
                ) : (
                  'Add Connection'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
