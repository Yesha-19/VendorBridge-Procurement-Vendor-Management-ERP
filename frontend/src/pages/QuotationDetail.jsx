import React, { useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft } from 'lucide-react'
import { quotationApi, approvalApi } from '../api/procurementApi'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../context/AuthContext'
import { Card, CardHeader } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { PageLoader, ErrorMessage } from '../components/ui/Feedback'
import { fmtDate, fmtCurrency, QUOTATION_STATUS_VARIANT } from '../utils/helpers'

export default function QuotationDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isAdmin, isProcurement } = useAuth()

  const fetcher = useCallback(() => quotationApi.get(id), [id])
  const { data: q, loading, error, execute: reload } = useApi(fetcher)

  if (loading) return <PageLoader />
  if (error)   return <ErrorMessage message={error} />

  const handleShortlist = async () => {
    try {
      await quotationApi.shortlist(id)
      toast.success('Shortlisted')
      reload()
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed') }
  }

  const handleRequestApproval = async () => {
    if (!window.confirm('Request approval for this quotation?')) return
    try {
      await approvalApi.request({ quotation_id: parseInt(id) })
      toast.success('Approval requested')
      reload()
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed') }
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} />} onClick={() => navigate(-1)}>Back</Button>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '22px', color: 'var(--text-primary)' }}>
              Quotation #{q?.id}
            </h1>
            <Badge variant={QUOTATION_STATUS_VARIANT[q?.status]}>{q?.status?.replace('_', ' ')}</Badge>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>From: {q?.vendor?.company_name}</p>
        </div>
        {(isAdmin || isProcurement) && (
          <div style={{ display: 'flex', gap: '8px' }}>
            {q?.status === 'submitted' && (
              <Button variant="success" size="sm" onClick={handleShortlist}>Shortlist</Button>
            )}
            {(q?.status === 'shortlisted' || q?.status === 'submitted') && (
              <Button size="sm" onClick={handleRequestApproval}>Request Approval</Button>
            )}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <Card>
          <CardHeader title="Vendor Info" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
            <Row label="Company"  value={q?.vendor?.company_name} />
            <Row label="Contact"  value={q?.vendor?.contact_person} />
            <Row label="Email"    value={q?.vendor?.email} />
            <Row label="Category" value={q?.vendor?.category || '—'} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Quotation Summary" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
            <Row label="Total Amount"  value={<span style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtCurrency(q?.total_amount)}</span>} />
            <Row label="Delivery Days" value={`${q?.delivery_days} days`} />
            <Row label="Submitted"     value={fmtDate(q?.submitted_at)} />
            {q?.notes && <Row label="Notes" value={q.notes} />}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Line Items" />
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['#', 'Description', 'Qty', 'Unit Price', 'Total'].map(h => (
                <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {q?.items?.map((item, i) => (
              <tr key={item.id} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--text-muted)' }}>{i + 1}</td>
                <td style={{ padding: '10px 12px', fontSize: '14px', color: 'var(--text-primary)' }}>{item.description}</td>
                <td style={{ padding: '10px 12px', fontSize: '14px' }}>{item.quantity}</td>
                <td style={{ padding: '10px 12px', fontSize: '14px' }}>{fmtCurrency(item.unit_price)}</td>
                <td style={{ padding: '10px 12px', fontSize: '14px', fontWeight: 600, color: 'var(--success)' }}>{fmtCurrency(item.total_price)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} style={{ padding: '12px 12px', textAlign: 'right', fontWeight: 700, color: 'var(--text-secondary)', fontSize: '14px' }}>Total</td>
              <td style={{ padding: '12px 12px', fontWeight: 800, color: 'var(--success)', fontSize: '16px' }}>{fmtCurrency(q?.total_amount)}</td>
            </tr>
          </tfoot>
        </table>
      </Card>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div style={{ display: 'flex', gap: '8px' }}>
      <span style={{ color: 'var(--text-muted)', minWidth: 110 }}>{label}:</span>
      <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{value}</span>
    </div>
  )
}