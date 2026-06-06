import React, { forwardRef } from 'react'

const inputStyle = {
  width: '100%',
  background: 'var(--bg-elevated)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius)',
  padding: '8px 12px',
  fontSize: '14px',
  color: 'var(--text-primary)',
  fontFamily: 'var(--font-body)',
  transition: 'border-color 0.15s, box-shadow 0.15s',
  outline: 'none',
  boxSizing: 'border-box',
}

export const Input = forwardRef(({ label, error, style, ...props }, ref) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
    {label && <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</label>}
    <input
      ref={ref}
      style={{ ...inputStyle, borderColor: error ? 'var(--danger)' : 'var(--border)', ...style }}
      onFocus={e => e.target.style.borderColor = error ? 'var(--danger)' : 'var(--accent)'}
      onBlur={e => e.target.style.borderColor = error ? 'var(--danger)' : 'var(--border)'}
      {...props}
    />
    {error && <span style={{ fontSize: '12px', color: 'var(--danger)' }}>{error}</span>}
  </div>
))
Input.displayName = 'Input'

export const Select = forwardRef(({ label, error, children, style, ...props }, ref) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
    {label && <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</label>}
    <select
      ref={ref}
      style={{ ...inputStyle, borderColor: error ? 'var(--danger)' : 'var(--border)', cursor: 'pointer', ...style }}
      onFocus={e => e.target.style.borderColor = error ? 'var(--danger)' : 'var(--accent)'}
      onBlur={e => e.target.style.borderColor = error ? 'var(--danger)' : 'var(--border)'}
      {...props}
    >
      {children}
    </select>
    {error && <span style={{ fontSize: '12px', color: 'var(--danger)' }}>{error}</span>}
  </div>
))
Select.displayName = 'Select'

export const Textarea = forwardRef(({ label, error, style, rows = 3, ...props }, ref) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
    {label && <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</label>}
    <textarea
      ref={ref}
      rows={rows}
      style={{ ...inputStyle, resize: 'vertical', borderColor: error ? 'var(--danger)' : 'var(--border)', ...style }}
      onFocus={e => e.target.style.borderColor = error ? 'var(--danger)' : 'var(--accent)'}
      onBlur={e => e.target.style.borderColor = error ? 'var(--danger)' : 'var(--border)'}
      {...props}
    />
    {error && <span style={{ fontSize: '12px', color: 'var(--danger)' }}>{error}</span>}
  </div>
))
Textarea.displayName = 'Textarea'