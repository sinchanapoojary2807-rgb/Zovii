import React from 'react';

export function FormField({ label, id, required = false, error, hint, children, className = '' }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-ink">
          {label}
          {required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

const baseInputClass =
  'w-full min-h-[44px] rounded-[6px] border border-border bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:border-ink focus:outline-none disabled:bg-surface-muted disabled:cursor-not-allowed';

export function Input({ className = '', error, ...props }) {
  return (
    <input
      className={`${baseInputClass} ${error ? 'border-danger' : ''} ${className}`}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    />
  );
}

export function Select({ className = '', error, children, ...props }) {
  return (
    <select
      className={`${baseInputClass} ${error ? 'border-danger' : ''} ${className}`}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({ className = '', error, rows = 3, ...props }) {
  return (
    <textarea
      rows={rows}
      className={`w-full rounded-[6px] border border-border bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:border-ink focus:outline-none disabled:bg-surface-muted ${error ? 'border-danger' : ''} ${className}`}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    />
  );
}

export function Checkbox({ label, id, className = '', ...props }) {
  return (
    <label htmlFor={id} className={`inline-flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm text-ink ${className}`}>
      <input
        id={id}
        type="checkbox"
        className="h-4 w-4 rounded border-border accent-[#171715]"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
