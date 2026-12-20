import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export type RecurrenceType = 'daily' | 'weekly' | 'monthly' | 'custom' | 'none';

interface RecurrenceSectionProps {
  recurrenceType: RecurrenceType;
  setRecurrenceType: React.Dispatch<React.SetStateAction<RecurrenceType>>;
  recurrenceDays: string[];
  onToggleRecurrenceDay: (day: string) => void;
  recurrenceInterval: number;
  setRecurrenceInterval: (interval: number) => void;
  recurrenceEndDate: string;
  setRecurrenceEndDate: (date: string) => void;
  startDate: string;
}

const PATTERN_OPTIONS: Array<{ id: RecurrenceType; label: string }> = [
  { id: 'none', label: 'Keine' },
  { id: 'daily', label: 'Täglich' },
  { id: 'weekly', label: 'Wöchentlich' },
  { id: 'monthly', label: 'Monatlich' },
  { id: 'custom', label: 'Benutzerdefiniert' },
];

// Monday-first German labels mapped to JS Date.getDay() string codes ('0'=Sun .. '6'=Sat).
const WEEKDAY_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '1', label: 'Mo' },
  { value: '2', label: 'Di' },
  { value: '3', label: 'Mi' },
  { value: '4', label: 'Do' },
  { value: '5', label: 'Fr' },
  { value: '6', label: 'Sa' },
  { value: '0', label: 'So' },
];

export function RecurrenceSection({
  recurrenceType,
  setRecurrenceType,
  recurrenceDays,
  onToggleRecurrenceDay,
  recurrenceInterval,
  setRecurrenceInterval,
  recurrenceEndDate,
  setRecurrenceEndDate,
  startDate,
}: RecurrenceSectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {PATTERN_OPTIONS.map((opt) => {
          const active = recurrenceType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRecurrenceType(opt.id)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition-colors active:scale-95',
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

      {recurrenceType === 'weekly' && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Wiederholen an</Label>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAY_OPTIONS.map((day) => {
              const active = recurrenceDays.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => onToggleRecurrenceDay(day.value)}
                  className={cn(
                    'h-9 rounded-lg text-xs font-semibold transition-colors active:scale-95',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted/70 text-foreground hover:bg-accent',
                  )}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {recurrenceType === 'custom' && (
        <div className="flex items-center gap-2">
          <Label htmlFor="interval" className="text-xs text-muted-foreground whitespace-nowrap">
            Alle
          </Label>
          <Input
            id="interval"
            type="number"
            min="1"
            value={Number.isFinite(recurrenceInterval) ? recurrenceInterval : 1}
            onChange={(e) => {
              const parsed = parseInt(e.target.value, 10);
              setRecurrenceInterval(Number.isNaN(parsed) || parsed < 1 ? 1 : parsed);
            }}
            className="h-9 w-20 bg-background text-sm"
          />
          <span className="text-xs text-muted-foreground">Tage</span>
        </div>
      )}

      {recurrenceType !== 'none' && (
        <div className="space-y-1">
          <Label htmlFor="recurrence-end" className="text-xs text-muted-foreground">
            Endet am (optional)
          </Label>
          <Input
            id="recurrence-end"
            type="date"
            className="h-9 bg-background text-sm"
            value={recurrenceEndDate}
            onChange={(e) => setRecurrenceEndDate(e.target.value)}
            min={startDate}
          />
          <p className="text-[11px] text-muted-foreground">
            Leer lassen für unbegrenzt
          </p>
        </div>
      )}
    </div>
  );
}
