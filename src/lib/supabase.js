import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const isExampleValue = (value) => /your_project_ref|your_[a-z0-9_]*(?:key|ref)|replace_me|placeholder/i.test(value || '');

export const supabaseConfigured = Boolean(url && anonKey && !isExampleValue(url) && !isExampleValue(anonKey));
export const supabaseConfigMessage = supabaseConfigured
  ? ''
  : 'Replace the example Supabase URL and publishable key in .env with values from your Supabase project, then restart the app.';
export const supabase = supabaseConfigured
  ? createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
  : null;
