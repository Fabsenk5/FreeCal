import { Heart, PartyPopper, Snowflake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useValentine } from '@/contexts/ValentineContext';
import { useBirthday } from '@/contexts/BirthdayContext';
import { useChristmas } from '@/contexts/ChristmasContext';

export function AdminValentineToggle() {
  const { devModeEnabled, toggleDevMode } = useValentine();

  return (
    <div className="bg-gradient-to-r from-pink-50 to-red-50 dark:from-pink-950/20 dark:to-red-950/20 p-4 rounded-xl border border-pink-200 dark:border-pink-800">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Heart className={`w-5 h-5 ${devModeEnabled ? 'text-red-500 fill-red-500 animate-pulse' : 'text-muted-foreground'}`} />
          <div>
            <h3 className="text-sm font-semibold text-pink-700 dark:text-pink-300">Valentine's Test Mode</h3>
            <p className="text-xs text-muted-foreground">Force enable Valentine's features globally for this session</p>
          </div>
        </div>
        <Button
          variant={devModeEnabled ? 'default' : 'outline'}
          size="sm"
          onClick={toggleDevMode}
          className={devModeEnabled ? 'bg-red-500 hover:bg-red-600 border-0' : 'border-pink-200 hover:border-pink-300'}
        >
          {devModeEnabled ? 'Deactivate' : 'Activate'}
        </Button>
      </div>
    </div>
  );
}

export function AdminBirthdayToggle() {
  const { devModeEnabled, toggleDevMode } = useBirthday();

  return (
    <div className="bg-gradient-to-r from-fuchsia-50 to-purple-50 dark:from-fuchsia-950/20 dark:to-purple-950/20 p-4 rounded-xl border border-fuchsia-200 dark:border-fuchsia-800 mt-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PartyPopper className={`w-5 h-5 ${devModeEnabled ? 'text-fuchsia-500 animate-bounce' : 'text-muted-foreground'}`} />
          <div>
            <h3 className="text-sm font-semibold text-fuchsia-700 dark:text-fuchsia-300">Birthday Test Mode</h3>
            <p className="text-xs text-muted-foreground">Force enable Birthday features globally for this session</p>
          </div>
        </div>
        <Button
          variant={devModeEnabled ? 'default' : 'outline'}
          size="sm"
          onClick={toggleDevMode}
          className={devModeEnabled ? 'bg-fuchsia-500 hover:bg-fuchsia-600 border-0 text-white' : 'border-fuchsia-200 hover:border-fuchsia-300'}
        >
          {devModeEnabled ? 'Deactivate' : 'Activate'}
        </Button>
      </div>
    </div>
  );
}

export function AdminChristmasToggle() {
  const { isChristmasMode, isInSeason, override, toggleChristmasMode, resetOverride } = useChristmas();

  const statusText =
    override === 'on'
      ? 'Manuell aktiviert (Schnee, Sternschnuppen & Schlitten)'
      : override === 'off'
        ? isInSeason
          ? 'Manuell deaktiviert (trotz Weihnachtszeit)'
          : 'Deaktiviert'
        : isInSeason
          ? 'Automatisch aktiv (1.–26. Dezember)'
          : 'Inaktiv (automatisch ab 1. Dezember)';

  return (
    <div className="bg-gradient-to-r from-sky-50 to-emerald-50 dark:from-sky-950/30 dark:to-emerald-950/20 p-4 rounded-xl border border-sky-200 dark:border-sky-800 mt-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Snowflake
            className={`w-5 h-5 shrink-0 ${
              isChristmasMode ? 'text-sky-500 animate-spin [animation-duration:8s]' : 'text-muted-foreground'
            }`}
          />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-sky-700 dark:text-sky-300">Weihnachtsmodus</h3>
            <p className="text-xs text-muted-foreground">{statusText}</p>
            {override !== 'auto' && (
              <button
                type="button"
                onClick={resetOverride}
                className="mt-0.5 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                Zurück auf Automatik
              </button>
            )}
          </div>
        </div>
        <Button
          variant={isChristmasMode ? 'default' : 'outline'}
          size="sm"
          onClick={toggleChristmasMode}
          className={
            isChristmasMode
              ? 'bg-sky-600 hover:bg-sky-700 border-0 text-white shrink-0'
              : 'border-sky-300 hover:border-sky-400 shrink-0'
          }
        >
          {isChristmasMode ? 'Deaktivieren' : 'Aktivieren'}
        </Button>
      </div>
    </div>
  );
}
