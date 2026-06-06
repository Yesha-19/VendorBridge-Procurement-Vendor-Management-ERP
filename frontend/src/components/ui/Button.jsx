import React from 'react'

const STYLES = {
  primary:   { bg: 'var(--accent)', color: '#fff', border: 'none', hover: 'var(--accent-dark)' },
  secondary: { bg: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border-light)', hover: 'var(--bg-hover)' },
  danger:    { bg: 'var(--danger-dim)', color: 'var(--danger)', border: '1px solid rgba(239,68,68,0.3)', hover: 'rgba(239,68,68,0.25)' },
  ghost:     { bg: 'transparent', color: 'var(--text-secondary)', border: 'none', hover: 'var(--bg-hover)' },
  success:   { bg: 'var(--success-dim)', color: 'var(--success)', border: '1px solid rgba(34,197,94,0.3)', hover: 'rgba(34,197,94,0.25)' },
}

const SIZES = {
  sm: { padding: '5px 12px', fontSize: '13px', height: '30px' },
  md: { padding: '7px 16px', fontSize: '14px', height: '36px' },
  lg: { padding: '10px 22px', fontSize: '15px', height: '44px' },
}

export function Button({
  variant = 'primary',
  size = 'md',
  children,
  disabled,
  loading,
  onClick,
  type = 'button',
  style,
  icon,
  fullWidth,
  ...props
}) {
  const s = STYLES[variant] || STYLES.primary
  const sz = SIZES[size] || SIZES.md

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '7px',
        padding: sz.padding,
        height: sz.height,
        fontSize: sz.fontSize,
        fontWeight: 600,
        fontFamily: 'var(--font-body)',
        background: s.bg,
        color: s.color,
        border: s.border || 'none',
        borderRadius: 'var(--radius)',
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        opacity: disabled || loading ? 0.6 : 1,
        transition: 'var(--transition)',
        whiteSpace: 'nowrap',
        width: fullWidth ? '100%' : undefined,
        ...style,
      }}
      onMouseEnter={e => { if (!disabled && !loading) e.currentTarget.style.background = s.hover }}
      onMouseLeave={e => { if (!disabled && !loading) e.currentTarget.style.background = s.bg }}
      {...props}
    >
      {loading ? (
        <span className="animate-spin" style={{ width: 14, height: 14, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', display: 'inline-block' }} />
      ) : icon}
      {children}
    </button>
  )
}