import { CalendarEvent, getUserById } from '@/data/mockData';
import { formatTime, formatDate } from '@/utils/dateUtils';
import { cn } from '@/lib/utils';
import { Clock, Users, Repeat, Calendar, Eye, MapPin, Link, Navigation } from 'lucide-react';

interface EventCardProps {
  event: CalendarEvent;
  onClick?: () => void;
}

const WEEKDAY_SHORT_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'] as const;

export function EventCard({ event, onClick }: EventCardProps) {
  const creator = getUserById(event.userId);

  // Check if event has relationship attendees (attendees other than the creator)
  const hasRelationshipAttendees = event.attendeeIds.some(attendeeId => attendeeId !== event.userId);

  // Use gold color if event has relationship attendees, otherwise use creator/event color
  const eventColor = hasRelationshipAttendees ? 'hsl(45, 90%, 55%)' : event.color;

  // Check if event spans multiple days
  const isMultiDay = formatDate(event.startDate) !== formatDate(event.endDate);

  // Convert HSL color to hsla for subtle card background
  const getBackgroundColor = (color: string, isViewer?: boolean) => {
    const hslMatch = color.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/);
    if (hslMatch) {
      const [, h, s, l] = hslMatch;
      const opacity = isViewer ? 0.075 : 0.15;
      return `hsla(${h}, ${s}%, ${l}%, ${opacity})`;
    }
    return color;
  };

  // Format recurrence info concisely in German
  const getRecurrenceText = () => {
    if (!event.recurrence) return null;

    const { frequency, endDate, daysOfWeek } = event.recurrence;
    const frequencyLabels: Record<string, string> = {
      daily: 'Täglich',
      weekly: 'Wöchentlich',
      monthly: 'Monatlich',
      custom: 'Benutzerdefiniert',
    };

    let freqText = frequencyLabels[frequency] || frequency;
    if (daysOfWeek && daysOfWeek.length > 0) {
      const validDays = daysOfWeek
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        .map((d) => WEEKDAY_SHORT_DE[d]);
      if (validDays.length > 0) {
        freqText = validDays.join(', ');
      }
    }

    if (endDate) {
      return `${freqText} bis ${endDate.toLocaleDateString('de-DE')}`;
    }

    return freqText;
  };

  const firstLineDescription = event.description?.split('\n')[0]?.trim();

  const userStatus = event.isViewer
    ? { icon: Eye, text: 'Nur sichtbar', color: 'text-emerald-500' }
    : event.attendeeIds && event.attendeeIds.length > 0
      ? { icon: Users, text: 'Dabei', color: 'text-blue-500' }
      : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'w-full min-w-0 overflow-hidden text-left p-3 rounded-lg border-l-4 transition-all hover:scale-[1.01] active:scale-[0.99] text-foreground',
        event.isValentineEvent && 'valentine-event-card',
        event.isBirthdayEvent && 'birthday-event-card'
      )}
      style={{
        backgroundColor: getBackgroundColor(eventColor, event.isViewer),
        borderColor: eventColor,
        transition: 'var(--transition-smooth)'
      }}
    >
      {/* Event Title */}
      <h3 className="font-semibold text-sm leading-tight mb-2 break-words [overflow-wrap:anywhere] pr-14">
        {event.title}
      </h3>

      <div className="space-y-1 min-w-0">
        {/* Line 1: Date + Time + Tentative */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap min-w-0">
          <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
            <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">
              {isMultiDay
                ? `${formatDate(event.startDate)} – ${formatDate(event.endDate)}`
                : formatDate(event.startDate)}
            </span>
          </span>

          <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
            <Clock className="w-3.5 h-3.5 flex-shrink-0" />
            {!event.isAllDay ? (
              <span>
                {formatTime(event.startDate)} – {formatTime(event.endDate)}
              </span>
            ) : (
              <span>Ganztägig</span>
            )}
          </span>

          {event.isTentative && (
            <span className="inline-flex items-center gap-1.5">
              <span>•</span>
              <span className="text-amber-500 italic">Vorläufig</span>
            </span>
          )}
        </div>

        {/* Line 2: Attendee/Viewer status + Location + Travel + Creator */}
        <div className="flex items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground flex-wrap min-w-0">
          {userStatus && (
            <span className={cn('inline-flex items-center gap-1 flex-shrink-0', userStatus.color)}>
              <userStatus.icon className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{userStatus.text}</span>
            </span>
          )}

          {event.location && (
            <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
              {userStatus && <span className="flex-shrink-0">•</span>}
              <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">{event.location}</span>
            </span>
          )}

          {event.travelTime && (
            <span className="inline-flex items-center gap-1 flex-shrink-0">
              {(userStatus || event.location) && <span>•</span>}
              <Navigation className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{event.travelTime} Min. Anfahrt</span>
            </span>
          )}

          <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
            {(userStatus || event.location || event.travelTime) && <span className="flex-shrink-0">•</span>}
            <span
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: event.color }}
            />
            <span className="truncate">{event.creatorName || creator?.name || 'Unbekannt'}</span>
          </span>
        </div>

        {/* Line 3: Recurrence + URL + First line of description */}
        {(event.recurrence || event.url || firstLineDescription) && (
          <div className="flex items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground flex-wrap min-w-0">
            {event.recurrence && (
              <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                <Repeat className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate">{getRecurrenceText()}</span>
              </span>
            )}

            {event.url && (
              <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                {event.recurrence && <span className="flex-shrink-0">•</span>}
                <Link className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate">{event.url}</span>
              </span>
            )}

            {firstLineDescription && (
              <span className="inline-flex items-center gap-1 min-w-0 max-w-full flex-1 basis-32">
                {(event.recurrence || event.url) && <span className="flex-shrink-0">•</span>}
                <span className="truncate min-w-0">{firstLineDescription}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </button>
  );
}
