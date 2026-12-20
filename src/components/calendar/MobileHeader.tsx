import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MobileHeaderProps {
  title: string;
  titleSuffix?: React.ReactNode;
  showBack?: boolean;
  onBack?: () => void;
  leftAction?: React.ReactNode;
  rightAction?: React.ReactNode;
  className?: string;
}

export function MobileHeader({
  title,
  titleSuffix,
  showBack = false,
  onBack,
  leftAction,
  rightAction,
  className,
}: MobileHeaderProps) {
  return (
    <header
      className={cn(
        'sticky top-0 left-0 right-0 bg-background/85 backdrop-blur-md border-b border-border/80 z-40 flex items-center justify-between px-4 select-none',
        className,
      )}
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        minHeight: 'calc(var(--mobile-header-height) + env(safe-area-inset-top, 0px))',
      }}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {showBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Zurück"
            className="p-1 -ml-1 text-foreground hover:text-primary transition-colors active:scale-95"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        {leftAction}
        <div className={cn('flex items-center gap-1.5 min-w-0', leftAction && 'ml-2')}>
          <h1 className="text-lg font-semibold truncate">{title}</h1>
          {titleSuffix}
        </div>
      </div>
      {rightAction && <div className="flex-shrink-0">{rightAction}</div>}
    </header>
  );
}
