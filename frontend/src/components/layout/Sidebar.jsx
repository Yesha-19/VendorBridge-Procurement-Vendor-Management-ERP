import React, { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Building2, FileText, MessageSquareQuote,
  CheckCircle, ShoppingCart, Receipt, Users, LogOut, ChevronRight,
  Boxes,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const NAV = [
  { to: '/dashboard',         label: 'Dashboard',        icon: LayoutDashboard, roles: null },
  { to: '/vendors',           label: 'Vendors',           icon: Building2,       roles: null },
  { to: '/rfqs',              label: 'RFQs',              icon: FileText,        roles: null },
  { to: '/quotations',        label: 'Quotations',        icon: MessageSquareQuote, roles: null },
  { to: '/approvals',         label: 'Approvals',         icon: CheckCircle,     roles: ['admin','manager','procurement_officer'] },
  { to: '/purchase-orders',   label: 'Purchase Orders',   icon: ShoppingCart,    roles: null },
  { to: '/invoices',          label: 'Invoices',          icon: Receipt,         roles: null },
  { to: '/users',             label: 'Users',             icon: Users,           roles: ['admin'] },
]

export function Sidebar({ mobile, onClose }) {
  const { user, logout, isAdmin } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const filteredNav = NAV.filter(item =>
    !item.roles || item.roles.includes(user?.role)
  )

  return (
    <aside style={{
      width: mobile ? '100%' : 'var(--sidebar-width)',
      background: 'var(--bg-surface)',
      borderRight: mobile ? 'none' : '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      position: mobile ? 'relative' : 'fixed',
      top: 0, left: 0,
      zIndex: 100,
    }}>
      {/* Logo */}
      <div style={{ padding: '20px 18px 16px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: 34, height: 34, background: 'var(--accent)', borderRadius: 'var(--radius)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Boxes size={18} color="#fff" />
          </div>
          <div>
            <p style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '15px', color: 'var(--text-primary)', lineHeight: 1.1 }}>VendorBridge</p>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '1px' }}>ERP Platform</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '10px 8px', overflowY: 'auto' }}>
        {filteredNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '9px 10px',
              borderRadius: 'var(--radius)',
              marginBottom: '2px',
              fontSize: '14px',
              fontWeight: isActive ? 600 : 400,
              color: isActive ? 'var(--accent-light)' : 'var(--text-secondary)',
              background: isActive ? 'var(--accent-glow)' : 'transparent',
              textDecoration: 'none',
              transition: 'var(--transition)',
            })}
            onMouseEnter={e => { if (!e.currentTarget.classList.contains('active')) e.currentTarget.style.background = 'var(--bg-hover)' }}
            onMouseLeave={e => { if (!e.currentTarget.classList.contains('active')) e.currentTarget.style.background = 'transparent' }}
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* User info & logout */}
      <div style={{ padding: '12px 8px', borderTop: '1px solid var(--border)' }}>
        <div style={{ padding: '8px 10px', marginBottom: '4px', borderRadius: 'var(--radius)' }}>
          <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.2 }} className="truncate">{user?.full_name}</p>
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'capitalize', marginTop: '1px' }}>{user?.role?.replace('_', ' ')}</p>
        </div>
        <button
          onClick={handleLogout}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: '8px',
            padding: '8px 10px', borderRadius: 'var(--radius)',
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--text-muted)', fontSize: '13px', fontWeight: 500,
            transition: 'var(--transition)',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--danger-dim)'; e.currentTarget.style.color = 'var(--danger)' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-muted)' }}
        >
          <LogOut size={15} /> Sign out
        </button>
      </div>
    </aside>
  )
}