import { useEffect, useRef, useState, type RefObject } from 'react';
import { triggerHaptic } from '@/lib/haptics';

const PULL_THRESHOLD = 56;
const MAX_PULL_DISTANCE = 72;

interface UsePullToRefreshOptions {
  containerRef: RefObject<HTMLElement | null>;
  onRefresh: () => Promise<void> | void;
  enabled?: boolean;
}

/**
 * Touch pull-to-refresh for mobile scroll containers.
 * Only activates when scrolled to the very top and dragging dominantly
 * downward so horizontal swipes (e.g. MonthView) are never disturbed.
 */
export function usePullToRefresh({
  containerRef,
  onRefresh,
  enabled = true,
}: UsePullToRefreshOptions): { pullDistance: number; refreshing: boolean } {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const refreshingRef = useRef(false);
  refreshingRef.current = refreshing;

  useEffect(() => {
    if (!enabled) return;
    const el = containerRef.current;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let tracking = false;
    let triggeredHaptic = false;
    let currentPull = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || el.scrollTop > 0) {
        tracking = false;
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;
      startX = touch.clientX;
      startY = touch.clientY;
      tracking = true;
      triggeredHaptic = false;
      currentPull = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking || refreshingRef.current) return;
      if (el.scrollTop > 0) {
        tracking = false;
        setPullDistance(0);
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (dy <= 0 || dy < Math.abs(dx) * 1.5) {
        if (currentPull > 0) {
          currentPull = 0;
          setPullDistance(0);
        }
        return;
      }

      const damped = Math.min(MAX_PULL_DISTANCE, Math.round(dy * 0.45));
      currentPull = damped;
      setPullDistance(damped);

      if (damped >= PULL_THRESHOLD && !triggeredHaptic) {
        triggeredHaptic = true;
        triggerHaptic(10);
      }
    };

    const finishPull = async () => {
      if (!tracking) return;
      tracking = false;
      const shouldRefresh = currentPull >= PULL_THRESHOLD && !refreshingRef.current;
      currentPull = 0;

      if (!shouldRefresh) {
        setPullDistance(0);
        return;
      }

      setRefreshing(true);
      setPullDistance(40);
      try {
        await Promise.resolve(onRefreshRef.current());
      } finally {
        setRefreshing(false);
        setPullDistance(0);
      }
    };

    const onTouchEnd = () => {
      void finishPull();
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [containerRef, enabled]);

  return { pullDistance, refreshing };
}
