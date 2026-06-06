import React, { useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, Building2, Calendar, Package } from 'lucide-react'
import { rfqApi, quotationApi } from '../api/procurementApi'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../context/AuthContext'
import { Card, CardHeader } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { PageLoader, ErrorMessage } from '../components/ui/Feedback'
import { fmtDate, fmtDateTime, RFQ_STATUS_VARIANT, QUOTATION_STATUS_VARIANT, fmtCurrency } from '../utils/helpers'

export default function RFQDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { canManageRFQs } = useAuth()

  const fetcher = useCallback(() => rfqApi.get(id), [id])
  const { data: rfq, loading, error, execute: reload } = useApi(fetcher)

  const { data: quotations, loading: qLoading } = useApi(
    useCallback(() => quotationApi.list({ rfq_id: id }), [id])
  )

  if (loading) return <PageLoader />
  if (error)   return <ErrorMessage message={error} />

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} />} onClick={() => navigate(-1)}>Back</Button>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '22px', color: 'var(--text-primary)' }}>{rfq?.title}</h1>
            <Badge variant={RFQ_STATUS_VARIANT[rfq?.status]}>{rfq?.status}</Badge>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>{rfq?.rfq_number}</p>
        </div>
        {canManageRFQs && rfq?.status === 'published' && (
          <Button variant="secondary" onClick={async () => {
            if (!window.confirm('Close this RFQ?')) return
            await rfqApi.close(id)
            toast.success('RFQ closed')
            reload()
          }}>Close RFQ</Button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <Card>
          <CardHeader title="Details" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {rfq?.description && (
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>{rfq.description}</p>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-secondary)' }}>
              <Calendar size={14} color="var(--text-muted)" />
              <span>Deadline: <strong style={{ color: 'var(--text-primary)' }}>{fmtDateTime(rfq?.deadline)}</strong></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-secondary)' }}>
              <span>Created by: <strong style={{ color: 'var(--text-primary)' }}>{rfq?.creator?.full_name || '—'}</strong></span>
            </div>
            <div style={{ display: 'flex', gap: '16px', marginTop: '4px' }}>
              <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--radius)', padding: '10px 16px', textAlign: 'center' }}>
                <p style={{ fontSize: '20px', fontWeight: 800, fontFamily: 'var(--font-display)', color: 'var(--accent-light)' }}>{rfq?.vendor_count || 0}</p>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Vendors</p>
              </div>
              <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--radius)', padding: '10px 16px', textAlign: 'center' }}>
                <p style={{ fontSize: '20px', fontWeight: 800, fontFamily: 'var(--font-display)', color: 'var(--success)' }}>{rfq?.quotation_count || 0}</p>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Quotations</p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Assigned Vendors" icon={Building2} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {rfq?.assigned_vendors?.length === 0 ? (
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No vendors assigned</p>
            ) : rfq?.assigned_vendors?.map(v => (
              <div key={v.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)' }}>
                <div>
                  <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{v.company_name}</p>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{v.contact_person}</p>
                </div>
                <Badge variant={QUOTATION_STATUS_VARIANT[v.status] || 'muted'}>{v.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Line Items */}
      <Card>
        <CardHeader title="Line Items" icon={Package} />
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['#', 'Item Name', 'Description', 'Quantity', 'Unit'].map(h => (
                <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rfq?.items?.map((item, i) => (
              <tr key={item.id} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--text-muted)' }}>{i + 1}</td>
                <td style={{ padding: '10px 12px', fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>{item.name}</td>
                <td style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--text-secondary)' }}>{item.description || '—'}</td>
                <td style={{ padding: '10px 12px', fontSize: '14px', color: 'var(--text-primary)' }}>{item.quantity}</td>
                <td style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--text-muted)' }}>{item.unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Quotations for this RFQ */}
      <Card>
        <CardHeader title="Quotations Received"
          action={canManageRFQs && quotations?.length > 0 && (
            <Link to={`/rfqs/${id}/compare`}>
              <Button variant="secondary" size="sm">Compare Quotations</Button>
            </Link>
          )}
        />
        {quotations?.length === 0 ? (
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No quotations received yet</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Vendor', 'Total Amount', 'Delivery Days', 'Status', 'Submitted', ''].map(h => (
                    <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {quotations?.map(q => (
                  <tr key={q.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 12px', fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>{q.vendor?.company_name}</td>
                    <td style={{ padding: '10px 12px', fontSize: '13px', fontWeight: 600, color: 'var(--success)' }}>{fmtCurrency(q.total_amount)}</td>
                    <td style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--text-secondary)' }}>{q.delivery_days} days</td>
                    <td style={{ padding: '10px 12px' }}><Badge variant={QUOTATION_STATUS_VARIANT[q.status]}>{q.status?.replace('_', ' ')}</Badge></td>
                    <td style={{ padding: '10px 12px', fontSize: '12px', color: 'var(--text-muted)' }}>{fmtDate(q.submitted_at)}</td>
                    <td style={{ padding: '10px 12px' }}>
                      <Link to={`/quotations/${q.id}`}>
                        <Button variant="ghost" size="sm">View</Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}