import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export function getSupabaseAdmin() {
  const url = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!url || !serviceRoleKey) {
    throw new Error('Supabase server credentials are not configured in Edge Function secrets.');
  }
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function requireAuthenticatedUser(req: Request) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    throw new Error('Authentication token required.');
  }

  const admin = getSupabaseAdmin();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) {
    throw new Error('Invalid or expired user session.');
  }
  return { admin, user: data.user };
}

export async function requireAdminPermission(req: Request, requiredPerm: string) {
  const { admin, user } = await requireAuthenticatedUser(req);

  const [{ data: profile }, { data: rolesData }] = await Promise.all([
    admin.from('profiles').select('id, email, is_admin, status').eq('id', user.id).maybeSingle(),
    admin
      .from('user_roles')
      .select('is_active, roles(code, role_permissions(permissions(code)))')
      .eq('user_id', user.id)
      .eq('is_active', true),
  ]);

  if (!profile || !profile.is_admin || profile.status !== 'active') {
    throw new Error('Forbidden: Active administrator account required.');
  }

  const roleCodes = (rolesData || []).map((r: { roles?: { code?: string } }) => r.roles?.code).filter(Boolean);
  if (roleCodes.includes('SUPER_ADMIN')) {
    return { admin, user, profile, roleCodes };
  }

  const permSet = new Set<string>();
  for (const ur of rolesData || []) {
    const rps = (ur as { roles?: { role_permissions?: Array<{ permissions?: { code?: string } }> } }).roles?.role_permissions || [];
    for (const rp of rps) {
      if (rp.permissions?.code) permSet.add(rp.permissions.code);
    }
  }

  if (!permSet.has(requiredPerm)) {
    throw new Error(`Forbidden: Missing required permission "${requiredPerm}".`);
  }

  return { admin, user, profile, roleCodes };
}
