import { Fragment, memo, useMemo } from 'react';
import { CalendarEvent } from '@/data/mockData';
import { getCalendarDays, getWeekDays, isSameDay, isToday } from '@/utils/dateUtils';
import { getISOWeek } from 'date-fns';
import { cn } from '@/lib/utils';

interface MonthViewProps {
  year: number;
  month: number;
  events: CalendarEvent[];
  selectedDate: Date | null;
  onDateSelect: (date: Date) => void;
  onQuickCreate?: (date: Date) => void;
}

const EMPTY_EVENTS: CalendarEvent[] = [];

/** Format a local Date as a YYYY-MM-DD lookup key. */
export function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Index events into a Map keyed by local YYYY-MM-DD once per month/events
 * change instead of filtering all events inside every calendar cell.
 */
export function indexEventsByDay(
  events: CalendarEvent[],
  rangeStart: Date,
  rangeEnd: Date,
): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  const minDay = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate());
  const maxDay = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), rangeEnd.getDate());

  for (const event of events) {
    const startRaw = new Date(event.startDate);
    const endRaw = new Date(event.endDate);
    const startDay = new Date(startRaw.getFullYear(), startRaw.getMonth(), startRaw.getDate());
    const endDay = new Date(endRaw.getFullYear(), endRaw.getMonth(), endRaw.getDate());

    const cursor = startDay < minDay ? new Date(minDay) : startDay;
    const stop = endDay > maxDay ? maxDay : endDay;

    while (cursor <= stop) {
      const key = toLocalDayKey(cursor);
      const bucket = map.get(key);
      if (bucket) {
        bucket.push(event);
      } else {
        map.set(key, [event]);
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  return map;
}

function getEventColor(event: CalendarEvent): string {
  const hasRelationshipAttendees = event.attendeeIds.some(attendeeId => attendeeId !== event.userId);
  return hasRelationshipAttendees ? 'hsl(45, 90%, 55%)' : event.color;
}

export const MonthView = memo(function MonthView({
  year,
  month,
  events,
  selectedDate,
  onDateSelect,
  onQuickCreate,
}: MonthViewProps) {
  const days = useMemo(() => getCalendarDays(year, month), [year, month]);
  const weekDays = useMemo(() => getWeekDays(), []);

  // ISO calendar week number per grid row, computed from the row's Monday.
  const weekNumbers = useMemo(() => {
    const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-based
    return Array.from(
      { length: Math.ceil(days.length / 7) },
      (_, row) => getISOWeek(new Date(year, month, 1 - firstDayIndex + row * 7))
    );
  }, [year, month, days.length]);

  const eventsByDay = useMemo(
    () => indexEventsByDay(events, new Date(year, month, 1), new Date(year, month + 1, 0)),
    [events, year, month]
  );

  return (
    <div className="bg-card rounded-xl p-4 shadow-sm">
      {/* Week day headers (corner cell sits above the KW column) */}
      <div className="grid grid-cols-[1.25rem_repeat(7,minmax(0,1fr))] gap-1 mb-3">
        <div className="text-center text-[10px] font-medium text-muted-foreground py-2 select-none">
          KW
        </div>
        {weekDays.map(day => (
          <div key={day} className="text-center text-xs font-medium text-muted-foreground py-2">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid with a slim ISO-week gutter on the left */}
      <div className="grid grid-cols-[1.25rem_repeat(7,minmax(0,1fr))] gap-1">
        {days.map((date, index) => {
          const dayEvents = date ? (eventsByDay.get(toLocalDayKey(date)) ?? EMPTY_EVENTS) : EMPTY_EVENTS;
          const isSelected = date ? selectedDate && isSameDay(date, selectedDate) : false;
          const isCurrentDay = date ? isToday(date) : false;

          return (
            <Fragment key={index}>
              {index % 7 === 0 && (
                <div className="flex items-start justify-center pt-1.5 text-[10px] leading-none text-muted-foreground select-none">
                  {weekNumbers[index / 7]}
                </div>
              )}
              {!date ? (
                <div className="aspect-square" />
              ) : (
                <button
                  onClick={() => onDateSelect(date)}
                  className={cn(
                    'aspect-square rounded-lg p-1 flex flex-col items-center justify-start transition-all relative group touch-manipulation',
                    'hover:bg-accent active:scale-95',
                    isSelected && 'bg-primary text-primary-foreground hover:bg-primary',
                    isCurrentDay && !isSelected && 'border-2 border-primary'
                  )}
                >
                  {/* Quick Create Button (Desktop hover) */}
                  <div
                    role="button"
                    className="absolute top-0.5 right-0.5 w-4 h-4 bg-primary rounded-full opacity-0 group-hover:opacity-100 transition-opacity hidden md:flex items-center justify-center text-[10px] text-primary-foreground z-10 hover:scale-110 shadow-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickCreate?.(date);
                    }}
                    title="Create event on this date"
                  >
                    +
                  </div>
                  <span className={cn(
                    'text-sm font-medium mb-0.5',
                    isSelected && 'text-primary-foreground',
                    !isSelected && isCurrentDay && 'text-primary font-bold'
                  )}>
                    {date.getDate()}
                  </span>

                  {/* Event indicators */}
                  {dayEvents.length > 0 && (
                    <div className="flex gap-0.5 flex-wrap justify-center">
                      {dayEvents.slice(0, 3).map((event) => (
                        <div
                          key={event.id}
                          className={cn(
                            'w-1 h-1 rounded-full',
                            isSelected && 'opacity-80'
                          )}
                          style={{
                            backgroundColor: isSelected ? '#ffffff' : getEventColor(event)
                          }}
                        />
                      ))}
                      {dayEvents.length > 3 && (
                        <span className={cn('text-[8px]', isSelected ? 'text-primary-foreground' : 'text-muted-foreground')}>
                          +{dayEvents.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
});
