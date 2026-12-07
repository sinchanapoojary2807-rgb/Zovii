import React from 'react';

const VARIANTS = {
  primary: 'bg-[#171715] text-white hover:bg-[#2E2D29] border border-transparent',
  secondary: 'bg-surface text-ink border border-border hover:bg-surface-muted',
  sage: 'bg-sage-dark text-white hover:bg-[#4B5645] border border-transparent',
  danger: 'bg-danger text-white hover:bg-[#8D3B32] border border-transparent',
  ghost: 'bg-transparent text-ink hover:bg-surface-muted border border-transparent',
};

const SIZES = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs',
  md: 'min-h-[44px] px-4 py-2 text-sm',
  lg: 'min-h-[48px] px-6 py-2.5 text-sm',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-[6px] font-medium transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
