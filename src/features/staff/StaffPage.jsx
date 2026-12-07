import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyRound, Shield } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../app/providers/ToastProvider';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, FilterBar } from '../../components/tables/DataTable';
import { Modal } from '../../components/feedback/ModalDrawer';
import { FormField, Select } from '../../components/forms/FormControls';
import { formatDate } from '../../utils/formatters';

export function StaffPage() {
  const { addToast } = useToast();
  const { sendPasswordReset } = useAuth();
  const { can } = usePermissions();
  const canManage = can(PERMISSIONS.STAFF_MANAGE) || can(PERMISSIONS.ROLES_MANAGE);

  const [data, setData] = useState({ profiles: [], roles: [], permissions: [], rolePermissions: [], userRoles: [] });
  const [search, setSearch] = useState('');
  const [staffOnly, setStaffOnly] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedRole, setSelectedRole] = useState('PRODUCT_MANAGER');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminService.listStaffAndRoles());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const rolesForUser = useCallback(
    (userId) => data.userRoles.filter((ur) => ur.user_id === userId && ur.is_active).map((ur) => ur.roles?.code).filter(Boolean),
    [data.userRoles]
  );

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.profiles.filter((p) => {
      const userRoles = rolesForUser(p.id);
      if (staffOnly && !p.is_admin && userRoles.length === 0) return false;
      if (q) {
        const text = `${p.full_name || ''} ${p.email || ''} ${p.phone || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [data.profiles, rolesForUser, staffOnly, search]);

  const handleAssignRole = async (e) => {
    e.preventDefault();
    if (!assignTarget) return;
    setSaving(true);
    try {
      await adminService.assignRole({ userId: assignTarget.id, roleCode: selectedRole, isActive: true, grantAdminFlag: true });
      addToast({ type: 'success', title: 'Role assigned', message: `${selectedRole} assigned to ${assignTarget.email}` });
      setAssignTarget(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Role assignment blocked', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Role Administration"
        subtitle="Manage ZOVII staff roles, account activation, password recovery triggers, and the RBAC permission matrix."
        breadcrumbs={[{ label: 'Administration' }, { label: 'Staff & Roles' }]}
        actions={
          <Button size="sm" variant={staffOnly ? 'primary' : 'secondary'} onClick={() => setStaffOnly((v) => !v)}>
            {staffOnly ? 'Showing Admin / Staff Only' : 'Showing All Auth Profiles'}
          </Button>
        }
      />

      <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search staff by name, email, phone..." />

      <Card>
        <CardHeader
          title="Staff Accounts & Assigned Roles"
          subtitle="New accounts register via Supabase Auth and receive roles via SECURITY DEFINER RPC; non-super-admins cannot elevate to SUPER_ADMIN."
        />
        <DataTable
          loading={loading}
          error={error}
          onRetry={load}
          rows={filteredProfiles}
          emptyTitle="No matching accounts found"
          columns={[
            {
              key: 'user',
              label: 'Staff / Account',
              render: (r) => (
                <div>
                  <p className="font-medium text-ink">{r.full_name || 'Unnamed'}</p>
                  <p className="text-xs text-ink-muted">{r.email}{r.phone ? ` · ${r.phone}` : ''}</p>
                  <p className="text-[10px] font-mono text-ink-muted">ID: {String(r.id).slice(0, 8)} · Joined {formatDate(r.created_at)}</p>
                </div>
              ),
            },
            {
              key: 'roles',
              label: 'Roles',
              render: (r) => {
                const list = rolesForUser(r.id);
                return list.length ? (
                  <div className="flex flex-wrap gap-1">
                    {list.map((code) => (
                      <Badge key={code} tone={code === 'SUPER_ADMIN' ? 'dark' : 'sage'}>{code}</Badge>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-ink-muted">Customer / No staff role</span>
                );
              },
            },
            { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'active' ? 'success' : 'error'}>{r.status}</Badge> },
            {
              key: 'actions',
              label: 'Manage',
              render: (r) =>
                canManage ? (
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    <Button size="sm" variant="secondary" onClick={() => { setAssignTarget(r); setSelectedRole('PRODUCT_MANAGER'); }}>
                      <Shield className="h-3.5 w-3.5" /> Assign Role
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Send password reset link"
                      onClick={async () => {
                        try {
                          await sendPasswordReset(r.email);
                          addToast({ type: 'success', title: 'Password reset sent', message: r.email });
                        } catch (err) {
                          addToast({ type: 'error', title: 'Reset failed', message: err.message });
                        }
                      }}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        const next = r.status === 'active' ? 'inactive' : 'active';
                        try {
                          await adminService.updateAccountStatus(r.id, next);
                          load();
                        } catch (err) {
                          addToast({ type: 'error', title: 'Status change rejected', message: err.message });
                        }
                      }}
                    >
                      {r.status === 'active' ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                ) : null,
            },
          ]}
        />
      </Card>

      <Card>
        <CardHeader title="RBAC Role Permission Matrix" subtitle="Permissions are enforced in PostgreSQL RLS policies and server RPCs." />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.roles.map((role) => {
            const permIds = new Set(data.rolePermissions.filter((rp) => rp.role_id === role.id).map((rp) => rp.permission_id));
            const perms = data.permissions.filter((p) => permIds.has(p.id));
            return (
              <div key={role.id} className="rounded-lg border border-border bg-canvas/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-lg font-medium">{role.name}</h3>
                  <Badge tone="sage">{role.code}</Badge>
                </div>
                <p className="text-xs text-ink-muted">{role.description}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {perms.map((p) => (
                    <span key={p.id} className="rounded bg-surface border border-border px-1.5 py-0.5 text-[10px] font-mono text-ink-muted">
                      {p.code}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={`Assign Role to ${assignTarget?.email || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignTarget(null)}>Cancel</Button>
            <Button type="submit" form="role-assign-form" loading={saving}>Assign Role</Button>
          </>
        }
      >
        <form id="role-assign-form" onSubmit={handleAssignRole} className="space-y-3">
          <FormField label="Select Role" id="ra-role" required>
            <Select id="ra-role" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}>
              {data.roles.map((r) => (
                <option key={r.id} value={r.code}>{r.name} ({r.code})</option>
              ))}
            </Select>
          </FormField>
          <p className="text-xs text-ink-muted">
            Enforced via PostgreSQL <code>admin_assign_user_role()</code>: non-super-admins cannot assign SUPER_ADMIN.
          </p>
        </form>
      </Modal>
    </div>
  );
}
