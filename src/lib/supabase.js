import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseKey) &&
  !supabaseUrl.includes('your-project-ref') &&
  !supabaseKey.includes('your-supabase-');

export const STORAGE_BUCKET = 'zovi-assets';

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Classifies Supabase/PostgreSQL errors into user-friendly diagnostic categories.
 */
export function normalizeSupabaseError(error, fallbackMessage = 'Unexpected database error') {
  if (!error) return { code: 'UNKNOWN', message: fallbackMessage, isSchemaMissing: false };

  const code = error.code || '';
  const msg = error.message || fallbackMessage;

  const isSchemaMissing =
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('Could not find the table') ||
    msg.includes('relation "public.');

  const isPermissionDenied =
    code === '42501' ||
    msg.toLowerCase().includes('permission denied') ||
    msg.toLowerCase().includes('row-level security');

  if (isSchemaMissing) {
    return {
      code: code || 'SCHEMA_MISSING',
      message: 'Database tables are not ready yet. Please run database_setup.sql in Supabase SQL Editor.',
      isSchemaMissing: true,
      isPermissionDenied: false,
    };
  }

  if (isPermissionDenied) {
    return {
      code: code || 'FORBIDDEN',
      message: 'You do not have database permission to perform this action.',
      isSchemaMissing: false,
      isPermissionDenied: true,
    };
  }

  return {
    code,
    message: msg,
    isSchemaMissing: false,
    isPermissionDenied: false,
  };
}
