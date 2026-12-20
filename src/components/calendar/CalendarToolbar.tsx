import { ChevronLeft, ChevronRight, Loader2, Search, X } from 'lucide-react';
import { getMonthName, formatDate } from '@/utils/dateUtils';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface CalendarPersonOption {
  id: string;
  label: string;
  color: string;
}

export interface CalendarSearchHit {
  id: string;
  title: string;
  start_time: string;
  location?: string | null;
  color?: string | null;
}

interface CalendarToolbarProps {
  year: number;
  month: number;
  onYearChange: (year: number) => void;
  onMonthChange: (month: number) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  showTodayButton?: boolean;
  onGoToday?: () => void;
  people: CalendarPersonOption[];
  selectedPersonId: string | null;
  onSelectPerson: (personId: string | null) => void;
  searchOpen: boolean;
  onToggleSearch: () => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  searchHits: CalendarSearchHit[];
  onSelectSearchHit: (hit: CalendarSearchHit) => void;
  onSearchAllMonths?: () => void;
  globalSearchLoading?: boolean;
  isGlobalSearchActive?: boolean;
}

const YEAR_OPTIONS = [2025, 2026, 2027, 2028];

export function CalendarToolbar({
  year,
  month,
  onYearChange,
  onMonthChange,
  onPrevMonth,
  onNextMonth,
  showTodayButton,
  onGoToday,
  people,
  selectedPersonId,
  onSelectPerson,
  searchOpen,
  onToggleSearch,
  searchQuery,
  onSearchQueryChange,
  searchHits,
  onSelectSearchHit,
  onSearchAllMonths,
  globalSearchLoading,
  isGlobalSearchActive,
}: CalendarToolbarProps) {
  return (
    <div className="py-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Select value={month.toString()} onValueChange={v => onMonthChange(parseInt(v, 10))}>
            <SelectTrigger className="w-[132px] bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => (
                <SelectItem key={i} value={i.toString()}>
                  {getMonthName(i)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={year.toString()} onValueChange={v => onYearChange(parseInt(v, 10))}>
            <SelectTrigger className="w-[92px] bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {YEAR_OPTIONS.map(y => (
                <SelectItem key={y} value={y.toString()}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {showTodayButton && onGoToday && (
            <button
              type="button"
              onClick={onGoToday}
              className="rounded-lg bg-primary/10 px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
            >
              Heute
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSearch}
            aria-label={searchOpen ? 'Suche schließen' : 'Termine suchen'}
            className={cn(
              'p-2 hover:bg-accent rounded-lg transition-colors',
              searchOpen && 'bg-accent text-primary',
            )}
          >
            {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Vorheriger Monat"
            className="p-2 hover:bg-accent rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Nächster Monat"
            className="p-2 hover:bg-accent rounded-lg transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Person filter chips (toggles back to all when clicking the active chip) */}
      {people.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onSelectPerson(null)}
            className={cn(
              'shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
              selectedPersonId === null
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            Alle
          </button>
          {people.map(person => {
            const active = selectedPersonId === person.id;
            return (
              <button
                key={person.id}
                type="button"
                onClick={() => onSelectPerson(active ? null : person.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? '#ffffff' : person.color }}
                />
                {person.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Compact inline search bar + results */}
      {searchOpen && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={e => onSearchQueryChange(e.target.value)}
              placeholder="Termin suchen (Titel, Ort, Notiz …)"
              className="h-9 bg-card pl-9 pr-8 text-sm"
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Suche leeren"
                onClick={() => onSearchQueryChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {searchQuery.trim() && (
            <div className="rounded-xl border border-border bg-card p-2 shadow-sm space-y-1.5">
              {isGlobalSearchActive && (
                <div className="px-2 pt-0.5 text-[11px] font-medium text-muted-foreground">
                  Ergebnisse aus allen Zeiträumen
                </div>
              )}
              {searchHits.length === 0 ? (
                <p className="px-2 py-2 text-xs text-muted-foreground">
                  {isGlobalSearchActive
                    ? 'Keine Termine gefunden.'
                    : 'Keine Termine im aktuellen Zeitraum gefunden.'}
                </p>
              ) : (
                <div className="max-h-52 divide-y divide-border overflow-y-auto">
                  {searchHits.slice(0, 20).map(hit => (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => onSelectSearchHit(hit)}
                      className="flex w-full items-center gap-2.5 px-2 py-2 text-left transition-colors hover:bg-accent rounded-lg"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: hit.color || 'hsl(217, 91%, 60%)' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{hit.title}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {formatDate(new Date(hit.start_time))}
                          {hit.location ? ` · ${hit.location}` : ''}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {onSearchAllMonths && !isGlobalSearchActive && (
                <button
                  type="button"
                  onClick={onSearchAllMonths}
                  disabled={globalSearchLoading}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border py-1.5 text-xs font-medium text-primary hover:bg-accent transition-colors disabled:opacity-60"
                >
                  {globalSearchLoading && <Loader2 className="h-3 w-3 animate-spin" />}
                  In allen Monaten suchen
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
