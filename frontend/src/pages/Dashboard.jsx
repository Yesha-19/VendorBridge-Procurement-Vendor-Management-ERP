import React, { useEffect, useState, useCallback } from 'react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import { FileText, Building2, Clock, ShoppingCart, Receipt, TrendingUp } from 'lucide-react'
import { dashboardApi } from '../api/procurementApi'
import { useAuth } from '../context/AuthContext'
import { StatCard } from '../components/ui/StatCard'
import { Card, CardHeader } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { PageLoader, ErrorMessage } from '../components/ui/Feedback'
import { fmtCurrency, fmtDateTime, fmtRelative, PO_STATUS_VARIANT, INVOICE_STATUS_VARIANT, ROLE_LABEL } from '../utils/helpers'

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

export default function Dashboard() {
  const { user } = useAuth()
  const [stats,    setStats]    = useState(null)
  const [activity, setActivity] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const [statsRes, actRes] = await Promise.all([
        dashboardApi.stats(),
        dashboardApi.activity(15),
      ])
      setStats(statsRes.data)
      setActivity(actRes.data)
    } catch {
      setError('Failed to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <PageLoader />
  if (error)   return <ErrorMessage message={error} onRetry={load} />

  const chartData = stats?.monthly_spending?.map(m => ({
    name: MONTH_NAMES[(m.month - 1)],
    total: m.total,
  })) || []

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '26px', color: 'var(--text-primary)' }}>
          Dashboard
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '3px' }}>
          Welcome back, <strong style={{ color: 'var(--text-primary)' }}>{user?.full_name}</strong> · {ROLE_LABEL[user?.role]}
        </p>
      </div>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '14px' }}>
        <StatCard label="Total RFQs"         value={stats?.total_rfqs}         icon={FileText}     variant="accent" />
        <StatCard label="Active RFQs"        value={stats?.active_rfqs}        icon={TrendingUp}   variant="success" />
        <StatCard label="Pending Approvals"  value={stats?.pending_approvals}  icon={Clock}        variant="warning" />
        <StatCard label="Vendors"            value={stats?.total_vendors}      icon={Building2}    variant="info" />
        <StatCard label="Purchase Orders"    value={stats?.total_pos}          icon={ShoppingCart} variant="accent" />
        <StatCard label="Invoices"           value={stats?.total_invoices}     icon={Receipt}      variant="success" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '16px' }}>
        {/* Spending chart */}
        <Card>
          <CardHeader title="Monthly Spending" subtitle="Last 6 months procurement spend" />
          {chartData.length === 0 ? (
            <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
              No spending data yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="accentGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#4f7cff" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#4f7cff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', color: 'var(--text-primary)', fontSize: '13px' }}
                  formatter={(v) => [fmtCurrency(v), 'Spend']}
                />
                <Area type="monotone" dataKey="total" stroke="#4f7cff" strokeWidth={2} fill="url(#accentGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Card>

        {/* Activity feed */}
        <Card>
          <CardHeader title="Activity" subtitle="Recent actions" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: 240, overflowY: 'auto' }}>
            {activity.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No activity yet</p>
            ) : activity.map(log => (
              <div key={log.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px', paddingBottom: '10px', borderBottom: '1px solid var(--border)' }}>
                <p style={{ fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.4 }}>
                  <span style={{ fontWeight: 600, color: 'var(--accent-light)' }}>{log.user?.full_name || 'System'}</span>
                  {' · '}
                  <span style={{ color: 'var(--text-secondary)' }}>{log.action.replace(/_/g, ' ').toLowerCase()}</span>
                </p>
                {log.detail && <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{log.detail}</p>}
                <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{fmtRelative(log.created_at)}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent POs & Invoices */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <Card>
          <CardHeader title="Recent Purchase Orders" />
          {stats?.recent_pos?.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No purchase orders yet</p>
          ) : stats?.recent_pos?.map(po => (
            <div key={po.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div>
                <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{po.po_number}</p>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{po.vendor?.company_name}</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--accent-light)' }}>{fmtCurrency(po.total_amount)}</p>
                <Badge variant={PO_STATUS_VARIANT[po.status]}>{po.status}</Badge>
              </div>
            </div>
          ))}
        </Card>

        <Card>
          <CardHeader title="Recent Invoices" />
          {stats?.recent_invoices?.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No invoices yet</p>
          ) : stats?.recent_invoices?.map(inv => (
            <div key={inv.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div>
                <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{inv.invoice_number}</p>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{inv.vendor?.company_name}</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--accent-light)' }}>{fmtCurrency(inv.total_amount)}</p>
                <Badge variant={INVOICE_STATUS_VARIANT[inv.status]}>{inv.status}</Badge>
              </div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}