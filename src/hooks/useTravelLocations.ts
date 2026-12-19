/**
 * useTravelLocations — TanStack Query hook for WorldMap travel locations.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchTravelLocations, TravelLocation } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export type { TravelLocation };

export function useTravelLocations() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;

  const query = useQuery({
    queryKey: ['travel-locations', userId],
    queryFn: async (): Promise<TravelLocation[]> => {
      if (!userId) throw new Error('Not authenticated');
      try {
        return await fetchTravelLocations(userId);
      } catch (err) {
        console.error('Failed to fetch locations:', err);
        toast.error('Failed to load locations');
        throw err;
      }
    },
    enabled: !!userId,
  });

  const refreshLocations = () => {
    void queryClient.invalidateQueries({ queryKey: ['travel-locations'] });
  };

  return {
    locations: query.data ?? [],
    loading: query.isLoading,
    refreshLocations,
  };
}
