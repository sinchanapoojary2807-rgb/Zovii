import React from 'react';

const TONES = {
  neutral: 'bg-surface-muted text-ink border-border',
  sage: 'bg-[#E3E7DF] text-sage-dark border-[#C6CFC0]',
  blush: 'bg-[#F2E5E1] text-[#6E473D] border-blush',
  success: 'bg-[#E2EDE5] text-success border-[#B9D3C1]',
  warning: 'bg-[#F5EBDC] text-warning border-[#DFC79F]',
  error: 'bg-[#F5E2DF] text-danger border-[#DFB0AA]',
  info: 'bg-[#E2EAEF] text-info border-[#B9CCD8]',
  dark: 'bg-ink text-white border-ink',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone] || TONES.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
