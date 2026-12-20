import { Heart, PartyPopper } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useValentine } from '@/contexts/ValentineContext';
import { useBirthday } from '@/contexts/BirthdayContext';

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
