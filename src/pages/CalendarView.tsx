import { useState, useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { MobileHeader } from '@/components/calendar/MobileHeader';
import { InviteInbox } from '@/components/notifications/InviteInbox';
import { MonthView } from '@/components/calendar/MonthView';
import { CalendarToolbar, type CalendarPersonOption, type CalendarSearchHit } from '@/components/calendar/CalendarToolbar';
import { EventDetailsDialog } from '@/components/calendar/EventDetailsDialog';
import type { EventPersonInfo } from '@/components/calendar/eventDetailsUtils';
import { useEvents, buildEventsQueryOptions } from '@/hooks/useEvents';
import { useCalendarRealtime } from '@/hooks/useCalendarRealtime';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useRelationships } from '@/hooks/useRelationships';
import { formatDate } from '@/utils/dateUtils';
import { EventCard } from '@/components/calendar/EventCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PullToRefreshIndicator } from '@/components/ui/PullToRefreshIndicator';
import { deleteEvent, excludeOccurrence, respondToInvite, searchEventsGlobal, EventWithAttendees } from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { ValentineCountdown } from '@/components/valentine/ValentineCountdown';
import { BirthdayCountdown } from '@/components/birthday/BirthdayCountdown';
import { useValentineEvent } from '@/hooks/useValentineEvent';
import { useBirthdayEvent } from '@/hooks/useBirthdayEvent';
import { useChristmas } from '@/contexts/ChristmasContext';
import { ChristmasTreeIcon } from '@/components/christmas/ChristmasTreeIcon';
import { expandRecurringEvents } from '@/utils/recurrence';
import { eventToICS, downloadICSFile, buildRRULE } from '@/utils/icsGenerator';
import {
  isNativeApp,
  pickNativeCalendar,
  writeNativeEvent,
  type NativeWriteEvent,
} from '@/lib/nativeBridge';
import { CalendarEvent } from '@/data/mockData';
import { cn } from '@/lib/utils';

type ViewEvent = EventWithAttendees & { isBirthdayEvent?: boolean };
type MappedCalendarEvent = CalendarEvent & { isBirthdayEvent?: boolean };
type MyAttendanceStatus = 'pending' | 'declined' | null;

function getMyAttendanceStatus(event: EventWithAttendees, userId: string | undefined): MyAttendanceStatus {
  if (!userId || event.user_id === userId) return null;
  const detail = event.attendees_details?.find((a) => (a.userId ?? a.user_id) === userId);
  if (!detail) return null;
  return detail.status === 'pending' || detail.status === 'declined' ? detail.status : null;
}

function parseTravelTime(travelTime: string | null): number | undefined {
  if (!travelTime) return undefined;
  const minutes = parseInt(travelTime, 10);
  return Number.isNaN(minutes) ? undefined : minutes;
}

function toNativeWriteEvent(event: EventWithAttendees, isRecurringInstance: boolean): NativeWriteEvent {
  return {
    title: event.title || '(No title)',
    startDate: event.start_time,
    endDate: event.end_time,
    allDay: event.is_all_day,
    location: event.location || null,
    notes: event.description || null,
    url: event.url || null,
    alarmMinutes: (event.alerts || [])
      .map((a) => Number(a.minutes))
      .filter((m) => Number.isFinite(m) && m > 0),
    rrule: isRecurringInstance ? null : (buildRRULE(event) ?? null),
  };
}

function toCalendarEvent(e: ViewEvent, myStatus: MyAttendanceStatus): MappedCalendarEvent {
  return {
    id: e.id,
    title: e.title,
    description: e.description || '',
    startDate: new Date(e.start_time),
    endDate: new Date(e.end_time),
    isAllDay: e.is_all_day,
    userId: e.user_id,
    attendeeIds: e.attendees || [],
    viewerIds: e.viewers || [],
    isViewer: e.isViewer,
    color: myStatus === 'declined' ? 'hsl(215, 16%, 47%)' : e.creator_color || 'hsl(217, 91%, 60%)',
    creatorName: e.creator_name,
    location: e.location || undefined,
    url: e.url || undefined,
    travelTime: parseTravelTime(e.travel_time),
    isTentative: e.is_tentative || false,
    recurrence: e.recurrence_type && e.recurrence_type !== 'none' ? {
      frequency: e.recurrence_type as 'daily' | 'weekly' | 'monthly' | 'custom',
      interval: e.recurrence_interval || undefined,
      endDate: e.recurrence_end_date ? new Date(e.recurrence_end_date) : undefined,
      daysOfWeek: e.recurrence_days?.map(d => parseInt(d)) || undefined,
    } : undefined,
    isValentineEvent: e.isValentineEvent,
    isBirthdayEvent: e.isBirthdayEvent,
  };
}

function getEventsForDate<T extends { start_time: string; end_time: string }>(events: T[], date: Date | null): T[] {
  if (!date) return [];

  return events.filter((event) => {
    const startDate = new Date(event.start_time);
    const endDate = new Date(event.end_time);

    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);

    const eventStart = new Date(startDate);
    eventStart.setHours(0, 0, 0, 0);

    const eventEnd = new Date(endDate);
    eventEnd.setHours(0, 0, 0, 0);

    return checkDate >= eventStart && checkDate <= eventEnd;
  });
}

export function CalendarView({
  onEditEvent,
  onSelectedDateChange,
  onQuickCreate,
  initialDate
}: {
  onEditEvent?: (event: EventWithAttendees) => void;
  onSelectedDateChange?: (date: Date | null) => void;
  onQuickCreate?: (date: Date) => void;
  initialDate?: Date | null;
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [currentDate, setCurrentDate] = useState(initialDate || new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(initialDate || new Date());
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [globalHits, setGlobalHits] = useState<CalendarSearchHit[] | null>(null);
  const [globalSearchLoading, setGlobalSearchLoading] = useState(false);

  const nowRef = new Date();
  const showTodayButton =
    currentDate.getFullYear() !== nowRef.getFullYear() ||
    currentDate.getMonth() !== nowRef.getMonth();

  useEffect(() => {
    if (initialDate) {
      setCurrentDate(initialDate);
      setSelectedDate(initialDate);
    }
  }, [initialDate]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const viewStart = useMemo(() => new Date(year, month - 1, 1), [year, month]);
  const viewEnd = useMemo(() => new Date(year, month + 2, 0, 23, 59, 59, 999), [year, month]);

  const { events: rawEvents, loading, refreshEvents } = useEvents({ rangeStart: viewStart, rangeEnd: viewEnd });
  const valentineEvents = useValentineEvent(rawEvents);
  const birthdayEvents = useBirthdayEvent(valentineEvents);

  const events = useMemo(
    () => expandRecurringEvents(birthdayEvents, viewStart, viewEnd),
    [birthdayEvents, viewStart, viewEnd]
  );

  const { relationships, loading: relLoading, refreshRelationships } = useRelationships();
  const { profile, user } = useAuth();
  const { isChristmasMode } = useChristmas();
  const queryClient = useQueryClient();

  const { pullDistance, refreshing } = usePullToRefresh({
    containerRef: scrollContainerRef,
    onRefresh: async () => {
      refreshEvents();
      refreshRelationships();
      await queryClient.refetchQueries({ queryKey: ['events'], type: 'active' });
    },
    enabled: !loading && !relLoading,
  });

  // Live Supabase Realtime sync (+ automatic fallback polling) for events & relationships.
  const { syncStatus } = useCalendarRealtime(user?.id);

  // Prefetch adjacent months so prev/next month switches render instantaneously.
  useEffect(() => {
    if (!user?.id) return;
    for (const offset of [-1, 1]) {
      const targetMonth = month + offset;
      const rangeStart = new Date(year, targetMonth - 1, 1);
      const rangeEnd = new Date(year, targetMonth + 2, 0, 23, 59, 59, 999);
      void queryClient.prefetchQuery(buildEventsQueryOptions(user.id, { rangeStart, rangeEnd }));
    }
  }, [queryClient, user?.id, year, month]);

  const peopleOptions = useMemo<CalendarPersonOption[]>(() => {
    const list: CalendarPersonOption[] = [];
    if (profile) {
      list.push({
        id: profile.id,
        label: profile.display_name.split(' ')[0],
        color: profile.calendar_color,
      });
    }
    for (const rel of relationships) {
      list.push({
        id: rel.profile.id,
        label: rel.profile.display_name.split(' ')[0],
        color: rel.profile.calendar_color,
      });
    }
    return list;
  }, [profile, relationships]);

  const peopleMap = useMemo<Record<string, EventPersonInfo>>(() => {
    const map: Record<string, EventPersonInfo> = {};
    if (profile) {
      map[profile.id] = {
        id: profile.id,
        displayName: profile.display_name,
        color: profile.calendar_color,
      };
    }
    for (const rel of relationships) {
      map[rel.profile.id] = {
        id: rel.profile.id,
        displayName: rel.profile.display_name,
        color: rel.profile.calendar_color,
      };
    }
    return map;
  }, [profile, relationships]);

  const filteredEvents = useMemo(() => {
    if (!selectedPersonId) return events;
    return events.filter(e =>
      e.user_id === selectedPersonId ||
      (e.attendees ?? []).includes(selectedPersonId) ||
      (e.viewers ?? []).includes(selectedPersonId),
    );
  }, [events, selectedPersonId]);

  const searchHits = useMemo<CalendarSearchHit[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return filteredEvents
      .filter(e =>
        (e.title || '').toLowerCase().includes(q) ||
        (e.description || '').toLowerCase().includes(q) ||
        (e.location || '').toLowerCase().includes(q) ||
        (e.creator_name || '').toLowerCase().includes(q),
      )
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
      .map(e => ({
        id: e.id,
        title: e.title,
        start_time: e.start_time,
        location: e.location,
        color: e.creator_color,
      }));
  }, [filteredEvents, searchQuery]);

  const myAttendanceById = useMemo(() => {
    const map = new Map<string, 'pending' | 'declined'>();
    for (const e of events) {
      const status = getMyAttendanceStatus(e, profile?.id);
      if (status) map.set(e.id, status);
    }
    return map;
  }, [events, profile?.id]);

  const monthEvents = useMemo(
    () => filteredEvents.map((e) => toCalendarEvent(e, myAttendanceById.get(e.id) ?? null)),
    [filteredEvents, myAttendanceById]
  );

  const selectedDateEvents = useMemo(
    () => getEventsForDate(filteredEvents, selectedDate),
    [filteredEvents, selectedDate]
  );

  const sortedSelectedDateEvents = useMemo(
    () => [...selectedDateEvents].sort(
      (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
    ),
    [selectedDateEvents]
  );

  const handlePrevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const handleNextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const handleGoToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
    onSelectedDateChange?.(today);
  };

  const handleSearchQueryChange = (q: string) => {
    setSearchQuery(q);
    if (globalHits !== null) setGlobalHits(null);
  };

  const handleSearchAllMonths = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setGlobalSearchLoading(true);
    try {
      const results = await searchEventsGlobal(q);
      setGlobalHits(results);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Suche fehlgeschlagen');
    } finally {
      setGlobalSearchLoading(false);
    }
  };

  const handleDateSelect = (date: Date) => {
    setSelectedDate(date);
    onSelectedDateChange?.(date);
  };

  const handleSelectSearchHit = (hit: CalendarSearchHit) => {
    const date = new Date(hit.start_time);
    setCurrentDate(new Date(date.getFullYear(), date.getMonth(), 1));
    setSelectedDate(date);
    onSelectedDateChange?.(date);
    setSelectedEventId(hit.id);
    setSearchOpen(false);
    setSearchQuery('');
    setGlobalHits(null);
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const selectedEventStatus: MyAttendanceStatus = selectedEvent
    ? myAttendanceById.get(selectedEvent.id) ?? null
    : null;
  const selectedCalendarEvent = selectedEvent
    ? toCalendarEvent(selectedEvent, selectedEventStatus)
    : null;

  const handleEditEvent = () => {
    if (!selectedEvent) return;
    if (onEditEvent) {
      const eventForEdit = selectedEvent._originalEventId
        ? { ...selectedEvent, id: selectedEvent._originalEventId }
        : selectedEvent;
      onEditEvent(eventForEdit);
    }
    setSelectedEventId(null);
  };

  const handleDeleteEvent = async () => {
    if (!selectedEvent) return;
    const eventIdForApi = selectedEvent._originalEventId || selectedEvent.id;

    try {
      await deleteEvent(eventIdForApi);
      toast.success('Event deleted successfully!');
      setSelectedEventId(null);
      setShowDeleteDialog(false);
      refreshEvents();
    } catch (err) {
      console.error('Delete error:', err);
      const message = err instanceof Error ? err.message : String(err);
      toast.error(`Error: ${message}`, {
        description: 'Copy this error and paste in chat for help',
        duration: 10000,
      });
    }
  };

  const handleExcludeOccurrence = async () => {
    if (!selectedEvent || !selectedEvent._originalEventId) return;

    try {
      const occurrenceDate = new Date(selectedEvent.start_time).toISOString();
      await excludeOccurrence(selectedEvent._originalEventId, occurrenceDate);
      toast.success('Occurrence removed!');
      setSelectedEventId(null);
      setShowDeleteDialog(false);
      refreshEvents();
    } catch (err) {
      console.error('Exclude occurrence error:', err);
      const message = err instanceof Error ? err.message : String(err);
      toast.error(`Error: ${message}`, {
        description: 'Copy this error and paste in chat for help',
        duration: 10000,
      });
    }
  };

  const handleRespondInvite = async (nextStatus: 'accepted' | 'declined') => {
    if (!selectedEvent || !profile) return;
    try {
      await respondToInvite(selectedEvent._originalEventId || selectedEvent.id, profile.id, nextStatus);
      toast.success(nextStatus === 'accepted' ? 'Einladung zugesagt' : 'Einladung abgesagt');
      refreshEvents();
    } catch (err) {
      console.error('Respond invite error:', err);
      toast.error('Antwort konnte nicht gespeichert werden');
    }
  };

  const handleShareToiOS = async () => {
    if (!selectedEvent) return;
    const eventForExport = selectedEvent._originalEventId
      ? { ...selectedEvent, id: selectedEvent._originalEventId }
      : selectedEvent;

    if (isNativeApp()) {
      try {
        const calendar = await pickNativeCalendar();
        if (!calendar) return;
        const result = await writeNativeEvent(
          calendar.id,
          toNativeWriteEvent(eventForExport, !!selectedEvent._originalEventId)
        );
        if (result.ok) {
          toast.success(`Added to iOS Calendar "${calendar.title}"`);
          return;
        }
        if (result.error === 'canceled') return;
        toast.error(result.error || 'Could not add the event to the iOS Calendar');
        return;
      } catch (err) {
        console.error('Native calendar write error:', err);
        toast.error('Could not add the event to the iOS Calendar');
        return;
      }
    }

    const ics = eventToICS(eventForExport);
    const safeTitle = (eventForExport.title || 'event')
      .replace(/[\W]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'event';
    const filename = `${safeTitle}.ics`;

    try {
      const file = new File([ics], filename, { type: 'text/calendar;charset=utf-8' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: eventForExport.title || 'Event' });
        return;
      }
    } catch (err) {
      console.warn('Web Share failed, falling back to download:', err);
    }

    downloadICSFile(ics, filename);
    toast.success('ICS file downloaded — open it on your iPhone to add the event to the iOS Calendar');
  };

  if (loading || relLoading) {
    return (
      <div className="flex flex-col h-[100dvh] bg-background">
        <MobileHeader
          title="FreeCal"
          titleSuffix={isChristmasMode ? <ChristmasTreeIcon /> : undefined}
        />
        <div className="flex-1 overflow-y-auto px-4 pb-24 pt-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-2">
              <Skeleton className="h-9 w-[132px] rounded-lg" />
              <Skeleton className="h-9 w-[92px] rounded-lg" />
            </div>
            <div className="flex gap-1">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <Skeleton className="h-9 w-9 rounded-lg" />
              <Skeleton className="h-9 w-9 rounded-lg" />
            </div>
          </div>
          <div className="rounded-xl bg-card p-4 space-y-2 shadow-sm">
            <div className="grid grid-cols-7 gap-2 mb-3">
              {Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="h-4 w-full" />
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 35 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square w-full rounded-lg" />
              ))}
            </div>
          </div>
          <div className="space-y-2 pt-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[100dvh] bg-background">
      <MobileHeader
        title="FreeCal"
        titleSuffix={isChristmasMode ? <ChristmasTreeIcon /> : undefined}
        rightAction={
          <div className="flex items-center gap-2.5">
            {syncStatus === 'live' && (
              <span
                className="h-2 w-2 rounded-full bg-emerald-500"
                title="Echtzeit-Synchronisation aktiv"
              />
            )}
            <InviteInbox />
            <div className="flex items-center gap-2">
              {profile && (
                <div className="flex items-center gap-1">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: profile.calendar_color }}
                  />
                  <span className="text-xs text-muted-foreground hidden sm:inline">
                    {profile.display_name.split(' ')[0]}
                  </span>
                </div>
              )}
              {relationships.slice(0, 3).map((rel) => (
                <div key={rel.id} className="flex items-center gap-1">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: rel.profile.calendar_color }}
                  />
                  <span className="text-xs text-muted-foreground hidden sm:inline">
                    {rel.profile.display_name.split(' ')[0]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        }
      />

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto pb-24 px-4">
        <PullToRefreshIndicator pullDistance={pullDistance} refreshing={refreshing} />
        <ValentineCountdown />
        <BirthdayCountdown />

        <CalendarToolbar
          year={year}
          month={month}
          onYearChange={y => setCurrentDate(new Date(y, month, 1))}
          onMonthChange={m => setCurrentDate(new Date(year, m, 1))}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          showTodayButton={showTodayButton}
          onGoToday={handleGoToday}
          people={peopleOptions}
          selectedPersonId={selectedPersonId}
          onSelectPerson={setSelectedPersonId}
          searchOpen={searchOpen}
          onToggleSearch={() => {
            setSearchOpen(prev => {
              if (prev) {
                setSearchQuery('');
                setGlobalHits(null);
              }
              return !prev;
            });
          }}
          searchQuery={searchQuery}
          onSearchQueryChange={handleSearchQueryChange}
          searchHits={globalHits ?? searchHits}
          onSelectSearchHit={handleSelectSearchHit}
          onSearchAllMonths={handleSearchAllMonths}
          globalSearchLoading={globalSearchLoading}
          isGlobalSearchActive={globalHits !== null}
        />

        <MonthView
          year={year}
          month={month}
          events={monthEvents}
          selectedDate={selectedDate}
          onDateSelect={handleDateSelect}
          onQuickCreate={onQuickCreate}
          onSwipePrevMonth={handlePrevMonth}
          onSwipeNextMonth={handleNextMonth}
        />

        {selectedDate && (
          <div className="mt-6">
            <div className="flex items-center justify-between gap-2 px-1 mb-3">
              <h2 className="text-sm font-semibold text-muted-foreground">
                {formatDate(selectedDate)}
              </h2>
              {onQuickCreate && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs gap-1"
                  onClick={() => onQuickCreate(selectedDate)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Termin
                </Button>
              )}
            </div>
            {sortedSelectedDateEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-4 rounded-xl border border-dashed border-border">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-2.5">
                  <span className="text-2xl">📅</span>
                </div>
                <p className="text-sm font-medium text-foreground mb-1">Keine Termine</p>
                <p className="text-xs text-muted-foreground text-center mb-3">
                  Am {formatDate(selectedDate)} steht noch nichts an.
                </p>
                {onQuickCreate && (
                  <Button size="sm" className="h-8 text-xs" onClick={() => onQuickCreate(selectedDate)}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Termin hinzufügen
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {sortedSelectedDateEvents.map((e) => {
                  const status = myAttendanceById.get(e.id) ?? null;
                  return (
                    <div
                      key={e.id}
                      className={cn(
                        'relative',
                        status === 'pending' && 'opacity-70',
                        status === 'declined' && 'opacity-50'
                      )}
                    >
                      {status && (
                        <Badge
                          variant={status === 'pending' ? 'outline' : 'secondary'}
                          className="absolute top-2 right-2 z-10 px-1.5 py-0 text-[10px]"
                        >
                          {status === 'pending' ? 'Ausstehend' : 'Abgelehnt'}
                        </Badge>
                      )}
                      <EventCard
                        event={toCalendarEvent(e, status)}
                        onClick={() => setSelectedEventId(e.id)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <EventDetailsDialog
        event={selectedEvent}
        calendarEvent={selectedCalendarEvent}
        status={selectedEventStatus}
        canEdit={Boolean(profile && selectedEvent && selectedEvent.user_id === profile.id)}
        open={!!selectedEventId}
        onOpenChange={() => setSelectedEventId(null)}
        onShareToiOS={handleShareToiOS}
        onEdit={handleEditEvent}
        onDeleteDirect={handleDeleteEvent}
        onRequestDeleteRecurring={() => setShowDeleteDialog(true)}
        showDeleteDialog={showDeleteDialog}
        onShowDeleteDialogChange={setShowDeleteDialog}
        onExcludeOccurrence={handleExcludeOccurrence}
        onDeleteSeries={handleDeleteEvent}
        peopleMap={peopleMap}
        currentUserId={profile?.id}
        onRespondInvite={handleRespondInvite}
      />
    </div>
  );
}
