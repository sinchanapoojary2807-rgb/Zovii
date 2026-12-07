import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { ShieldAlert, Database } from 'lucide-react';

export function ProtectedRoute() {
  const { loading, session, isAuthorizedAdmin, profile, dbStatus, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-md space-y-3 rounded-lg border border-border bg-surface p-6 shadow-subtle">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    );
  }

  if (!dbStatus.configured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="max-w-lg rounded-lg border border-border bg-surface p-7 shadow-subtle space-y-4">
          <div className="flex items-center gap-2.5 text-warning">
            <Database className="h-5 w-5" />
            <h1 className="font-serif text-2xl font-medium text-ink">Supabase Setup Required</h1>
          </div>
          <p className="text-sm text-ink-muted">{dbStatus.message}</p>
          <ol className="list-decimal pl-5 text-xs text-ink-muted space-y-1.5">
            <li>Copy <code className="bg-surface-muted px-1 py-0.5 rounded">.env.example</code> to <code className="bg-surface-muted px-1 py-0.5 rounded">.env</code>.</li>
            <li>Set <code className="bg-surface-muted px-1 py-0.5 rounded">VITE_SUPABASE_URL</code> and <code className="bg-surface-muted px-1 py-0.5 rounded">VITE_SUPABASE_PUBLISHABLE_KEY</code>.</li>
            <li>Run <code className="bg-surface-muted px-1 py-0.5 rounded">database_setup.sql</code> manually in your Supabase SQL Editor and bootstrap your owner SUPER_ADMIN account.</li>
            <li>Restart the Vite development server.</li>
          </ol>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (!dbStatus.schemaReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="max-w-lg rounded-lg border border-border bg-surface p-7 shadow-subtle space-y-4">
          <div className="flex items-center gap-2.5 text-warning">
            <Database className="h-5 w-5" />
            <h1 className="font-serif text-2xl font-medium text-ink">Database Execution Pending</h1>
          </div>
          <p className="text-sm text-ink-muted">{dbStatus.message}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={signOut}>
              Sign out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="max-w-md rounded-lg border border-border bg-surface p-7 text-center shadow-subtle space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F5E2DF] text-danger">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-medium text-ink">Administrator Access Denied</h1>
          <p className="text-sm text-ink-muted">
            {profile?.status === 'suspended' || profile?.status === 'inactive'
              ? 'This account is currently inactive or suspended.'
              : 'This account does not hold an active ZOVII administrator role. Public signups cannot self-assign admin privileges.'}
          </p>
          <Button variant="secondary" onClick={signOut} className="mt-2">
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
