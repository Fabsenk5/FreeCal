import { supabase } from '../supabase';
import type { Profile } from './types';

// USER / PROFILE API
// ============================================================

export async function updateProfile(userId: string, updates: { display_name?: string; calendar_color?: string }): Promise<Profile> {
    const { data, error } = await supabase
        .from('profiles')
        .update({
            display_name: updates.display_name,
            calendar_color: updates.calendar_color,
        })
        .eq('id', userId)
        .select()
        .single();

    if (error) throw new Error(error.message);
    return data;
}

export async function searchUsers(email: string): Promise<Profile | null> {
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('email', email)
        .single();

    if (error) return null;
    return data;
}

// ============================================================
// ADMIN API
// ============================================================

export async function getAllUsers(): Promise<Profile[]> {
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return data || [];
}

export async function adminUpdateUser(userId: string, updates: { approval_status?: string; is_approved?: boolean }): Promise<Profile> {
    const currentUser = await supabase.auth.getUser();
    const { data, error } = await supabase
        .from('profiles')
        .update({
            approval_status: updates.approval_status,
            is_approved: updates.is_approved,
            approved_at: updates.is_approved ? new Date().toISOString() : null,
            approved_by: updates.is_approved ? currentUser.data.user?.id : null,
        })
        .eq('id', userId)
        .select()
        .single();

    if (error) throw new Error(error.message);
    return data;
}

export async function adminDeleteUser(userId: string): Promise<void> {
    const { error } = await supabase.from('profiles').delete().eq('id', userId);
    if (error) throw new Error(error.message);
}

