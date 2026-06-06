import React, { useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm, useFieldArray } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Plus, X } from 'lucide-react'
import { quotationApi, rfqApi } from '../api/procurementApi'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../context/AuthContext'
import { Card } from '../components/ui/Card'
import { Table } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Select, Textarea } from '../components/ui/FormFields'
import { ErrorMessage } from '../components/ui/Feedback'
import { fmtDate, fmtCurrency, QUOTATION_STATUS_VARIANT } from '../utils/helpers'

function SubmitQuotationForm({ onSave, onCancel }) {
  const [saving, setSaving] = useState(false)
  const { data: rfqs } = useApi(
    useCallback(() => rfqApi.list({ status: 'published' }), [])
  )
  const { register, handleSubmit, control, watch, formState: { errors } } = useForm({
    defaultValues: {
      rfq_id: '', delivery_days: 7, notes: '',
      items: [{ rfq_item_id: null, description: '', quantity: 1, unit_price: 0 }],
    }
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      await quotationApi.submit({
        ...data,
        rfq_id: parseInt(data.rfq_id),
        delivery_days: parseInt(data.delivery_days),
        items: data.items.map(i => ({
          rfq_item_id: i.rfq_item_id ? parseInt(i.rfq_item_id) : null,
          description: i.description,
          quantity: parseFloat(i.quantity),
          unit_price: parseFloat(i.unit_price),
        })),
      })
      toast.success('Quotation submitted')
      onSave()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to submit')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <Select label="RFQ *" error={errors.rfq_id?.message}
        {...register('rfq_id', { required: 'Select an RFQ', validate: v => v !== '' || 'Required' })}>
        <option value="">Select RFQ...</option>
        {rfqs?.map(r => <option key={r.id} value={r.id}>{r.rfq_number} – {r.title}</option>)}
      </Select>
      <Input label="Delivery Days *" type="number" min="1"
        error={errors.delivery_days?.message}
        {...register('delivery_days', { required: true, min: { value: 1, message: 'Min 1 day' } })} />
      <Textarea label="Notes" rows={2} {...register('notes')} />

      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
          <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>Items *</label>
          <Button size="sm" variant="ghost" type="button" icon={<Plus size={12} />}
            onClick={() => append({ rfq_item_id: null, description: '', quantity: 1, unit_price: 0 })}>
            Add
          </Button>
        </div>
        {fields.map((field, i) => (
          <div key={field.id} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 28px', gap: '8px', alignItems: 'end', marginBottom: '8px' }}>
            <Input placeholder="Description *"
              {...register(`items.${i}.description`, { required: true })} />
            <Input type="number" placeholder="Qty" min="0.01" step="0.01"
              {...register(`items.${i}.quantity`, { required: true, min: 0.01 })} />
            <Input type="number" placeholder="Unit price" min="0.01" step="0.01"
              {...register(`items.${i}.unit_price`, { required: true, min: 0.01 })} />
            <Button size="sm" variant="danger" type="button" onClick={() => remove(i)} style={{ height: 34 }}>
              <X size={13} />
            </Button>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
        <Button variant="secondary" type="button" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>Submit Quotation</Button>
      </div>
    </form>
  )
}

export default function Quotations() {
  const { isVendor, isProcurement, isAdmin, isManager } = useAuth()
  const navigate = useNavigate()
  const [status,   setStatus]   = useState('')
  const [showForm, setShowForm] = useState(false)

  const fetcher = useCallback(
    () => quotationApi.list({ status: status || undefined }),
    [status]
  )
  const { data: quotations, loading, error, execute: reload } = useApi(fetcher)

  const handleShortlist = async (id) => {
    try {
      await quotationApi.shortlist(id)
      toast.success('Quotation shortlisted')
      reload()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed')
    }
  }

  const columns = [
    { key: 'id', label: '#', render: v => `#${v}` },
    { key: 'vendor',       label: 'Vendor',        render: (v) => v?.company_name || '—' },
    { key: 'rfq_id',       label: 'RFQ',           render: (v, r) => (
      <Link to={`/rfqs/${v}`} onClick={e => e.stopPropagation()} style={{ color: 'var(--accent-light)', fontWeight: 500 }}>View RFQ</Link>
    )},
    { key: 'total_amount', label: 'Total',          render: v => <span style={{ fontWeight: 600, color: 'var(--success)' }}>{fmtCurrency(v)}</span> },
    { key: 'delivery_days',label: 'Delivery',       render: v => `${v} days` },
    { key: 'status',       label: 'Status',         render: v => <Badge variant={QUOTATION_STATUS_VARIANT[v]}>{v?.replace('_', ' ')}</Badge> },
    { key: 'submitted_at', label: 'Submitted',      render: v => fmtDate(v) },
    ...((isAdmin || isProcurement) ? [{
      key: '_actions', label: '',
      render: (_, row) => row.status === 'submitted' ? (
        <Button size="sm" variant="success" onClick={e => { e.stopPropagation(); handleShortlist(row.id) }}>
          Shortlist
        </Button>
      ) : null,
    }] : []),
  ]

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '24px', color: 'var(--text-primary)' }}>Quotations</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Vendor price submissions</p>
        </div>
        {isVendor && (
          <Button icon={<Plus size={15} />} onClick={() => setShowForm(true)}>Submit Quotation</Button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '10px' }}>
        <select value={status} onChange={e => { setStatus(e.target.value); reload() }}
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px', fontSize: '14px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', outline: 'none', cursor: 'pointer' }}>
          <option value="">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error ? (
        <ErrorMessage message={error} onRetry={reload} />
      ) : (
        <Card padding="0">
          <Table columns={columns} data={quotations} loading={loading}
            onRowClick={row => navigate(`/quotations/${row.id}`)}
            emptyMessage="No quotations found" />
        </Card>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Submit Quotation" width="600px">
        <SubmitQuotationForm onSave={() => { setShowForm(false); reload() }} onCancel={() => setShowForm(false)} />
      </Modal>
    </div>
  )
}