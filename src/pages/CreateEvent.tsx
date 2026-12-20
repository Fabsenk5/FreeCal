import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  AlertTriangle,
  Calendar,
  Car,
  ChevronDown,
  Clock,
  Link2,
  Loader2,
  MapPin,
  Repeat,
  StickyNote,
} from 'lucide-react';
import { toast } from 'sonner';
import { MobileHeader } from '@/components/calendar/MobileHeader';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useRelationships } from '@/hooks/useRelationships';
import { useEvents } from '@/hooks/useEvents';
import { useAuth } from '@/contexts/AuthContext';
import { createEvent, updateEvent, EventWithAttendees } from '@/lib/api';
import { ParsedEvent } from '@/utils/icsParser';
import type { OCREventData } from '@/utils/calendarOCR';
import {
  addHours,
  addMinutesToDateTime,
  convertTo24Hour,
  findConflictingEvents,
  formatDateForInput,
  getQuickDateOffset,
  suggestStartTime,
  type EventConflict,
} from '@/utils/eventFormUtils';
import { RecurrenceSection, type RecurrenceType } from '@/components/calendar/event-form/RecurrenceSection';
import { ParticipantsSection } from '@/components/calendar/event-form/ParticipantsSection';
import { ImportSection } from '@/components/calendar/event-form/ImportSection';
import { triggerHaptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';

type DetailKey = 'recurrence' | 'location' | 'notes' | 'travel' | 'url';
type SharingRole = 'attendee' | 'viewer' | 'none';

const ALL_DETAIL_KEYS: DetailKey[] = ['recurrence', 'location', 'notes', 'travel', 'url'];

const DURATION_CHIPS: Array<{ minutes: number; label: string }> = [
  { minutes: 30, label: '30m' },
  { minutes: 60, label: '1h' },
  { minutes: 120, label: '2h' },
  { minutes: 180, label: '3h' },
];

const TRAVEL_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: null, label: 'Keine' },
  { value: 10, label: '10m' },
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 45, label: '45m' },
  { value: 60, label: '1h' },
  { value: 120, label: '2h' },
];

const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  none: 'Wiederholen',
  daily: 'Täglich',
  weekly: 'Wöchentlich',
  monthly: 'Monatlich',
  custom: 'Benutzerdef.',
};

interface CreateEventProps {
  eventToEdit?: EventWithAttendees | null;
  onEventSaved?: (savedEvent?: { start_time: string }) => void;
  initialDate?: Date | null;
}

export function CreateEvent({ eventToEdit, onEventSaved, initialDate }: CreateEventProps) {
  const { user, profile } = useAuth();
  const { relationships, loading: relLoading } = useRelationships();

  const formRef = useRef<HTMLFormElement>(null);
  const locationInputRef = useRef<HTMLInputElement>(null);
  const notesInputRef = useRef<HTMLTextAreaElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);

  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventColor, setEventColor] = useState<string>(profile?.calendar_color || 'hsl(217, 91%, 60%)');
  const [notes, setNotes] = useState<string>('');
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [isAllDay, setIsAllDay] = useState(false);
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>('none');
  const [recurrenceInterval, setRecurrenceInterval] = useState(1);
  const [recurrenceDays, setRecurrenceDays] = useState<string[]>([]);
  const [recurrenceEndDate, setRecurrenceEndDate] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [location, setLocation] = useState<string>('');
  const [travelTime, setTravelTime] = useState<number | null>(null);
  const [eventUrl, setEventUrl] = useState<string>('');
  const [isTentative, setIsTentative] = useState(false);
  const [alerts, setAlerts] = useState<string[]>([]);
  const [sharingStatus, setSharingStatus] = useState<Record<string, SharingRole>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [conflictingEvents, setConflictingEvents] = useState<EventConflict[]>([]);
  const [importedTimezone, setImportedTimezone] = useState<string | null>(null);
  const [openDetails, setOpenDetails] = useState<Set<DetailKey>>(() => new Set());

  const prefillAppliedRef = useRef(false);
  const startDateRef = useRef(startDate);
  startDateRef.current = startDate;

  // Single source of truth for attendees/viewers (fixes stale conflict checks & drafts).
  const activeAttendeeIds = useMemo(
    () =>
      Object.entries(sharingStatus)
        .filter(([, status]) => status === 'attendee')
        .map(([id]) => id),
    [sharingStatus],
  );
  const activeViewerIds = useMemo(
    () =>
      Object.entries(sharingStatus)
        .filter(([, status]) => status === 'viewer')
        .map(([id]) => id),
    [sharingStatus],
  );

  const conflictRange = useMemo(() => {
    const base = startDate ? new Date(`${startDate}T00:00:00`) : (initialDate || new Date());
    const startMs = Number.isNaN(base.getTime()) ? Date.now() : base.getTime();
    const rangeStart = new Date(startMs - (startDate ? 1 : 7) * 86_400_000);
    const endBase = endDate ? new Date(`${endDate}T23:59:59`) : new Date(startMs);
    const endMs = Number.isNaN(endBase.getTime()) ? startMs : endBase.getTime();
    const rangeEnd = new Date(endMs + (endDate ? 1 : 7) * 86_400_000);
    return { rangeStart, rangeEnd };
  }, [startDate, endDate, initialDate]);
  const { events } = useEvents(conflictRange);

  // Load event data when editing
  useEffect(() => {
    if (!eventToEdit) return;

    setEditingEventId(eventToEdit.id);
    setTitle(eventToEdit.title);

    const start = new Date(eventToEdit.start_time);
    const end = new Date(eventToEdit.end_time);

    setStartDate(formatDateForInput(start));
    setStartTime(start.toTimeString().slice(0, 5));
    setEndDate(formatDateForInput(end));
    setEndTime(end.toTimeString().slice(0, 5));
    setIsAllDay(eventToEdit.is_all_day);
    setRecurrenceType(eventToEdit.recurrence_type);
    setRecurrenceDays(eventToEdit.recurrence_days || []);
    setRecurrenceInterval(eventToEdit.recurrence_interval || 1);
    setRecurrenceEndDate(
      eventToEdit.recurrence_end_date ? eventToEdit.recurrence_end_date.split('T')[0] : '',
    );

    const status: Record<string, SharingRole> = {};
    (eventToEdit.attendees || []).forEach((id) => { status[id] = 'attendee'; });
    (eventToEdit.viewers || []).forEach((id) => { status[id] = 'viewer'; });
    setSharingStatus(status);

    setEventColor(
      eventToEdit.color || eventToEdit.creator_color || profile?.calendar_color || 'hsl(217, 91%, 60%)',
    );
    setNotes(eventToEdit.description || '');
    setLocation(eventToEdit.location || '');
    setTravelTime(eventToEdit.travel_time ? Number(eventToEdit.travel_time) || null : null);
    setEventUrl(eventToEdit.url || '');
    setIsTentative(eventToEdit.is_tentative || false);

    toast.info('Termin wird bearbeitet', {
      description: 'Ändere die Details und tippe auf Speichern.',
    });
  }, [eventToEdit, profile?.calendar_color]);

  // Listen for Free Time Finder slot prefill
  useEffect(() => {
    const handlePrefill = () => {
      const prefillData = localStorage.getItem('prefillEventData');
      if (!prefillData) return;
      try {
        const data = JSON.parse(prefillData) as {
          date: string;
          startTime: string;
          endTime: string;
          attendees?: string[];
        };
        setStartDate(data.date);
        setEndDate(data.date);
        const to24Hour = (t: string) => (/am|pm/i.test(t) ? convertTo24Hour(t) : t);
        setStartTime(to24Hour(data.startTime));
        setEndTime(to24Hour(data.endTime));
        const sharing: Record<string, SharingRole> = {};
        (data.attendees || []).forEach((id: string) => { sharing[id] = 'attendee'; });
        setSharingStatus(sharing);
        prefillAppliedRef.current = true;
        localStorage.removeItem('prefillEventData');
        toast.success('Zeitslot aus Free Time Finder übernommen');
      } catch (error) {
        console.error('Error parsing prefill data:', error);
      }
    };

    handlePrefill();
    window.addEventListener('navigateToCreateEvent', handlePrefill);
    return () => window.removeEventListener('navigateToCreateEvent', handlePrefill);
  }, []);

  // Smart date/time prefill from initialDate or today
  useEffect(() => {
    if (eventToEdit || prefillAppliedRef.current || startDateRef.current) return;

    const now = new Date();
    const baseDate = initialDate || now;
    const dateStr = formatDateForInput(baseDate);
    setStartDate(dateStr);
    setEndDate(dateStr);

    if (!isAllDay) {
      const suggested = suggestStartTime(now);
      setStartTime(suggested);
      setEndTime(addHours(suggested, 1));
    }
  }, [initialDate, eventToEdit, isAllDay]);

  // Restore saved draft on mount
  useEffect(() => {
    if (eventToEdit || initialDate) return;
    const savedDraft = localStorage.getItem('freecal_event_draft');
    if (!savedDraft) return;
    try {
      const draft = JSON.parse(savedDraft);
      toast('Ungespeicherter Entwurf gefunden', {
        description: `Titel: ${draft.title || '(Ohne Titel)'}`,
        action: {
          label: 'Wiederherstellen',
          onClick: () => {
            setTitle(draft.title || '');
            setNotes(draft.notes || '');
            setStartDate(draft.startDate || '');
            setEndDate(draft.endDate || '');
            setStartTime(draft.startTime || '');
            setEndTime(draft.endTime || '');
            setIsAllDay(draft.isAllDay || false);
            setLocation(draft.location || '');
            setTravelTime(draft.travelTime ?? null);
            setEventUrl(draft.eventUrl || '');
            setRecurrenceType(draft.recurrenceType || 'none');
            setRecurrenceDays(draft.recurrenceDays || []);
            setRecurrenceInterval(draft.recurrenceInterval || 1);
            const sharing: Record<string, SharingRole> = {};
            (draft.attendees || []).forEach((id: string) => { sharing[id] = 'attendee'; });
            (draft.viewers || []).forEach((id: string) => { sharing[id] = 'viewer'; });
            setSharingStatus(sharing);
            toast.success('Entwurf wiederhergestellt');
          },
        },
        duration: 8000,
      });
    } catch (e) {
      console.error('Failed to parse draft', e);
    }
  }, [eventToEdit, initialDate]);

  // Debounced draft auto-save (uses derived activeAttendeeIds / activeViewerIds)
  useEffect(() => {
    if (eventToEdit) return;
    const timer = setTimeout(() => {
      if (title || notes || location || activeAttendeeIds.length > 0 || activeViewerIds.length > 0) {
        const draftData = {
          title,
          notes,
          startDate,
          endDate,
          startTime,
          endTime,
          isAllDay,
          location,
          travelTime,
          eventUrl,
          recurrenceType,
          recurrenceDays,
          recurrenceInterval,
          attendees: activeAttendeeIds,
          viewers: activeViewerIds,
        };
        localStorage.setItem('freecal_event_draft', JSON.stringify(draftData));
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [
    title,
    notes,
    startDate,
    endDate,
    startTime,
    endTime,
    isAllDay,
    location,
    travelTime,
    eventUrl,
    recurrenceType,
    recurrenceDays,
    recurrenceInterval,
    activeAttendeeIds,
    activeViewerIds,
    eventToEdit,
  ]);

  // Live conflict detection (owner + non-declined attendees only; viewers never block time).
  useEffect(() => {
    if (!startDate || (!isAllDay && (!startTime || !endTime)) || !user) {
      setConflictingEvents([]);
      return;
    }

    try {
      const start = isAllDay
        ? new Date(`${startDate}T00:00:00`)
        : new Date(`${startDate}T${startTime}`);
      const end = isAllDay
        ? new Date(`${endDate || startDate}T23:59:59`)
        : new Date(`${endDate || startDate}T${endTime}`);

      setConflictingEvents(
        findConflictingEvents({
          events,
          start,
          end,
          currentUserId: user.id,
          selectedAttendeeIds: activeAttendeeIds,
          excludeEventId: editingEventId,
        }),
      );
    } catch {
      setConflictingEvents([]);
    }
  }, [startDate, startTime, endDate, endTime, isAllDay, events, editingEventId, activeAttendeeIds, user]);

  // Keep endDate >= startDate when creating
  useEffect(() => {
    if (eventToEdit || !startDate) return;
    setEndDate((prev) => (!prev || prev < startDate ? startDate : prev));
  }, [startDate, eventToEdit]);

  // Suggest +1h endTime if missing
  useEffect(() => {
    if (eventToEdit || isAllDay || !startTime) return;
    setEndTime((prev) => (prev ? prev : addHours(startTime, 1)));
  }, [startTime, isAllDay, eventToEdit]);

  // Save shortcut: Ctrl+S / Cmd+S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Active duration in minutes (for highlighting the matching duration chip)
  const currentDurationMinutes = useMemo(() => {
    if (isAllDay || !startDate || !startTime || !endTime) return null;
    const start = new Date(`${startDate}T${startTime}`);
    const end = new Date(`${endDate || startDate}T${endTime}`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    const diff = Math.round((end.getTime() - start.getTime()) / 60_000);
    return diff > 0 ? diff : null;
  }, [isAllDay, startDate, startTime, endDate, endTime]);

  const filledDetails = useMemo<Record<DetailKey, boolean>>(
    () => ({
      recurrence: recurrenceType !== 'none',
      location: Boolean(location.trim()),
      notes: Boolean(notes.trim()),
      travel: travelTime !== null,
      url: Boolean(eventUrl.trim()),
    }),
    [recurrenceType, location, notes, travelTime, eventUrl],
  );

  const isDetailVisible = (key: DetailKey) => openDetails.has(key) || filledDetails[key];
  const allDetailsExpanded = ALL_DETAIL_KEYS.every((k) => openDetails.has(k));

  const toggleDetail = (key: DetailKey) => {
    triggerHaptic(6);
    setOpenDetails((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else {
        next.add(key);
        // Focus text inputs smoothly on the next frame.
        setTimeout(() => {
          if (key === 'location') locationInputRef.current?.focus();
          else if (key === 'notes') notesInputRef.current?.focus();
          else if (key === 'url') urlInputRef.current?.focus();
        }, 40);
      }
      return next;
    });
  };

  const toggleAllDetails = () => {
    triggerHaptic(6);
    setOpenDetails(allDetailsExpanded ? new Set() : new Set(ALL_DETAIL_KEYS));
  };

  const applyQuickDate = (daysOffset: number) => {
    triggerHaptic(6);
    const target = getQuickDateOffset(daysOffset);
    setStartDate(target);
    if (!endDate || endDate < target || (!isAllDay && currentDurationMinutes && currentDurationMinutes < 1440)) {
      if (currentDurationMinutes && startTime && !isAllDay) {
        const next = addMinutesToDateTime(target, startTime, currentDurationMinutes);
        setEndDate(next.endDate);
        setEndTime(next.endTime);
      } else {
        setEndDate(target);
      }
    }
  };

  const applyDuration = (minutes: number) => {
    triggerHaptic(6);
    if (!startDate || !startTime) return;
    const next = addMinutesToDateTime(startDate, startTime, minutes);
    setEndDate(next.endDate);
    setEndTime(next.endTime);
    setErrors((prev) => ({ ...prev, endDate: '', endTime: '' }));
  };

  const applyTemplate = (template: 'after-work' | 'overnight' | 'day' | 'all-day') => {
    triggerHaptic(8);
    const baseDate = startDate || getQuickDateOffset(0);
    setStartDate(baseDate);

    if (template === 'all-day') {
      setEndDate(baseDate);
      setIsAllDay(true);
      return;
    }

    setIsAllDay(false);
    if (template === 'after-work') {
      setEndDate(baseDate);
      setStartTime('18:00');
      setEndTime('22:00');
    } else if (template === 'overnight') {
      const nextDay = new Date(`${baseDate}T00:00:00`);
      nextDay.setDate(nextDay.getDate() + 1);
      setEndDate(formatDateForInput(nextDay));
      setStartTime('18:00');
      setEndTime('08:00');
    } else if (template === 'day') {
      setEndDate(baseDate);
      setStartTime('09:00');
      setEndTime('17:00');
    }
    setErrors((prev) => ({ ...prev, endDate: '', endTime: '' }));
  };

  const applyParsedEvent = (parsed: ParsedEvent) => {
    setTitle(parsed.title);
    setNotes(parsed.description || '');
    setStartDate(parsed.startDate);
    setEndDate(parsed.endDate);
    setStartTime(parsed.startTime || '');
    setEndTime(parsed.endTime || '');
    setIsAllDay(parsed.isAllDay);

    if (parsed.recurrenceRule) {
      if (parsed.recurrenceRule.includes('FREQ=DAILY')) {
        setRecurrenceType('daily');
      } else if (parsed.recurrenceRule.includes('FREQ=WEEKLY')) {
        setRecurrenceType('weekly');
        if (parsed.byday && parsed.byday.length > 0) {
          const BYDAY_TO_JS_DAY: Record<string, string> = {
            SU: '0', MO: '1', TU: '2', WE: '3', TH: '4', FR: '5', SA: '6',
          };
          const days = parsed.byday
            .map((code) => BYDAY_TO_JS_DAY[code])
            .filter((d): d is string => !!d);
          if (days.length > 0) setRecurrenceDays(days);
        }
      } else if (parsed.recurrenceRule.includes('FREQ=MONTHLY')) {
        setRecurrenceType('monthly');
      } else {
        setRecurrenceType('custom');
      }

      const intervalMatch = parsed.recurrenceRule.match(/INTERVAL=(\d+)/i);
      if (intervalMatch) {
        const interval = parseInt(intervalMatch[1], 10);
        if (!Number.isNaN(interval) && interval > 0) setRecurrenceInterval(interval);
      }

      const untilMatch = parsed.recurrenceRule.match(/UNTIL=(\d{8})(?:T(\d{6})(Z)?)?/i);
      if (untilMatch) {
        const yyyymmdd = untilMatch[1];
        let endDateStr = `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
        if (untilMatch[2] && untilMatch[3]) {
          endDateStr = formatDateForInput(new Date(`${untilMatch[1]}T${untilMatch[2]}Z`));
        }
        setRecurrenceEndDate(endDateStr);
      }
    }

    if (parsed.timezone) setImportedTimezone(parsed.timezone);
    if (parsed.alerts) {
      localStorage.setItem('importedAlerts', JSON.stringify(parsed.alerts));
      setAlerts(parsed.alerts.map((a) => `${a.type}:${a.minutes}`));
    }
    if (parsed.attendees) localStorage.setItem('importedAttendees', JSON.stringify(parsed.attendees));
    if (parsed.isTentative !== undefined) {
      localStorage.setItem('importedIsTentative', JSON.stringify(parsed.isTentative));
      setIsTentative(parsed.isTentative);
    }
    if (parsed.url) {
      localStorage.setItem('importedUrl', parsed.url);
      setEventUrl(parsed.url);
    }
    if (parsed.location) {
      localStorage.setItem('importedLocation', parsed.location);
      setLocation(parsed.location);
    }

    toast.success('Termin importiert', {
      description: `${parsed.title} – prüfe die Details vor dem Speichern.`,
    });
  };

  const handleOCRSuccess = (data: OCREventData) => {
    setTitle(data.title);
    setStartDate(data.startDate);
    setEndDate(data.endDate);
    setIsAllDay(data.isAllDay);
    if (data.startTime) setStartTime(data.startTime);
    if (data.endTime) setEndTime(data.endTime);
    if (data.location) setLocation(data.location);
    if (data.description) setNotes(data.description);
    if (data.url) setEventUrl(data.url);
    if (data.isTentative !== undefined) setIsTentative(data.isTentative);

    toast.success('Aus Screenshot importiert', { description: data.title });
  };

  const resetForm = () => {
    localStorage.removeItem('freecal_event_draft');
    setErrors({});
    setEditingEventId(null);
    setTitle('');
    setNotes('');
    setStartDate('');
    setEndDate('');
    setStartTime('');
    setEndTime('');
    setIsAllDay(false);
    setRecurrenceType('none');
    setRecurrenceDays([]);
    setRecurrenceInterval(1);
    setRecurrenceEndDate('');
    setSharingStatus({});
    setEventColor(profile?.calendar_color || 'hsl(217, 91%, 60%)');
    setLocation('');
    setTravelTime(null);
    setEventUrl('');
    setIsTentative(false);
    setImportedTimezone(null);
    setOpenDetails(new Set());
    prefillAppliedRef.current = false;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setErrors({ title: 'Bitte einen Titel eingeben' });
      toast.error('Bitte einen Termintitel eingeben');
      return;
    }

    if (!startDate) {
      toast.error('Bitte ein Startdatum wählen');
      return;
    }

    if (!user) {
      toast.error('Du musst angemeldet sein, um Termine anzulegen');
      return;
    }

    const startDateTime = isAllDay
      ? new Date(startDate)
      : new Date(`${startDate}T${startTime}`);
    const endDateTime = isAllDay
      ? new Date(endDate || startDate)
      : new Date(`${endDate || startDate}T${endTime || startTime}`);

    const newErrors: Record<string, string> = {};
    if (isAllDay) {
      const startDateOnly = new Date(startDate).setHours(0, 0, 0, 0);
      const endDateOnly = new Date(endDate || startDate).setHours(0, 0, 0, 0);
      if (endDateOnly < startDateOnly) {
        newErrors.endDate = 'Enddatum darf nicht vor dem Startdatum liegen';
      }
    } else if (endDateTime <= startDateTime) {
      newErrors.endTime = 'Ende muss nach dem Beginn liegen';
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      toast.error(newErrors.endDate || newErrors.endTime || 'Bitte Eingaben prüfen');
      return;
    }

    setSaving(true);
    try {
      const startDateTimeIso = startDateTime.toISOString();
      const endDateTimeIso = endDateTime.toISOString();

      const eventData = {
        title: title.trim(),
        description: notes.trim() || null,
        start_time: startDateTimeIso,
        end_time: endDateTimeIso,
        is_all_day: isAllDay,
        color: eventColor,
        recurrence_type: recurrenceType,
        recurrence_days: recurrenceDays.length > 0 ? recurrenceDays : null,
        recurrence_interval: recurrenceType !== 'none' ? recurrenceInterval : null,
        recurrence_end_date: recurrenceEndDate || null,
        imported_from_device: false,
        location: location.trim() || null,
        travel_time: travelTime,
        url: eventUrl.trim() || null,
        is_tentative: isTentative,
        attendees: activeAttendeeIds,
        viewers: activeViewerIds,
      };

      if (editingEventId) {
        await updateEvent(editingEventId, user.id, eventData);
        toast.success('Termin aktualisiert');
      } else {
        await createEvent(user.id, eventData);
        toast.success('Termin erstellt');
      }
      triggerHaptic(12);
      resetForm();
      onEventSaved?.({ start_time: eventData.start_time });
    } catch (err) {
      console.error('Save error:', err);
      toast.error(`Fehler: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSetSharingStatus = (userId: string, status: SharingRole) => {
    setSharingStatus((prev) => ({ ...prev, [userId]: status }));
  };

  const handleToggleRecurrenceDay = (day: string) => {
    setRecurrenceDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  if (relLoading) {
    return (
      <div className="flex flex-col h-[100dvh] bg-background">
        <MobileHeader title={editingEventId ? 'Termin bearbeiten' : 'Neuer Termin'} />
        <div className="flex-1 overflow-y-auto px-4 pt-4 space-y-4">
          <Skeleton className="h-12 w-full rounded-xl" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-16 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const todayStr = getQuickDateOffset(0);
  const tomorrowStr = getQuickDateOffset(1);
  const nextWeekStr = getQuickDateOffset(7);

  const detailChips: Array<{
    key: DetailKey;
    label: string;
    Icon: typeof MapPin;
    active: boolean;
  }> = [
    {
      key: 'recurrence',
      label: recurrenceType !== 'none' ? RECURRENCE_LABELS[recurrenceType] : 'Wiederholen',
      Icon: Repeat,
      active: isDetailVisible('recurrence'),
    },
    { key: 'location', label: 'Ort', Icon: MapPin, active: isDetailVisible('location') },
    { key: 'notes', label: 'Notizen', Icon: StickyNote, active: isDetailVisible('notes') },
    {
      key: 'travel',
      label: travelTime !== null ? `Anfahrt ${travelTime >= 60 ? `${travelTime / 60}h` : `${travelTime}m`}` : 'Anfahrt',
      Icon: Car,
      active: isDetailVisible('travel'),
    },
    { key: 'url', label: 'Link', Icon: Link2, active: isDetailVisible('url') },
  ];

  return (
    <div className="flex flex-col h-[100dvh] bg-background">
      <MobileHeader
        title={editingEventId ? 'Termin bearbeiten' : 'Neuer Termin'}
        leftAction={
          editingEventId ? (
            <button
              type="button"
              className="text-sm text-muted-foreground hover:text-foreground"
              onClick={() => {
                resetForm();
                onEventSaved?.();
              }}
            >
              Abbrechen
            </button>
          ) : undefined
        }
        rightAction={
          <div className="flex items-center gap-1.5">
            {!editingEventId && (
              <ImportSection
                onImportParsedEvent={applyParsedEvent}
                onImportOCR={handleOCRSuccess}
              />
            )}
            <Button
              type="button"
              size="sm"
              className="h-8 px-3 text-xs"
              disabled={saving || !title.trim()}
              onClick={() => formRef.current?.requestSubmit()}
            >
              {saving && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              Speichern
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 pb-28">
        <form ref={formRef} onSubmit={handleSave} className="space-y-4 pt-3">
          {/* Title */}
          <div>
            <Input
              id="title"
              placeholder="Titel, z. B. Abendessen, Zahnarzt …"
              className={cn(
                'h-12 rounded-xl bg-card px-4 text-base font-semibold placeholder:font-normal',
                errors.title && 'border-red-500 focus-visible:ring-red-500',
              )}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
              }}
              required
              autoFocus={!editingEventId}
            />
            {errors.title && <p className="mt-1 px-1 text-xs text-red-500">{errors.title}</p>}
          </div>

          {/* Quick date & preset chips (new events only) */}
          {!editingEventId && (
            <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5">
              {[
                { label: 'Heute', active: startDate === todayStr, onClick: () => applyQuickDate(0) },
                { label: 'Morgen', active: startDate === tomorrowStr, onClick: () => applyQuickDate(1) },
                { label: '+1 Woche', active: startDate === nextWeekStr, onClick: () => applyQuickDate(7) },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.onClick}
                  className={cn(
                    'shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors active:scale-95',
                    chip.active
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-card border border-border text-foreground hover:bg-accent',
                  )}
                >
                  {chip.label}
                </button>
              ))}
              <span className="mx-0.5 self-center text-border">|</span>
              {[
                { label: 'Abend 18–22', onClick: () => applyTemplate('after-work') },
                { label: 'Über Nacht', onClick: () => applyTemplate('overnight') },
                { label: 'Tag 9–17', onClick: () => applyTemplate('day') },
                { label: 'Ganztag', onClick: () => applyTemplate('all-day') },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={preset.onClick}
                  className="shrink-0 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}

          {/* Imported timezone notice */}
          {importedTimezone && (
            <div className="rounded-xl border border-border bg-muted/30 px-3.5 py-2 text-xs text-muted-foreground">
              Importiert aus Zeitzone <span className="font-medium text-foreground">{importedTimezone}</span>. Zeiten bleiben lokal.
            </div>
          )}

          {/* Grouped iOS-style Time Card */}
          <div className="divide-y divide-border/70 rounded-2xl border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="all-day" className="cursor-pointer text-sm font-medium">
                  Ganztägig
                </Label>
              </div>
              <Switch id="all-day" checked={isAllDay} onCheckedChange={setIsAllDay} />
            </div>

            <div className="flex items-center gap-2 px-4 py-2.5">
              <Label htmlFor="start-date" className="w-14 shrink-0 text-xs font-medium text-muted-foreground">
                Beginn
              </Label>
              <Input
                id="start-date"
                type="date"
                className="h-9 flex-1 bg-background text-sm"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              {!isAllDay && (
                <Input
                  id="start-time"
                  type="time"
                  aria-label="Startzeit"
                  className="h-9 w-[104px] shrink-0 bg-background text-sm"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              )}
            </div>

            <div className="flex items-center gap-2 px-4 py-2.5">
              <Label htmlFor="end-date" className="w-14 shrink-0 text-xs font-medium text-muted-foreground">
                Ende
              </Label>
              <Input
                id="end-date"
                type="date"
                className={cn(
                  'h-9 flex-1 bg-background text-sm',
                  errors.endDate && 'border-red-500 focus-visible:ring-red-500',
                )}
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  if (errors.endDate) setErrors((prev) => ({ ...prev, endDate: '' }));
                }}
                required
              />
              {!isAllDay && (
                <Input
                  id="end-time"
                  type="time"
                  aria-label="Endzeit"
                  className={cn(
                    'h-9 w-[104px] shrink-0 bg-background text-sm',
                    errors.endTime && 'border-red-500 focus-visible:ring-red-500',
                  )}
                  value={endTime}
                  onChange={(e) => {
                    setEndTime(e.target.value);
                    if (errors.endTime) setErrors((prev) => ({ ...prev, endTime: '' }));
                  }}
                  required
                />
              )}
            </div>

            {!isAllDay && (
              <div className="flex items-center gap-1.5 px-4 py-2.5">
                <span className="w-14 shrink-0 text-xs font-medium text-muted-foreground">Dauer</span>
                <div className="flex flex-wrap gap-1.5">
                  {DURATION_CHIPS.map((chip) => {
                    const active = currentDurationMinutes === chip.minutes;
                    return (
                      <button
                        key={chip.minutes}
                        type="button"
                        onClick={() => applyDuration(chip.minutes)}
                        className={cn(
                          'rounded-full px-2.5 py-1 text-xs font-medium transition-colors active:scale-95',
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {(errors.endDate || errors.endTime) && (
            <p className="px-1 text-xs text-red-500">{errors.endDate || errors.endTime}</p>
          )}

          {/* Live Conflict Warning */}
          {conflictingEvents.length > 0 && (
            <div className="flex flex-col gap-1 rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-red-600 dark:text-red-400 animate-in fade-in slide-in-from-top-1">
              <div className="flex items-center gap-2 text-sm font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Konflikt mit {conflictingEvents.length}{' '}
                  {conflictingEvents.length === 1 ? 'Termin' : 'Terminen'}
                </span>
              </div>
              <ul className="list-disc list-inside pl-5 text-xs opacity-90">
                {conflictingEvents.slice(0, 3).map(({ event: e, conflictingUserIds }) => {
                  const who = conflictingUserIds
                    .map((uid) =>
                      uid === user?.id
                        ? 'Du'
                        : relationships.find((r) => r.profile.id === uid)?.profile.display_name.split(' ')[0] || 'Teilnehmer',
                    )
                    .join(', ');
                  return (
                    <li key={e.id}>
                      {e.title} (
                      {new Date(e.start_time).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                      {' – '}
                      {new Date(e.end_time).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                      ) · {who}
                    </li>
                  );
                })}
                {conflictingEvents.length > 3 && <li>+ {conflictingEvents.length - 3} weitere</li>}
              </ul>
            </div>
          )}

          {/* Participants */}
          <ParticipantsSection
            relationships={relationships}
            sharingStatus={sharingStatus}
            onSetSharingStatus={handleSetSharingStatus}
          />

          {/* Detail Chip Bar + On-Demand Detail Fields */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Weitere Details
              </span>
              <button
                type="button"
                onClick={toggleAllDetails}
                className="inline-flex items-center gap-0.5 text-xs font-medium text-primary hover:underline"
              >
                {allDetailsExpanded ? 'Weniger' : 'Alle anzeigen'}
                <ChevronDown
                  className={cn('h-3.5 w-3.5 transition-transform', allDetailsExpanded && 'rotate-180')}
                />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {detailChips.map(({ key, label, Icon, active }) => {
                const hasValue = filledDetails[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleDetail(key)}
                    aria-expanded={active}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors active:scale-95',
                      hasValue
                        ? 'bg-primary text-primary-foreground'
                        : active
                          ? 'bg-primary/15 text-primary ring-1 ring-primary/40'
                          : 'border border-border bg-card text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setIsTentative((prev) => !prev);
                }}
                aria-pressed={isTentative}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors active:scale-95',
                  isTentative
                    ? 'bg-amber-500/20 text-amber-700 ring-1 ring-amber-500/40 dark:text-amber-300'
                    : 'border border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                Vorläufig
              </button>
            </div>

            {/* Expanded Detail Cards */}
            {isDetailVisible('recurrence') && (
              <div className="rounded-2xl border border-border bg-card p-3.5 space-y-2 animate-in fade-in slide-in-from-top-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Repeat className="h-3.5 w-3.5" />
                  Wiederholung
                </div>
                <RecurrenceSection
                  recurrenceType={recurrenceType}
                  setRecurrenceType={setRecurrenceType}
                  recurrenceDays={recurrenceDays}
                  onToggleRecurrenceDay={handleToggleRecurrenceDay}
                  recurrenceInterval={recurrenceInterval}
                  setRecurrenceInterval={setRecurrenceInterval}
                  recurrenceEndDate={recurrenceEndDate}
                  setRecurrenceEndDate={setRecurrenceEndDate}
                  startDate={startDate}
                />
              </div>
            )}

            {isDetailVisible('location') && (
              <div className="rounded-2xl border border-border bg-card p-3.5 space-y-2 animate-in fade-in slide-in-from-top-1">
                <Label htmlFor="location" className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  Ort
                </Label>
                <Input
                  ref={locationInputRef}
                  id="location"
                  placeholder="Adresse, Restaurant, Raum …"
                  className="h-9 bg-background text-sm"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            )}

            {isDetailVisible('notes') && (
              <div className="rounded-2xl border border-border bg-card p-3.5 space-y-2 animate-in fade-in slide-in-from-top-1">
                <Label htmlFor="description" className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <StickyNote className="h-3.5 w-3.5" />
                  Notizen
                </Label>
                <Textarea
                  ref={notesInputRef}
                  id="description"
                  placeholder="Details oder Hinweise …"
                  className="min-h-20 resize-none bg-background text-sm"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            )}

            {isDetailVisible('travel') && (
              <div className="rounded-2xl border border-border bg-card p-3.5 space-y-2 animate-in fade-in slide-in-from-top-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Car className="h-3.5 w-3.5" />
                  Anfahrt vor dem Termin
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TRAVEL_OPTIONS.map((opt) => {
                    const active = travelTime === opt.value;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setTravelTime(opt.value);
                        }}
                        className={cn(
                          'rounded-full px-3 py-1 text-xs font-medium transition-colors active:scale-95',
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {isDetailVisible('url') && (
              <div className="rounded-2xl border border-border bg-card p-3.5 space-y-2 animate-in fade-in slide-in-from-top-1">
                <Label htmlFor="event-url" className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Link2 className="h-3.5 w-3.5" />
                  Link / Meeting-URL
                </Label>
                <Input
                  ref={urlInputRef}
                  id="event-url"
                  type="url"
                  placeholder="https://…"
                  className="h-9 bg-background text-sm"
                  value={eventUrl}
                  onChange={(e) => setEventUrl(e.target.value)}
                />
              </div>
            )}

            {alerts.length > 0 && (
              <div className="rounded-2xl border border-border bg-card p-3.5 space-y-2">
                <Label className="text-xs font-semibold text-muted-foreground">Importierte Erinnerungen</Label>
                <Textarea
                  className="min-h-12 resize-none bg-background text-sm"
                  value={alerts.join('\n')}
                  onChange={(e) => setAlerts(e.target.value.split('\n'))}
                />
              </div>
            )}
          </div>

          {/* Primary Bottom Submit Action */}
          <div className="space-y-2 pt-2">
            <Button type="submit" className="w-full h-11 rounded-xl font-semibold" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {editingEventId ? 'Speichern…' : 'Erstellen…'}
                </>
              ) : (
                <>
                  <Calendar className="mr-2 h-4 w-4" />
                  {editingEventId ? 'Änderungen speichern' : 'Termin erstellen'}
                </>
              )}
            </Button>
            {editingEventId && (
              <Button
                type="button"
                variant="outline"
                className="w-full rounded-xl"
                onClick={() => {
                  resetForm();
                  onEventSaved?.();
                }}
              >
                Abbrechen
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
