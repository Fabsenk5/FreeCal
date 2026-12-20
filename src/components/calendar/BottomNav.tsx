import { Calendar, Plus, User, Globe, ShoppingCart, Sparkles } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';

type NavTab = 'calendar' | 'create' | 'worldmap' | 'shopping' | 'features' | 'profile';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  shoppingBadge?: number;
  profileBadge?: number;
}

const TABS: Array<{ id: NavTab; label: string; icon: typeof Calendar }> = [
  { id: 'calendar', label: 'Kalender', icon: Calendar },
  { id: 'create', label: 'Neu', icon: Plus },
  { id: 'worldmap', label: 'Karte', icon: Globe },
  { id: 'shopping', label: 'Einkauf', icon: ShoppingCart },
  { id: 'features', label: 'Mehr', icon: Sparkles },
  { id: 'profile', label: 'Profil', icon: User },
];

export function BottomNav({
  activeTab,
  onTabChange,
  shoppingBadge = 0,
  profileBadge = 0,
}: BottomNavProps) {
  const handleSelect = (tab: NavTab) => {
    if (tab !== activeTab) triggerHaptic(8);
    onTabChange(tab);
  };

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 bg-card/90 backdrop-blur-md border-t border-border/80 z-50 select-none"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        height: 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="flex items-center justify-around h-full px-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const badgeCount =
            tab.id === 'shopping' ? shoppingBadge : tab.id === 'profile' ? profileBadge : 0;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelect(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors active:scale-95',
                isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span
                className={cn(
                  'relative flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                  isActive && 'bg-primary/15',
                )}
              >
                <Icon className={cn('w-[19px] h-[19px] transition-transform', isActive && 'scale-105')} />
                {badgeCount > 0 && (
                  <span
                    className={cn(
                      'absolute -top-0.5 right-1 flex items-center justify-center rounded-full text-[9px] font-bold leading-none text-white shadow-sm',
                      tab.id === 'shopping'
                        ? 'min-w-[16px] h-4 px-1 bg-[#E85D66]'
                        : 'min-w-[14px] h-3.5 px-1 bg-primary',
                    )}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </span>
              <span className={cn('text-[10px] leading-tight', isActive ? 'font-semibold' : 'font-medium')}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
