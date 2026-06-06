import React, { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm, useFieldArray } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Plus, Search, X, ChevronRight } from 'lucide-react'
import { rfqApi, vendorApi } from '../api/procurementApi'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../context/AuthContext'
import { Card } from '../components/ui/Card'
import { Table } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Select, Textarea } from '../components/ui/FormFields'
import { ErrorMessage } from '../components/ui/Feedback'
import { fmtDate, fmtDateTime, RFQ_STATUS_VARIANT } from '../utils/helpers'

function CreateRFQForm({ onSave, onCancel }) {
  const [saving, setSaving] = useState(false)
  const { data: vendors } = useApi(vendorApi.list, { errorMsg: 'Could not load vendors' })

  const { register, handleSubmit, control, formState: { errors } } = useForm({
    defaultValues: {
      title: '', description: '', deadline: '', vendor_ids: [],
      items: [{ name: '', description: '', quantity: 1, unit: 'units' }],
    }
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'items' })

  const onSubmit = async (data) => {
    const vendorIds = Array.from(document.querySelectorAll('input[name="vendor_ids"]:checked'))
      .map(el => parseInt(el.value))
    if (vendorIds.length === 0) { toast.error('Select at least one vendor'); return }

    setSaving(true)
    try {
      const payload = {
        ...data,
        vendor_ids: vendorIds,
        deadline: new Date(data.deadline).toISOString(),
        items: data.items.map(i => ({ ...i, quantity: parseFloat(i.quantity) })),
      }
      await rfqApi.create(payload)
      toast.success('RFQ created and published')
      onSave()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create RFQ')
    } finally {
      setSaving(false)
    }
  }

  const activeVendors = vendors?.filter(v => v.status === 'active') || []

  return (
    <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <Input label="Title *" error={errors.title?.message}
        {...register('title', { required: 'Title is required', minLength: { value: 3, message: 'Min 3 chars' } })} />
      <Textarea label="Description" rows={2} {...register('description')} />
      <Input label="Response Deadline *" type="datetime-local" error={errors.deadline?.message}
        {...register('deadline', { required: 'Deadline is required' })} />

      {/* Vendors */}
      <div>
        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '8px' }}>
          Assign Vendors * (select active vendors)
        </label>
        <div style={{ maxHeight: 160, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {activeVendors.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No active vendors available</p>
          ) : activeVendors.map(v => (
            <label key={v.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-primary)' }}>
              <input type="checkbox" name="vendor_ids" value={v.id}
                style={{ accentColor: 'var(--accent)', width: 14, height: 14 }} />
              <span>{v.company_name}</span>
              <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>· {v.category || 'Uncategorized'}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Items */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
          <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>Line Items *</label>
          <Button size="sm" variant="ghost" type="button" icon={<Plus size={12} />}
            onClick={() => append({ name: '', description: '', quantity: 1, unit: 'units' })}>
            Add Item
          </Button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {fields.map((field, i) => (
            <div key={field.id} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 80px 28px', gap: '8px', alignItems: 'end' }}>
              <Input placeholder="Item name" error={errors.items?.[i]?.name?.message}
                {...register(`items.${i}.name`, { required: 'Name required' })} />
              <Input type="number" placeholder="Qty" min="0.01" step="0.01"
                {...register(`items.${i}.quantity`, { required: true, min: 0.01 })} />
              <Input placeholder="Unit" {...register(`items.${i}.unit`)} />
              <Button size="sm" variant="danger" type="button" onClick={() => remove(i)} style={{ height: 34 }}>
                <X size={13} />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
        <Button variant="secondary" type="button" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>Publish RFQ</Button>
      </div>
    </form>
  )
}

export default function RFQs() {
  const { canManageRFQs } = useAuth()
  const navigate = useNavigate()
  const [search,   setSearch]   = useState('')
  const [status,   setStatus]   = useState('')
  const [showForm, setShowForm] = useState(false)

  const fetcher = useCallback(
    () => rfqApi.list({ search: search || undefined, status: status || undefined }),
    [search, status]
  )
  const { data: rfqs, loading, error, execute: reload } = useApi(fetcher)

  const handleClose = async (rfq) => {
    if (!window.confirm(`Close RFQ "${rfq.title}"?`)) return
    try {
      await rfqApi.close(rfq.id)
      toast.success('RFQ closed')
      reload()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed')
    }
  }

  const columns = [
    { key: 'rfq_number', label: 'RFQ #', render: v => <span style={{ fontFamily: 'monospace', color: 'var(--accent-light)', fontSize: '13px' }}>{v}</span> },
    { key: 'title', label: 'Title', wrap: true, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
    { key: 'status', label: 'Status', render: v => <Badge variant={RFQ_STATUS_VARIANT[v]}>{v}</Badge> },
    { key: 'deadline', label: 'Deadline', render: v => fmtDate(v) },
    { key: 'vendor_count', label: 'Vendors', render: v => v || 0 },
    { key: 'quotation_count', label: 'Quotes', render: v => v || 0 },
    { key: 'created_at', label: 'Created', render: v => fmtDate(v) },
    ...(canManageRFQs ? [{
      key: '_actions', label: '',
      render: (_, row) => row.status === 'published' ? (
        <Button size="sm" variant="secondary" onClick={e => { e.stopPropagation(); handleClose(row) }}>Close</Button>
      ) : null,
    }] : []),
  ]

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '24px', color: 'var(--text-primary)' }}>RFQs</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Request for Quotations</p>
        </div>
        {canManageRFQs && (
          <Button icon={<Plus size={15} />} onClick={() => setShowForm(true)}>New RFQ</Button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            placeholder="Search RFQs..."
            value={search}
            onChange={e => { setSearch(e.target.value); reload() }}
            style={{ width: '100%', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px 8px 32px', fontSize: '14px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', outline: 'none', boxSizing: 'border-box' }}
          />
        </div>
        <select value={status} onChange={e => { setStatus(e.target.value); reload() }}
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px', fontSize: '14px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', outline: 'none', cursor: 'pointer' }}>
          <option value="">All Statuses</option>
          <option value="published">Published</option>
          <option value="closed">Closed</option>
          <option value="draft">Draft</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {error ? (
        <ErrorMessage message={error} onRetry={reload} />
      ) : (
        <Card padding="0">
          <Table columns={columns} data={rfqs} loading={loading}
            onRowClick={row => navigate(`/rfqs/${row.id}`)}
            emptyMessage="No RFQs found" />
        </Card>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Create New RFQ" width="680px">
        <CreateRFQForm onSave={() => { setShowForm(false); reload() }} onCancel={() => setShowForm(false)} />
      </Modal>
    </div>
  )
}