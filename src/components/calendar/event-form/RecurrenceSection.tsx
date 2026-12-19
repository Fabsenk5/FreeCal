import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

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

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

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
    <>
      {/* Recurrence toggle */}
      <div className="flex items-center justify-between bg-card p-4 rounded-lg">
        <Label htmlFor="recurrence" className="cursor-pointer">
          Recurring event
        </Label>
        <Switch
          id="recurrence"
          checked={recurrenceType !== 'none'}
          onCheckedChange={() =>
            setRecurrenceType((prev) => (prev === 'none' ? 'daily' : 'none'))
          }
        />
      </div>

      {/* Recurrence options */}
      {recurrenceType !== 'none' && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="recurrence-type">Recurrence Pattern</Label>
            <Select
              value={recurrenceType}
              onValueChange={(value: RecurrenceType) => setRecurrenceType(value)}
            >
              <SelectTrigger className="bg-card">
                <SelectValue placeholder="Select pattern" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {recurrenceType === 'weekly' && (
            <div className="space-y-2">
              <Label>Repeat on</Label>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAY_LABELS.map((day, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => onToggleRecurrenceDay(index.toString())}
                    className={`aspect-square rounded-lg transition-colors text-sm font-medium ${
                      recurrenceDays.includes(index.toString())
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-card hover:bg-accent'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          )}

          {recurrenceType === 'custom' && (
            <div className="bg-muted/50 p-4 rounded-lg">
              <div className="space-y-2">
                <Label htmlFor="interval">Repeat every (days)</Label>
                <Input
                  id="interval"
                  type="number"
                  min="1"
                  value={recurrenceInterval}
                  onChange={(e) => setRecurrenceInterval(parseInt(e.target.value, 10))}
                  className="bg-card"
                />
              </div>
            </div>
          )}

          {/* Recurrence End Date */}
          <div className="space-y-2">
            <Label htmlFor="recurrence-end">Ends by (optional)</Label>
            <Input
              id="recurrence-end"
              type="date"
              className="bg-card"
              value={recurrenceEndDate}
              onChange={(e) => setRecurrenceEndDate(e.target.value)}
              min={startDate}
            />
            <p className="text-xs text-muted-foreground">
              Leave empty for no end date
            </p>
          </div>
        </div>
      )}
    </>
  );
}
