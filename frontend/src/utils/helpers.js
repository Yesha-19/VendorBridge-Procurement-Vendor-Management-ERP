import { format, formatDistanceToNow, parseISO } from 'date-fns'

export const fmtDate = (d) => {
  if (!d) return '—'
  try { return format(typeof d === 'string' ? parseISO(d) : d, 'dd MMM yyyy') }
  catch { return '—' }
}

export const fmtDateTime = (d) => {
  if (!d) return '—'
  try { return format(typeof d === 'string' ? parseISO(d) : d, 'dd MMM yyyy, HH:mm') }
  catch { return '—' }
}

export const fmtRelative = (d) => {
  if (!d) return '—'
  try { return formatDistanceToNow(typeof d === 'string' ? parseISO(d) : d, { addSuffix: true }) }
  catch { return '—' }
}

export const fmtCurrency = (n, symbol = '₹') => {
  if (n == null) return '—'
  return `${symbol}${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export const fmtNumber = (n) => {
  if (n == null) return '—'
  return Number(n).toLocaleString('en-IN')
}

// Status badge variant maps
export const VENDOR_STATUS_VARIANT = {
  active:   'success',
  inactive: 'muted',
  pending:  'warning',
}

export const RFQ_STATUS_VARIANT = {
  draft:     'muted',
  published: 'success',
  closed:    'info',
  cancelled: 'danger',
}

export const QUOTATION_STATUS_VARIANT = {
  submitted:    'info',
  under_review: 'warning',
  shortlisted:  'accent',
  rejected:     'danger',
  accepted:     'success',
}

export const APPROVAL_STATUS_VARIANT = {
  pending:  'warning',
  approved: 'success',
  rejected: 'danger',
}

export const PO_STATUS_VARIANT = {
  generated:    'accent',
  sent:         'info',
  acknowledged: 'warning',
  completed:    'success',
  cancelled:    'danger',
}

export const INVOICE_STATUS_VARIANT = {
  draft:     'muted',
  sent:      'info',
  paid:      'success',
  overdue:   'danger',
  cancelled: 'muted',
}

export const ROLE_LABEL = {
  admin:               'Admin',
  procurement_officer: 'Procurement Officer',
  manager:             'Manager',
  vendor:              'Vendor',
}

export const clsx = (...args) =>
  args.flat().filter(Boolean).join(' ')