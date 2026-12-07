import { normalizeSupabaseError, STORAGE_BUCKET, supabase } from '../lib/supabase';
import { validateImageFile } from '../utils/validators';

export function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your .env file.');
  }
  return supabase;
}

export function unwrap(result, fallbackMsg = 'Database operation failed') {
  if (result.error) {
    const normalized = normalizeSupabaseError(result.error, fallbackMsg);
    const err = new Error(normalized.message);
    err.code = normalized.code;
    err.isSchemaMissing = normalized.isSchemaMissing;
    err.isPermissionDenied = normalized.isPermissionDenied;
    throw err;
  }
  return result.data;
}

export async function logAdminAction(action, entityType, entityId, summary, metadata = {}) {
  try {
    const client = requireClient();
    await client.rpc('log_admin_activity', {
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId ? String(entityId) : null,
      p_summary: summary,
      p_metadata: metadata,
    });
  } catch {
    // Do not break primary action if audit RPC fails due to setup state
  }
}

export async function listPaginated(table, {
  select = '*',
  page = 1,
  pageSize = 15,
  orderBy = 'created_at',
  ascending = false,
  applyFilters,
} = {}) {
  const client = requireClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from(table).select(select, { count: 'exact' });
  if (applyFilters) {
    query = applyFilters(query);
  }
  query = query.order(orderBy, { ascending }).range(from, to);

  const res = await query;
  if (res.error) {
    const normalized = normalizeSupabaseError(res.error);
    const err = new Error(normalized.message);
    err.isSchemaMissing = normalized.isSchemaMissing;
    throw err;
  }

  return {
    items: res.data || [],
    total: res.count || 0,
    page,
    pageSize,
  };
}

export async function uploadStorageAsset(file, folder = 'general', allowedTypes, maxBytes) {
  const validationError = validateImageFile(file, allowedTypes, maxBytes);
  if (validationError) {
    throw new Error(validationError);
  }

  const client = requireClient();
  const ext = file.name.split('.').pop()?.toLowerCase() || 'webp';
  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const safeName = `${Date.now()}-${uniqueId}.${ext}`;
  const path = `${folder}/${safeName}`;

  const contentType = file.type === 'image/jpg' ? 'image/jpeg' : file.type;

  const { error } = await client.storage.from(STORAGE_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType,
  });

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to upload image').message);
  }

  const { data: signedData } = await client.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(path, 3600);

  return {
    path,
    signedUrl: signedData?.signedUrl || '',
    mimeType: file.type,
    fileSizeBytes: file.size,
  };
}

export async function getSignedAssetUrl(path) {
  if (!path || !supabase) return '';
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(path, 3600);
  if (error) return getPublicAssetUrl(path);
  return data?.signedUrl || getPublicAssetUrl(path);
}

export function getPublicAssetUrl(path) {
  if (!path || !supabase) return '';
  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data?.publicUrl || '';
}

export function resolveStorefrontImageUrl(storagePath, publicUrl) {
  if (publicUrl) return publicUrl;
  if (storagePath) return getPublicAssetUrl(storagePath);
  return '';
}

export async function removeStorageAsset(path) {
  if (!path) return;
  const client = requireClient();
  const { error } = await client.storage.from(STORAGE_BUCKET).remove([path]);
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to delete storage object').message);
  }
}
