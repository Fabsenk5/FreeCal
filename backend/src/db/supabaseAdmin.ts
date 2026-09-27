import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://eokjccuvhxmguozbffgr.supabase.co';

if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn(
        '[Supabase] SUPABASE_SERVICE_ROLE_KEY is not set - falling back to the anon key. ' +
        'RLS will apply, so admin operations (event details, push notifications) will fail. ' +
        'Set SUPABASE_SERVICE_ROLE_KEY in the backend environment.'
    );
}

const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY or VITE_SUPABASE_ANON_KEY must be set in the backend environment');
}

export const supabaseAdmin = createClient(supabaseUrl, supabaseKey);
