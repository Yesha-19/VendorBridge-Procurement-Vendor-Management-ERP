import React, { useState, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Plus, Search, Pencil, Trash2, Building2 } from 'lucide-react'
import { vendorApi } from '../api/procurementApi'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../context/AuthContext'
import { Card } from '../components/ui/Card'
import { Table } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Select, Textarea } from '../components/ui/FormFields'
import { PageLoader, ErrorMessage, EmptyState } from '../components/ui/Feedback'
import { fmtDate, VENDOR_STATUS_VARIANT } from '../utils/helpers'

const VENDOR_STATUSES = ['active', 'inactive', 'pending']

function VendorForm({ vendor, onSave, onCancel }) {
  const [saving, setSaving] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: vendor || { status: 'pending' }
  })

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      if (vendor?.id) {
        await vendorApi.update(vendor.id, data)
        toast.success('Vendor updated')
      } else {
        await vendorApi.create(data)
        toast.success('Vendor created')
      }
      onSave()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save vendor')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <Input label="Company Name" error={errors.company_name?.message}
          {...register('company_name', { required: 'Required', minLength: { value: 2, message: 'Min 2 chars' } })} />
        <Input label="Contact Person" error={errors.contact_person?.message}
          {...register('contact_person', { required: 'Required' })} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <Input label="Email" type="email" error={errors.email?.message}
          {...register('email', { required: vendor ? false : 'Required' })}
          disabled={!!vendor}
        />
        <Input label="Phone" {...register('phone')} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <Input label="Category" placeholder="e.g. IT, Logistics" {...register('category')} />
        <Input label="GST Number" {...register('gst_number')} />
      </div>
      <Textarea label="Address" rows={2} {...register('address')} />
      {vendor && (
        <Select label="Status" {...register('status')}>
          {VENDOR_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
        </Select>
      )}
      <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '4px' }}>
        <Button variant="secondary" onClick={onCancel} type="button">Cancel</Button>
        <Button type="submit" loading={saving}>{vendor ? 'Update' : 'Create Vendor'}</Button>
      </div>
    </form>
  )
}

export default function Vendors() {
  const { canManageVendors, isAdmin } = useAuth()
  const [search,   setSearch]   = useState('')
  const [status,   setStatus]   = useState('')
  const [modal,    setModal]    = useState(null) // null | 'create' | { id, ...vendor }
  const [deleting, setDeleting] = useState(null)

  const fetcher = useCallback(
    () => vendorApi.list({ search: search || undefined, status: status || undefined }),
    [search, status]
  )
  const { data: vendors, loading, error, execute: reload } = useApi(fetcher)

  const handleDelete = async (vendor) => {
    if (!window.confirm(`Delete ${vendor.company_name}? This cannot be undone.`)) return
    setDeleting(vendor.id)
    try {
      await vendorApi.delete(vendor.id)
      toast.success('Vendor deleted')
      reload()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to delete')
    } finally {
      setDeleting(null)
    }
  }

  const columns = [
    { key: 'company_name',   label: 'Company',        render: (v, r) => (
      <div>
        <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{v}</p>
        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{r.email}</p>
      </div>
    )},
    { key: 'contact_person', label: 'Contact' },
    { key: 'category',       label: 'Category',       render: v => v || '—' },
    { key: 'status',         label: 'Status',         render: v => <Badge variant={VENDOR_STATUS_VARIANT[v]}>{v}</Badge> },
    { key: 'rating',         label: 'Rating',         render: v => v ? `★ ${Number(v).toFixed(1)}` : '—' },
    { key: 'created_at',     label: 'Added',          render: v => fmtDate(v) },
    ...(canManageVendors ? [{
      key: '_actions', label: '',
      render: (_, row) => (
        <div style={{ display: 'flex', gap: '6px' }}>
          <Button size="sm" variant="ghost" icon={<Pencil size={13} />} onClick={(e) => { e.stopPropagation(); setModal(row) }} />
          {isAdmin && (
            <Button size="sm" variant="danger" icon={<Trash2 size={13} />} loading={deleting === row.id}
              onClick={(e) => { e.stopPropagation(); handleDelete(row) }} />
          )}
        </div>
      ),
    }] : []),
  ]

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '24px', color: 'var(--text-primary)' }}>Vendors</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Manage your supplier network</p>
        </div>
        {canManageVendors && (
          <Button icon={<Plus size={15} />} onClick={() => setModal('create')}>
            Add Vendor
          </Button>
        )}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            placeholder="Search vendors..."
            value={search}
            onChange={e => { setSearch(e.target.value); reload() }}
            style={{ width: '100%', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px 8px 32px', fontSize: '14px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', outline: 'none', boxSizing: 'border-box' }}
          />
        </div>
        <select
          value={status}
          onChange={e => { setStatus(e.target.value); reload() }}
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px', fontSize: '14px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', outline: 'none', cursor: 'pointer' }}
        >
          <option value="">All Statuses</option>
          {VENDOR_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
        </select>
      </div>

      {error ? (
        <ErrorMessage message={error} onRetry={reload} />
      ) : (
        <Card padding="0">
          <Table columns={columns} data={vendors} loading={loading}
            emptyMessage="No vendors found"
          />
        </Card>
      )}

      <Modal open={!!modal} onClose={() => { setModal(null); reload() }}
        title={modal === 'create' ? 'Add Vendor' : 'Edit Vendor'}>
        <VendorForm
          vendor={modal !== 'create' ? modal : null}
          onSave={() => { setModal(null); reload() }}
          onCancel={() => setModal(null)}
        />
      </Modal>
    </div>
  )
}