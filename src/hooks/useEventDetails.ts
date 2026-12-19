/**
 * useEventDetails — Direct Supabase + TanStack Query hooks for event
 * comments and checklists (protected by RLS in supabase/security_hardening.sql).
 * Replaces the old Render/Express roundtrips so opening an event detail modal
 * no longer waits on backend cold starts.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    addEventChecklistItem,
    addEventComment,
    deleteEventChecklistItem,
    EventChecklistItem,
    EventComment,
    fetchEventChecklist,
    fetchEventComments,
    updateEventChecklistItem,
} from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export type { EventComment, EventChecklistItem };

export function useEventComments(eventId: string) {
    const { user, profile } = useAuth();
    const queryClient = useQueryClient();
    const queryKey = ['event-comments', eventId] as const;

    const query = useQuery({
        queryKey,
        queryFn: () => fetchEventComments(eventId),
        enabled: !!eventId,
    });

    const addMutation = useMutation({
        mutationFn: (content: string) => {
            if (!user) throw new Error('Not authenticated');
            return addEventComment(
                eventId,
                user.id,
                content,
                profile?.display_name || user.display_name || 'Someone',
            );
        },
        onMutate: async (content) => {
            await queryClient.cancelQueries({ queryKey });
            const prev = queryClient.getQueryData<EventComment[]>(queryKey);
            const optimistic: EventComment = {
                id: `optimistic-${Date.now()}`,
                eventId,
                userId: user?.id ?? '',
                content: content.trim(),
                createdAt: new Date().toISOString(),
                user: { displayName: profile?.display_name || user?.display_name || 'You' },
            };
            queryClient.setQueryData<EventComment[]>(queryKey, (old) => [optimistic, ...(old ?? [])]);
            return { prev };
        },
        onError: (err, _content, ctx) => {
            if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
            console.error('Failed to add comment', err);
            toast.error('Failed to post comment. Please try again.');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey });
        },
    });

    return {
        comments: query.data ?? [],
        loading: query.isLoading,
        loadError: query.isError,
        refetch: query.refetch,
        addComment: addMutation.mutateAsync,
        isSubmitting: addMutation.isPending,
    };
}

export function useEventChecklist(eventId: string) {
    const queryClient = useQueryClient();
    const queryKey = ['event-checklist', eventId] as const;

    const query = useQuery({
        queryKey,
        queryFn: () => fetchEventChecklist(eventId),
        enabled: !!eventId,
    });

    const addMutation = useMutation({
        mutationFn: (title: string) => addEventChecklistItem(eventId, title),
        onMutate: async (title) => {
            await queryClient.cancelQueries({ queryKey });
            const prev = queryClient.getQueryData<EventChecklistItem[]>(queryKey);
            const optimistic: EventChecklistItem = {
                id: `optimistic-${Date.now()}`,
                eventId,
                title: title.trim(),
                isCompleted: false,
                createdAt: new Date().toISOString(),
            };
            queryClient.setQueryData<EventChecklistItem[]>(queryKey, (old) => [...(old ?? []), optimistic]);
            return { prev };
        },
        onError: (err, _title, ctx) => {
            if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
            console.error('Failed to add checklist item', err);
            toast.error('Failed to add item. Please try again.');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey });
        },
    });

    const toggleMutation = useMutation({
        mutationFn: ({ id, isCompleted }: { id: string; isCompleted: boolean }) =>
            updateEventChecklistItem(id, isCompleted),
        onMutate: async ({ id, isCompleted }) => {
            await queryClient.cancelQueries({ queryKey });
            const prev = queryClient.getQueryData<EventChecklistItem[]>(queryKey);
            queryClient.setQueryData<EventChecklistItem[]>(queryKey, (old) =>
                (old ?? []).map(item => (item.id === id ? { ...item, isCompleted } : item)),
            );
            return { prev };
        },
        onError: (err, _vars, ctx) => {
            if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
            console.error('Failed to update checklist item', err);
            toast.error('Failed to update item. Please try again.');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey });
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => deleteEventChecklistItem(id),
        onMutate: async (id) => {
            await queryClient.cancelQueries({ queryKey });
            const prev = queryClient.getQueryData<EventChecklistItem[]>(queryKey);
            queryClient.setQueryData<EventChecklistItem[]>(queryKey, (old) =>
                (old ?? []).filter(item => item.id !== id),
            );
            return { prev };
        },
        onError: (err, _id, ctx) => {
            if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
            console.error('Failed to delete item', err);
            toast.error('Failed to delete item. Please try again.');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey });
        },
    });

    return {
        items: query.data ?? [],
        loading: query.isLoading,
        loadError: query.isError,
        refetch: query.refetch,
        addItem: addMutation.mutateAsync,
        toggleItem: toggleMutation.mutate,
        deleteItem: deleteMutation.mutate,
        isSubmitting: addMutation.isPending,
    };
}
