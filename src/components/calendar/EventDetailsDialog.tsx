import { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Link2,
  MapPin,
  Navigation,
  Pencil,
  Repeat,
  StickyNote,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { EventWithAttendees } from '@/lib/api';
import type { CalendarEvent } from '@/data/mockData';
import { triggerHaptic } from '@/lib/haptics';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EventComments } from '@/components/calendar/EventComments';
import { EventChecklist } from '@/components/calendar/EventChecklist';
import {
  buildEventShareText,
  buildMapsUrl,
  copyTextToClipboard,
  formatAlertMinutesGerman,
  formatGermanDateRange,
  formatRecurrenceGerman,
  normalizeSafeUrl,
  parseAlertMinutesList,
  type EventPersonInfo,
} from '@/components/calendar/eventDetailsUtils';
import { cn } from '@/lib/utils';

type MyAttendanceStatus = 'pending' | 'declined' | null;
type CopyTarget = 'location' | 'url' | 'description' | 'summary';

interface EventDetailsDialogProps {
  event: (EventWithAttendees & { isBirthdayEvent?: boolean }) | undefined;
  calendarEvent: (CalendarEvent & { isBirthdayEvent?: boolean }) | null;
  status: MyAttendanceStatus;
  canEdit: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShareToiOS: () => void;
  onEdit: () => void;
  onDeleteDirect: () => void;
  onRequestDeleteRecurring: () => void;
  showDeleteDialog: boolean;
  onShowDeleteDialogChange: (open: boolean) => void;
  onExcludeOccurrence: () => void;
  onDeleteSeries: () => void;
  peopleMap?: Record<string, EventPersonInfo>;
  currentUserId?: string;
  onRespondInvite?: (status: 'accepted' | 'declined') => Promise<void> | void;
}

const SHARED_EVENT_COLOR = 'hsl(45, 90%, 55%)';

export function EventDetailsDialog({
  event,
  calendarEvent,
  status,
  canEdit,
  open,
  onOpenChange,
  onShareToiOS,
  onEdit,
  onDeleteDirect,
  onRequestDeleteRecurring,
  showDeleteDialog,
  onShowDeleteDialogChange,
  onExcludeOccurrence,
  onDeleteSeries,
  peopleMap,
  currentUserId,
  onRespondInvite,
}: EventDetailsDialogProps) {
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget | null>(null);
  const [respondingStatus, setRespondingStatus] = useState<'accepted' | 'declined' | null>(null);

  useEffect(() => {
    if (!copiedTarget) return;
    const timer = window.setTimeout(() => setCopiedTarget(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedTarget]);

  useEffect(() => {
    if (!open) {
      setCopiedTarget(null);
      setRespondingStatus(null);
    }
  }, [open, event?.id]);

  const handleCopy = async (text: string, target: CopyTarget, successMessage: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      triggerHaptic(10);
      setCopiedTarget(target);
      toast.success(successMessage);
    } else {
      toast.error('Kopieren nicht möglich');
    }
  };

  const handleRespond = async (nextStatus: 'accepted' | 'declined') => {
    if (!onRespondInvite || respondingStatus) return;
    triggerHaptic(10);
    setRespondingStatus(nextStatus);
    try {
      await onRespondInvite(nextStatus);
    } finally {
      setRespondingStatus(null);
    }
  };

  const targetEventId = event ? event._originalEventId || event.id : '';

  const attendeeList = (() => {
    if (!event) return [];
    const statusById = new Map<string, 'pending' | 'accepted' | 'declined'>();
    for (const detail of event.attendees_details ?? []) {
      const uid = detail.userId ?? detail.user_id;
      if (uid) statusById.set(uid, detail.status);
    }
    const ids = Array.from(new Set([...(event.attendees ?? []), ...statusById.keys()]));
    return ids.map((id) => {
      const person = peopleMap?.[id];
      const fallbackName = id === event.user_id
        ? event.creator_name || 'Ersteller'
        : 'Teilnehmer';
      return {
        id,
        displayName: person?.displayName || fallbackName,
        color: person?.color || (id === event.user_id ? event.creator_color || 'hsl(217, 91%, 60%)' : 'hsl(215, 16%, 47%)'),
        rsvpStatus: statusById.get(id) ?? null,
        isCreator: id === event.user_id,
      };
    });
  })();

  const viewerList = (() => {
    if (!event) return [];
    const attendeeIds = new Set(attendeeList.map((a) => a.id));
    const ids = Array.from(new Set(event.viewers ?? [])).filter(
      (id) => id !== event.user_id && !attendeeIds.has(id),
    );
    return ids.map((id) => {
      const person = peopleMap?.[id];
      return {
        id,
        displayName: person?.displayName || 'Person',
        color: person?.color || 'hsl(142, 71%, 45%)',
      };
    });
  })();

  const myAttendeeEntry =
    event && currentUserId && event.user_id !== currentUserId
      ? attendeeList.find((a) => a.id === currentUserId) ?? null
      : null;

  const hasRelationshipAttendees = event
    ? (event.attendees ?? []).some((id) => id !== event.user_id)
    : false;
  const accentColor = hasRelationshipAttendees
    ? SHARED_EVENT_COLOR
    : event?.creator_color || calendarEvent?.color || 'hsl(217, 91%, 60%)';

  const creatorName = event
    ? event.creator_name || peopleMap?.[event.user_id]?.displayName || 'Unbekannt'
    : '';
  const creatorColor = event
    ? event.creator_color || peopleMap?.[event.user_id]?.color || calendarEvent?.color || 'hsl(217, 91%, 60%)'
    : 'hsl(217, 91%, 60%)';

  const dateRange = event
    ? formatGermanDateRange(new Date(event.start_time), new Date(event.end_time), event.is_all_day)
    : null;
  const recurrenceText = event ? formatRecurrenceGerman(event) : null;
  const travelMinutes = event?.travel_time ? Number.parseInt(event.travel_time, 10) : NaN;
  const hasTravelTime = Number.isFinite(travelMinutes) && travelMinutes > 0;
  const alertMinutes = event ? parseAlertMinutesList(event.alerts) : [];
  const locationText = event?.location?.trim() || null;
  const rawUrl = event?.url?.trim() || null;
  const safeUrl = normalizeSafeUrl(rawUrl);
  const descriptionText = event?.description?.trim() || null;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          className="max-h-[92dvh] sm:max-w-xl sm:mx-auto flex flex-col rounded-t-3xl p-0 gap-0 overflow-hidden border-t border-border/80"
        >
          {/* Accent bar & drag handle */}
          <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: accentColor }} />
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30 mx-auto mt-2.5 mb-1 shrink-0" />

          {event && calendarEvent && dateRange ? (
            <>
              <SheetHeader className="px-5 pt-1.5 pb-3 pr-12 border-b border-border/60 text-left space-y-0 min-w-0 shrink-0">
                <SheetTitle className="text-xl font-bold leading-snug text-foreground break-words [overflow-wrap:anywhere] select-text text-left">
                  {event.title}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Termindetails für {event.title}
                </SheetDescription>

                <div className="flex flex-wrap items-center gap-1.5 pt-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground max-w-full min-w-0">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: creatorColor }}
                    />
                    <span className="truncate">{creatorName}</span>
                  </span>

                  {event.is_tentative && (
                    <Badge variant="outline" className="border-amber-500/50 text-amber-600 dark:text-amber-400 text-[11px] font-medium">
                      Vorläufig
                    </Badge>
                  )}

                  {event.isViewer && (
                    <Badge variant="outline" className="border-emerald-500/50 text-emerald-600 dark:text-emerald-400 text-[11px] font-medium gap-1">
                      <Eye className="h-3 w-3" />
                      Nur sichtbar
                    </Badge>
                  )}

                  {(status === 'pending' || myAttendeeEntry?.rsvpStatus === 'pending') && (
                    <Badge variant="outline" className="border-amber-500/50 text-amber-600 dark:text-amber-400 text-[11px] font-medium">
                      Ausstehend
                    </Badge>
                  )}

                  {(status === 'declined' || myAttendeeEntry?.rsvpStatus === 'declined') && (
                    <Badge variant="secondary" className="text-[11px] font-medium">
                      Abgelehnt
                    </Badge>
                  )}

                  {myAttendeeEntry?.rsvpStatus === 'accepted' && (
                    <Badge variant="outline" className="border-emerald-500/50 text-emerald-600 dark:text-emerald-400 text-[11px] font-medium">
                      Zugesagt
                    </Badge>
                  )}
                </div>
              </SheetHeader>

              <Tabs defaultValue="details" className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="px-5 pt-3 shrink-0">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="details">Details</TabsTrigger>
                    <TabsTrigger value="checklist">Checkliste</TabsTrigger>
                    <TabsTrigger value="comments">Kommentare</TabsTrigger>
                  </TabsList>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 py-4">
                  <TabsContent value="details" className="mt-0 space-y-3 min-w-0">
                    {/* Inline RSVP Banner */}
                    {myAttendeeEntry && onRespondInvite && (
                      <div className="rounded-2xl border border-primary/25 bg-primary/5 p-3.5 min-w-0">
                        <p className="text-xs font-medium text-muted-foreground mb-2">
                          {myAttendeeEntry.rsvpStatus === 'accepted'
                            ? 'Du hast diesem Termin zugesagt.'
                            : myAttendeeEntry.rsvpStatus === 'declined'
                              ? 'Du hast diesen Termin abgesagt.'
                              : 'Du wurdest zu diesem Termin eingeladen.'}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant={myAttendeeEntry.rsvpStatus === 'accepted' ? 'default' : 'outline'}
                            className="h-9 gap-1.5"
                            disabled={respondingStatus !== null || myAttendeeEntry.rsvpStatus === 'accepted'}
                            onClick={() => void handleRespond('accepted')}
                          >
                            <Check className="h-4 w-4" />
                            Zusagen
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={myAttendeeEntry.rsvpStatus === 'declined' ? 'secondary' : 'outline'}
                            className="h-9 gap-1.5"
                            disabled={respondingStatus !== null || myAttendeeEntry.rsvpStatus === 'declined'}
                            onClick={() => void handleRespond('declined')}
                          >
                            <X className="h-4 w-4" />
                            Absagen
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Date, Time, Recurrence, Travel & Alerts */}
                    <div className="rounded-2xl border border-border/70 bg-muted/35 p-3.5 space-y-2.5 min-w-0">
                      <div className="flex items-start gap-3 min-w-0">
                        <Calendar className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-[15px] font-semibold text-foreground leading-snug break-words select-text">
                            {dateRange.dateLabel}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5 select-text">
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                              {dateRange.timeLabel}
                            </span>
                            {dateRange.durationLabel && (
                              <Badge variant="secondary" className="text-[11px] font-normal px-2 py-0">
                                {dateRange.durationLabel}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      {recurrenceText && (
                        <div className="flex items-start gap-3 pt-2 border-t border-border/50 min-w-0">
                          <Repeat className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                          <p className="text-sm text-foreground break-words select-text flex-1 min-w-0">
                            {recurrenceText}
                          </p>
                        </div>
                      )}

                      {hasTravelTime && (
                        <div className="flex items-start gap-3 pt-2 border-t border-border/50 min-w-0">
                          <Navigation className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                          <p className="text-sm text-foreground break-words select-text flex-1 min-w-0">
                            Anfahrt: {travelMinutes} Min. vor Termin
                          </p>
                        </div>
                      )}

                      {alertMinutes.length > 0 && (
                        <div className="flex items-start gap-3 pt-2 border-t border-border/50 min-w-0">
                          <Bell className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                          <p className="text-sm text-foreground break-words select-text flex-1 min-w-0">
                            {alertMinutes.map(formatAlertMinutesGerman).join(', ')}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Location / Address Card */}
                    {locationText && (
                      <div className="rounded-2xl border border-border/70 bg-muted/35 p-3.5 min-w-0">
                        <div className="flex items-start gap-3 min-w-0">
                          <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-muted-foreground mb-1">Ort</p>
                            <p className="text-sm leading-relaxed text-foreground break-words [overflow-wrap:anywhere] select-text">
                              {locationText}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3 pl-7">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => void handleCopy(locationText, 'location', 'Adresse kopiert')}
                          >
                            {copiedTarget === 'location' ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copiedTarget === 'location' ? 'Kopiert' : 'Kopieren'}
                          </Button>
                          <Button
                            asChild
                            variant="secondary"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                          >
                            <a
                              href={buildMapsUrl(locationText)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              In Karten öffnen
                            </a>
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* URL / Link Card */}
                    {rawUrl && (
                      <div className="rounded-2xl border border-border/70 bg-muted/35 p-3.5 min-w-0">
                        <div className="flex items-start gap-3 min-w-0">
                          <Link2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-muted-foreground mb-1">Link</p>
                            {safeUrl ? (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-primary underline underline-offset-2 break-all select-text"
                              >
                                {rawUrl}
                              </a>
                            ) : (
                              <p className="text-sm text-foreground break-all select-text">
                                {rawUrl}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3 pl-7">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => void handleCopy(rawUrl, 'url', 'Link kopiert')}
                          >
                            {copiedTarget === 'url' ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copiedTarget === 'url' ? 'Kopiert' : 'Kopieren'}
                          </Button>
                          {safeUrl && (
                            <Button
                              asChild
                              variant="secondary"
                              size="sm"
                              className="h-8 gap-1.5 text-xs"
                            >
                              <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-3.5 w-3.5" />
                                Öffnen
                              </a>
                            </Button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Participants & Viewers */}
                    {(attendeeList.length > 0 || viewerList.length > 0) && (
                      <div className="rounded-2xl border border-border/70 bg-muted/35 p-3.5 space-y-3 min-w-0">
                        {attendeeList.length > 0 && (
                          <div className="flex items-start gap-3 min-w-0">
                            <Users className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1 space-y-2">
                              <p className="text-xs font-medium text-muted-foreground">Teilnehmer</p>
                              <div className="space-y-1.5">
                                {attendeeList.map((person) => (
                                  <div
                                    key={person.id}
                                    className="flex items-center justify-between gap-2 min-w-0"
                                  >
                                    <span className="inline-flex items-center gap-2 min-w-0">
                                      <span
                                        className="h-2.5 w-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: person.color }}
                                      />
                                      <span className="text-sm text-foreground truncate select-text">
                                        {person.displayName}
                                        {person.id === currentUserId ? ' (Du)' : ''}
                                      </span>
                                    </span>
                                    {person.rsvpStatus === 'accepted' && (
                                      <Badge variant="outline" className="border-emerald-500/50 text-emerald-600 dark:text-emerald-400 text-[10px] shrink-0">
                                        Zugesagt
                                      </Badge>
                                    )}
                                    {person.rsvpStatus === 'pending' && (
                                      <Badge variant="outline" className="border-amber-500/50 text-amber-600 dark:text-amber-400 text-[10px] shrink-0">
                                        Ausstehend
                                      </Badge>
                                    )}
                                    {person.rsvpStatus === 'declined' && (
                                      <Badge variant="secondary" className="text-[10px] shrink-0">
                                        Abgelehnt
                                      </Badge>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {viewerList.length > 0 && (
                          <div
                            className={cn(
                              'flex items-start gap-3 min-w-0',
                              attendeeList.length > 0 && 'pt-2.5 border-t border-border/50',
                            )}
                          >
                            <Eye className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1 space-y-2">
                              <p className="text-xs font-medium text-muted-foreground">Sichtbar für</p>
                              <div className="flex flex-wrap gap-1.5">
                                {viewerList.map((person) => (
                                  <span
                                    key={person.id}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-background border border-border/70 px-2.5 py-0.5 text-xs text-foreground max-w-full min-w-0"
                                  >
                                    <span
                                      className="h-2 w-2 rounded-full shrink-0"
                                      style={{ backgroundColor: person.color }}
                                    />
                                    <span className="truncate select-text">
                                      {person.displayName}
                                      {person.id === currentUserId ? ' (Du)' : ''}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Notes / Description */}
                    {descriptionText && (
                      <div className="rounded-2xl border border-border/70 bg-muted/35 p-3.5 min-w-0">
                        <div className="flex items-start gap-3 min-w-0">
                          <StickyNote className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <p className="text-xs font-medium text-muted-foreground">Notizen</p>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground shrink-0"
                                onClick={() =>
                                  void handleCopy(descriptionText, 'description', 'Notizen kopiert')
                                }
                              >
                                {copiedTarget === 'description' ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                {copiedTarget === 'description' ? 'Kopiert' : 'Kopieren'}
                              </Button>
                            </div>
                            <p className="text-sm leading-relaxed text-foreground/95 whitespace-pre-wrap break-words [overflow-wrap:anywhere] select-text">
                              {event.description}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="checklist" className="mt-0 min-w-0">
                    <EventChecklist eventId={targetEventId} />
                  </TabsContent>

                  <TabsContent value="comments" className="mt-0 min-w-0">
                    <EventComments eventId={targetEventId} />
                  </TabsContent>
                </div>
              </Tabs>

              {/* Sticky Footer Action Bar */}
              <div className="shrink-0 border-t border-border/70 bg-background/95 backdrop-blur-sm px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-1.5 min-w-0"
                    onClick={onShareToiOS}
                  >
                    <CalendarPlus className="h-4 w-4 shrink-0" />
                    <span className="truncate">In Kalender</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-1.5 min-w-0"
                    onClick={() =>
                      void handleCopy(
                        buildEventShareText(event),
                        'summary',
                        'Termindetails kopiert',
                      )
                    }
                  >
                    {copiedTarget === 'summary' ? (
                      <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <Copy className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {copiedTarget === 'summary' ? 'Kopiert' : 'Kopieren'}
                    </span>
                  </Button>
                </div>

                {canEdit && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      className="flex-1 h-10 gap-1.5 min-w-0"
                      onClick={onEdit}
                    >
                      <Pencil className="h-4 w-4 shrink-0" />
                      <span className="truncate">Bearbeiten</span>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="h-10 w-10 shrink-0"
                      aria-label="Termin löschen"
                      onClick={() => {
                        if (event._originalEventId) onRequestDeleteRecurring();
                        else onDeleteDirect();
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <SheetHeader className="px-5 py-6">
              <SheetTitle>Termindetails</SheetTitle>
              <SheetDescription className="sr-only">
                Kein Termin ausgewählt
              </SheetDescription>
            </SheetHeader>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={showDeleteDialog} onOpenChange={onShowDeleteDialogChange}>
        <DialogContent className="max-w-[90%] sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Serientermin löschen</DialogTitle>
            <DialogDescription>
              Dieser Termin gehört zu einer Serie. Was möchtest du löschen?
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 pt-2">
            <Button variant="outline" onClick={onExcludeOccurrence}>
              Nur diesen Termin
            </Button>
            <Button variant="destructive" onClick={onDeleteSeries}>
              Gesamte Serie
            </Button>
            <Button variant="ghost" onClick={() => onShowDeleteDialogChange(false)}>
              Abbrechen
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
