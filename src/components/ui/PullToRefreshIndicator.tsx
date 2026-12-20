import { Loader2, ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PullToRefreshIndicatorProps {
  pullDistance: number;
  refreshing: boolean;
}

export function PullToRefreshIndicator({ pullDistance, refreshing }: PullToRefreshIndicatorProps) {
  if (pullDistance <= 0 && !refreshing) return null;
  const ready = pullDistance >= 56;

  return (
    <div
      className="flex items-center justify-center overflow-hidden transition-[height] duration-150"
      style={{ height: `${Math.max(0, pullDistance)}px` }}
      aria-live="polite"
    >
      <div
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors',
          (ready || refreshing) && 'text-primary border-primary/40',
        )}
      >
        {refreshing ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <ArrowDown
            className={cn('h-3.5 w-3.5 transition-transform duration-150', ready && 'rotate-180')}
          />
        )}
      </div>
    </div>
  );
}
