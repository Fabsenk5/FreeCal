import { Label } from '@/components/ui/label';
import type { RelationshipWithProfile } from '@/hooks/useRelationships';

interface ParticipantsSectionProps {
  relationships: RelationshipWithProfile[];
  sharingStatus: Record<string, 'attendee' | 'viewer' | 'none'>;
  onToggleSharingStatus: (userId: string) => void;
}

export function ParticipantsSection({
  relationships,
  sharingStatus,
  onToggleSharingStatus,
}: ParticipantsSectionProps) {
  return (
    <div className="space-y-2">
      <Label>Share with</Label>
      <p className="text-xs text-muted-foreground mb-2">
        Tap to cycle: None → Visible To → Attendee
      </p>
      <div className="space-y-2">
        {relationships.map((rel) => {
          const status = sharingStatus[rel.profile.id] || 'none';

          return (
            <button
              key={rel.id}
              type="button"
              onClick={() => onToggleSharingStatus(rel.profile.id)}
              className="w-full flex items-center gap-3 p-3 bg-card rounded-lg hover:bg-accent transition-colors"
            >
              <div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: rel.profile.calendar_color }}
              />
              <span className="flex-1 text-left text-sm">
                {rel.profile.display_name}
              </span>
              {status === 'viewer' && (
                <div className="flex items-center gap-1">
                  <div className="w-5 h-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-xs">
                    👁️
                  </div>
                  <span className="text-xs text-muted-foreground">Visible</span>
                </div>
              )}
              {status === 'attendee' && (
                <div className="flex items-center gap-1">
                  <div className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs">
                    ✓
                  </div>
                  <span className="text-xs text-foreground">Attendee</span>
                </div>
              )}
            </button>
          );
        })}
        {relationships.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            No relationships yet. Add connections in your profile.
          </p>
        )}
      </div>
    </div>
  );
}
