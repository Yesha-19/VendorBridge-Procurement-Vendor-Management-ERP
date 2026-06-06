import React from 'react'
import { PackageSearch } from 'lucide-react'

export function Spinner({ size = 32, style }) {
  return (
    <div
      className="animate-spin"
      style={{
        width: size, height: size,
        border: `${size > 20 ? 3 : 2}px solid var(--border-light)`,
        borderTopColor: 'var(--accent)',
        borderRadius: '50%',
        ...style,
      }}
    />
  )
}

export function PageLoader() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
      <Spinner size={40} />
    </div>
  )
}

export function EmptyState({ icon: Icon = PackageSearch, title, description, action }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 20px', gap: '12px', color: 'var(--text-muted)' }}>
      <Icon size={48} strokeWidth={1} />
      <div style={{ textAlign: 'center' }}>
        <p style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>{title || 'Nothing here yet'}</p>
        {description && <p style={{ fontSize: '13px' }}>{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function ErrorMessage({ message, onRetry }) {
  return (
    <div style={{ padding: '24px', background: 'var(--danger-dim)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-lg)', color: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
      <span style={{ fontSize: '14px' }}>{message || 'Something went wrong.'}</span>
      {onRetry && (
        <button onClick={onRetry} style={{ background: 'none', border: '1px solid var(--danger)', color: 'var(--danger)', borderRadius: 'var(--radius-sm)', padding: '4px 12px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
          Retry
        </button>
      )}
    </div>
  )
}