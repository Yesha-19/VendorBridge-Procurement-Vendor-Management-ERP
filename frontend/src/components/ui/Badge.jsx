import React from 'react'

const VARIANTS = {
  success: { bg: 'var(--success-dim)', color: 'var(--success)' },
  danger:  { bg: 'var(--danger-dim)',  color: 'var(--danger)'  },
  warning: { bg: 'var(--warning-dim)', color: 'var(--warning)' },
  info:    { bg: 'var(--info-dim)',     color: 'var(--info)'    },
  accent:  { bg: 'var(--accent-glow)', color: 'var(--accent-light)' },
  muted:   { bg: 'rgba(77,86,128,0.2)', color: 'var(--text-secondary)' },
}

export function Badge({ variant = 'muted', children, style }) {
  const v = VARIANTS[variant] || VARIANTS.muted
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '4px',
      padding: '2px 9px',
      borderRadius: '100px',
      fontSize: '12px',
      fontWeight: 600,
      letterSpacing: '0.02em',
      textTransform: 'capitalize',
      background: v.bg,
      color: v.color,
      ...style,
    }}>
      {children}
    </span>
  )
}