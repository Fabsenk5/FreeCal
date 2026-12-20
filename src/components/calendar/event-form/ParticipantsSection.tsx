import { Check, Eye } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { triggerHaptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import type { RelationshipWithProfile } from '@/hooks/useRelationships';

type SharingRole = 'attendee' | 'viewer' | 'none';

interface ParticipantsSectionProps {
  relationships: RelationshipWithProfile[];
  sharingStatus: Record<string, SharingRole>;
  onSetSharingStatus: (userId: string, status: SharingRole) => void;
}

export function ParticipantsSection({
  relationships,
  sharingStatus,
  onSetSharingStatus,
}: ParticipantsSectionProps) {
  const selectedCount = Object.values(sharingStatus).filter((s) => s !== 'none').length;

  const handleToggle = (userId: string, role: 'attendee' | 'viewer') => {
    triggerHaptic(8);
    const current = sharingStatus[userId] || 'none';
    onSetSharingStatus(userId, current === role ? 'none' : role);
  };

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2">
            <Label className="text-sm font-semibold">Teilen &amp; Teilnehmer</Label>
            {selectedCount > 0 && (
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                {selectedCount}
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Dabei = blockiert Zeit · Sichtbar = nur im Kalender
          </p>
        </div>
      </div>

      {relationships.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center px-4 py-5">
          Noch keine Kontakte verbunden. Füge Partner oder Familie im Profil hinzu.
        </p>
      ) : (
        <div className="divide-y divide-border/60">
          {relationships.map((rel) => {
            const status = sharingStatus[rel.profile.id] || 'none';
            const isAttendee = status === 'attendee';
            const isViewer = status === 'viewer';

            return (
              <div key={rel.id} className="flex items-center gap-2.5 px-4 py-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: rel.profile.calendar_color }}
                />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {rel.profile.display_name}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggle(rel.profile.id, 'attendee')}
                    aria-pressed={isAttendee}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors active:scale-95',
                      isAttendee
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'bg-muted/70 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Check className="h-3 w-3" />
                    Dabei
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggle(rel.profile.id, 'viewer')}
                    aria-pressed={isViewer}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors active:scale-95',
                      isViewer
                        ? 'bg-foreground/10 text-foreground ring-1 ring-border'
                        : 'bg-muted/70 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Eye className="h-3 w-3" />
                    Sichtbar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
