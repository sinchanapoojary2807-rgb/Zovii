import { listPaginated, logAdminAction, requireClient, unwrap } from './baseService';

export const adminService = {
  async listNotifications({ unreadOnly = false, type = '' } = {}) {
    const client = requireClient();
    let q = client.from('notifications').select('*, recipient:profiles(full_name, email)').order('created_at', { ascending: false }).limit(100);
    if (unreadOnly) q = q.eq('is_read', false);
    if (type) q = q.eq('notification_type', type);
    return unwrap(await q);
  },
  async markNotificationRead(id) {
    const client = requireClient();
    return unwrap(
      await client
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single()
    );
  },
  async markAllNotificationsRead() {
    const client = requireClient();
    unwrap(
      await client
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('is_read', false)
    );
  },
  async deleteNotification(id) {
    const client = requireClient();
    unwrap(await client.from('notifications').delete().eq('id', id));
  },
  async createNotification(payload) {
    const client = requireClient();
    return unwrap(await client.from('notifications').insert(payload).select().single());
  },
  async listActivityLogs({ page = 1, pageSize = 25, entityType = '', search = '', action = '', startDate = '', endDate = '' } = {}) {
    return listPaginated('admin_activity_logs', {
      page,
      pageSize,
      orderBy: 'created_at',
      ascending: false,
      applyFilters: (q) => {
        let query = q;
        if (entityType) query = query.eq('entity_type', entityType);
        if (action) query = query.eq('action', action);
        if (startDate) query = query.gte('created_at', `${startDate}T00:00:00`);
        if (endDate) query = query.lte('created_at', `${endDate}T23:59:59`);
        if (search) query = query.or(`actor_email.ilike.%${search}%,summary.ilike.%${search}%,action.ilike.%${search}%`);
        return query;
      },
    });
  },
  async listStaffAndRoles() {
    const client = requireClient();
    const [profilesRes, rolesRes, permsRes, rpRes, urRes] = await Promise.all([
      client.from('profiles').select('*').order('created_at', { ascending: false }),
      client.from('roles').select('*').order('code'),
      client.from('permissions').select('*').order('module').order('code'),
      client.from('role_permissions').select('*'),
      client.from('user_roles').select('*, roles(code, name)'),
    ]);
    return {
      profiles: unwrap(profilesRes),
      roles: unwrap(rolesRes),
      permissions: unwrap(permsRes),
      rolePermissions: unwrap(rpRes),
      userRoles: unwrap(urRes),
    };
  },
  async assignRole({ userId, roleCode, isActive = true, grantAdminFlag = true }) {
    const client = requireClient();
    unwrap(
      await client.rpc('admin_assign_user_role', {
        p_target_user_id: userId,
        p_role_code: roleCode,
        p_is_active: isActive,
        p_grant_admin_flag: grantAdminFlag,
      })
    );
  },
  async updateAccountStatus(userId, status) {
    const client = requireClient();
    const data = unwrap(await client.from('profiles').update({ status }).eq('id', userId).select().single());
    await logAdminAction('staff.status_updated', 'profiles', userId, `Set status=${status} for ${data.email}`);
    return data;
  },
};
