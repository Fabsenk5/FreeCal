/**
 * useCalendarRealtime — subscribes to Supabase Realtime postgres_changes on
 * events, event_attendees, event_viewers and relationships. Falls back
 * automatically to 30s visible-tab polling + visibility/online refetching
 * whenever Realtime fails, closes, or times out.
 */
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export type CalendarSyncStatus = 'connecting' | 'live' | 'fallback';

const REALTIME_CONNECT_TIMEOUT_MS = 8_000;
const FALLBACK_POLL_INTERVAL_MS = 30_000;
const INVALIDATE_DEBOUNCE_MS = 150;

function isBrowserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine;
}

export function useCalendarRealtime(userId: string | undefined): { syncStatus: CalendarSyncStatus } {
  const queryClient = useQueryClient();
  const [syncStatus, setSyncStatus] = useState<CalendarSyncStatus>('connecting');
  const [retryToken, setRetryToken] = useState(0);
  const statusRef = useRef<CalendarSyncStatus>('connecting');
  statusRef.current = syncStatus;

  useEffect(() => {
    if (!userId) return;

    let active = true;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    const scheduleInvalidate = (key: string, queryKeys: readonly (readonly unknown[])[]) => {
      const existing = timers.get(key);
      if (existing) clearTimeout(existing);
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          if (!isBrowserOnline()) return;
          for (const qk of queryKeys) {
            void queryClient.invalidateQueries({ queryKey: qk });
          }
        }, INVALIDATE_DEBOUNCE_MS),
      );
    };

    const invalidateAll = () => {
      if (!isBrowserOnline()) return;
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['relationships'] });
      void queryClient.invalidateQueries({ queryKey: ['relationship-requests'] });
    };

    const setStatusSafe = (next: CalendarSyncStatus) => {
      if (active) setSyncStatus(next);
    };

    setStatusSafe('connecting');

    const connectTimer = setTimeout(() => {
      if (active && statusRef.current === 'connecting') {
        setStatusSafe('fallback');
      }
    }, REALTIME_CONNECT_TIMEOUT_MS);

    const channel = supabase
      .channel(`calendar-sync-${userId}-${retryToken}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'events' },
        () => scheduleInvalidate('events', [['events']]),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'event_attendees' },
        () => scheduleInvalidate('events', [['events']]),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'event_viewers' },
        () => scheduleInvalidate('events', [['events']]),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'relationships' },
        () => scheduleInvalidate('relationships', [['relationships'], ['relationship-requests'], ['events']]),
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === 'SUBSCRIBED') {
          clearTimeout(connectTimer);
          setStatusSafe('live');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          clearTimeout(connectTimer);
          setStatusSafe('fallback');
        }
      });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        invalidateAll();
        if (statusRef.current === 'fallback') {
          setRetryToken(t => t + 1);
        }
      }
    };

    const handleOnline = () => {
      invalidateAll();
      if (statusRef.current === 'fallback') {
        setRetryToken(t => t + 1);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      clearTimeout(connectTimer);
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      void supabase.removeChannel(channel);
    };
  }, [userId, retryToken, queryClient]);

  useEffect(() => {
    if (!userId || syncStatus !== 'fallback') return;

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible' && isBrowserOnline()) {
        void queryClient.invalidateQueries({ queryKey: ['events'] });
        void queryClient.invalidateQueries({ queryKey: ['relationships'] });
        void queryClient.invalidateQueries({ queryKey: ['relationship-requests'] });
      }
    }, FALLBACK_POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [userId, syncStatus, queryClient]);

  return { syncStatus };
}
