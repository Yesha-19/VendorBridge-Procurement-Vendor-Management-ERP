import React from 'react'

export function StatCard({ label, value, icon: Icon, variant = 'accent', trend, style }) {
  const COLORS = {
    accent:  { bg: 'var(--accent-glow)',   color: 'var(--accent-light)', icon: 'var(--accent)' },
    success: { bg: 'var(--success-dim)',   color: 'var(--success)',      icon: 'var(--success)' },
    warning: { bg: 'var(--warning-dim)',   color: 'var(--warning)',      icon: 'var(--warning)' },
    danger:  { bg: 'var(--danger-dim)',    color: 'var(--danger)',       icon: 'var(--danger)' },
    info:    { bg: 'var(--info-dim)',      color: 'var(--info)',         icon: 'var(--info)' },
  }
  const c = COLORS[variant] || COLORS.accent

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-lg)',
      padding: '20px',
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: '12px',
      ...style,
    }}>
      <div>
        <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>{label}</p>
        <p style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>{value ?? '—'}</p>
        {trend && <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px' }}>{trend}</p>}
      </div>
      {Icon && (
        <div style={{ width: 44, height: 44, borderRadius: 'var(--radius)', background: c.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Icon size={20} color={c.icon} />
        </div>
      )}
    </div>
  )
}