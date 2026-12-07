import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: false,
  STORAGE_BUCKET: 'zovi-assets',
  supabase: null,
  normalizeSupabaseError: (err) => ({ message: err?.message || 'Error', isSchemaMissing: false }),
}));

import { ToastProvider } from '../app/providers/ToastProvider';
import { AuthProvider } from '../app/providers/AuthProvider';
import { LoginPage } from '../features/auth/LoginPage';
import { DataTable } from '../components/tables/DataTable';
import { PermissionDenied } from '../components/feedback/States';

describe('Admin UI Components', () => {
  it('renders LoginPage with Supabase configuration notice when env is absent', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Sign in to ZOVII Admin/i)).toBeInTheDocument();
    expect(screen.getByText(/Supabase Not Configured/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeDisabled();
  });

  it('renders DataTable empty state and PermissionDenied state cleanly', () => {
    render(
      <>
        <DataTable columns={[{ key: 'name', label: 'Name' }]} rows={[]} emptyTitle="Nothing yet" />
        <PermissionDenied moduleName="GST Settings" />
      </>
    );
    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
    expect(screen.getByText('Access Restricted')).toBeInTheDocument();
    expect(screen.getByText(/GST Settings/)).toBeInTheDocument();
  });
});
