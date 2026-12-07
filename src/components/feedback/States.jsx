import React from 'react';
import { AlertCircle, Inbox, ShieldAlert } from 'lucide-react';
import { Button } from '../ui/Button';

export function EmptyState({ icon: Icon = Inbox, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
        <Icon className="h-5 w-5" strokeWidth={1.6} />
      </div>
      <h3 className="font-serif text-lg font-medium text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-ink-muted">{description}</p>}
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="primary" size="sm" className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center rounded-lg border border-[#DFB0AA] bg-[#F5E2DF]/50 px-6 py-10 text-center">
      <AlertCircle className="mb-2 h-6 w-6 text-danger" strokeWidth={1.6} />
      <h3 className="font-serif text-lg font-medium text-ink">{title}</h3>
      {message && <p className="mt-1 max-w-lg text-sm text-ink-muted">{message}</p>}
      {onRetry && (
        <Button onClick={onRetry} variant="secondary" size="sm" className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}

export function PermissionDenied({ moduleName = 'this module' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-surface px-6 py-14 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F5EBDC] text-warning">
        <ShieldAlert className="h-6 w-6" strokeWidth={1.6} />
      </div>
      <h2 className="font-serif text-2xl font-medium text-ink">Access Restricted</h2>
      <p className="mt-1 max-w-md text-sm text-ink-muted">
        Your assigned role does not grant permission to access {moduleName}. Contact a Super Admin if you need elevated privileges.
      </p>
    </div>
  );
}
