/**
 * useEvents Hook — TanStack Query Edition
 *
 * Shared query-key/options builders let CalendarView prefetch adjacent months
 * with the exact same cache key as useEvents.
 */
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchEvents, EventWithAttendees, FetchEventsOptions } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export type { EventWithAttendees };

export function buildEventsQueryKey(userId: string | undefined, opts?: FetchEventsOptions) {
  const rangeKey =
    opts?.rangeStart || opts?.rangeEnd
      ? {
          rangeStart: opts.rangeStart ? opts.rangeStart.toISOString() : null,
          rangeEnd: opts.rangeEnd ? opts.rangeEnd.toISOString() : null,
        }
      : null;

  return ['events', userId, rangeKey] as const;
}

export function buildEventsQueryOptions(userId: string, opts?: FetchEventsOptions) {
  return {
    queryKey: buildEventsQueryKey(userId, opts),
    queryFn: () => fetchEvents(userId, opts),
    staleTime: 60_000,
  };
}

export function useEvents(opts?: FetchEventsOptions) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;

  const query = useQuery({
    queryKey: buildEventsQueryKey(userId, opts),
    queryFn: async (): Promise<EventWithAttendees[]> => {
      try {
        return await fetchEvents(userId!, opts);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        console.error('Error fetching events:', err);
        toast.error(`Sync Error: ${message}`, {
          description: 'Using cached/offline data if available.',
          duration: 5000,
        });
        throw err;
      }
    },
    enabled: !!userId,
    // Avoid flicker when the key changes (e.g. month switches): keep
    // showing the previous data until the new fetch resolves.
    placeholderData: keepPreviousData,
  });

  // Invalidate (not just local refetch) so every mounted consumer of the
  // events queries updates after a mutation, regardless of range variant.
  const refreshEvents = () => {
    void queryClient.invalidateQueries({ queryKey: ['events'] });
  };

  return { events: query.data ?? [], loading: query.isLoading, refreshEvents };
}
