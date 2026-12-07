import React from 'react';

export function Card({ children, className = '', padding = 'p-5' }) {
  return (
    <div className={`rounded-lg border border-border bg-surface shadow-subtle ${padding} ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4 mb-4 ${className}`}>
      <div>
        <h2 className="font-serif text-xl font-medium text-ink leading-snug">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = 'h-4 w-full' }) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-surface-muted ${className}`} />;
}
