/**
 * useShopping hooks — shopping lists, list items and the shared pantry.
 *
 * Query keys: ['shopping-lists', userId], ['shopping-items', listId],
 * ['pantry', ...ownerIds]. refresh* invalidates the whole prefix so every
 * mounted consumer updates after a mutation (same pattern as
 * useMoodBoards).
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    fetchShoppingItems,
    fetchShoppingLists,
    fetchShoppingContacts,
    fetchVisiblePantries,
    MoodBoardContact,
    PantryItem,
    ShoppingItem,
    ShoppingListSummary,
} from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export type { PantryItem, ShoppingItem, ShoppingListSummary };

export function useShoppingLists() {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const userId = user?.id;

    const query = useQuery({
        queryKey: ['shopping-lists', userId],
        queryFn: async (): Promise<ShoppingListSummary[]> => {
            if (!userId) throw new Error('Not authenticated');
            try {
                return await fetchShoppingLists(userId);
            } catch (err) {
                console.error('Error fetching shopping lists:', err);
                toast.error(`Sync Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
                throw err;
            }
        },
        enabled: !!userId,
    });

    const refreshLists = () => {
        void queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
    };

    return { lists: query.data ?? [], loading: query.isLoading, refreshLists };
}

export function useShoppingItems(listId: string | null) {
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ['shopping-items', listId],
        queryFn: async (): Promise<ShoppingItem[]> => {
            if (!listId) throw new Error('No list selected');
            return await fetchShoppingItems(listId);
        },
        enabled: !!listId,
    });

    const refreshItems = () => {
        void queryClient.invalidateQueries({ queryKey: ['shopping-items', listId] });
        // Buying/restocking changes the overview badges + the pantry.
        void queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
        void queryClient.invalidateQueries({ queryKey: ['pantry'] });
    };

    const items = query.data ?? [];
    return {
        items,
        openItems: items.filter(item => item.status === 'open'),
        boughtItems: items.filter(item => item.status === 'bought'),
        loading: query.isLoading,
        refreshItems,
    };
}

/**
 * The visible pantries: own household + every list owner's household the
 * user is connected to via a shared list. Pass the owners derived from
 * useShoppingLists (own id + list.owner_id).
 */
export function usePantry(ownerIds: string[]) {
    const queryClient = useQueryClient();
    const key = [...new Set(ownerIds.filter(Boolean))].sort();

    const query = useQuery({
        queryKey: ['pantry', ...key],
        queryFn: async (): Promise<PantryItem[]> => {
            try {
                return await fetchVisiblePantries(key);
            } catch (err) {
                console.error('Error fetching pantry:', err);
                toast.error(`Sync Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
                throw err;
            }
        },
        enabled: key.length > 0,
    });

    const refreshPantry = () => {
        void queryClient.invalidateQueries({ queryKey: ['pantry'] });
    };

    return { pantry: query.data ?? [], loading: query.isLoading, refreshPantry };
}

export function useShoppingContacts(enabled = true) {
    const { user } = useAuth();
    const userId = user?.id;

    const query = useQuery({
        queryKey: ['shopping-contacts', userId],
        queryFn: async (): Promise<MoodBoardContact[]> => {
            if (!userId) throw new Error('Not authenticated');
            return await fetchShoppingContacts(userId);
        },
        enabled: enabled && !!userId,
    });

    return { contacts: query.data ?? [], loading: query.isLoading };
}
