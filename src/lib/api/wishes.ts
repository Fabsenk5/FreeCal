import { supabase } from '../supabase';
import type { FeatureWish } from './types';

// FEATURE WISHLIST API
// ============================================================

export async function fetchFeatureWishes(): Promise<FeatureWish[]> {
    const { data, error } = await supabase
        .from('feature_wishes')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return data || [];
}

export async function createFeatureWish(title: string, userId: string): Promise<FeatureWish> {
    const { data, error } = await supabase
        .from('feature_wishes')
        .insert({ title, status: 'pending', created_by: userId })
        .select()
        .single();

    if (error) throw new Error(error.message);
    return data;
}

export async function updateFeatureWishStatus(wishId: string, status: string): Promise<FeatureWish> {
    const { data, error } = await supabase
        .from('feature_wishes')
        .update({ status })
        .eq('id', wishId)
        .select()
        .single();

    if (error) throw new Error(error.message);
    return data;
}

export async function deleteFeatureWish(wishId: string): Promise<void> {
    const { error } = await supabase.from('feature_wishes').delete().eq('id', wishId);
    if (error) throw new Error(error.message);
}

