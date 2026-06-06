import apiClient from './client'

// ─── Vendors ──────────────────────────────────────────────────────────────────
export const vendorApi = {
  // GET /vendors?search=&category=&status=
  list: (params) => apiClient.get('/vendors', { params }),

  // POST /vendors  [admin, procurement_officer]
  create: (data) => apiClient.post('/vendors', data),

  // GET /vendors/:id
  get: (id) => apiClient.get(`/vendors/${id}`),

  // PATCH /vendors/:id  [admin, procurement_officer]
  update: (id, data) => apiClient.patch(`/vendors/${id}`, data),

  // DELETE /vendors/:id  [admin]
  delete: (id) => apiClient.delete(`/vendors/${id}`),

  // GET /vendors/categories/list
  categories: () => apiClient.get('/vendors/categories/list'),
}

// ─── RFQs ─────────────────────────────────────────────────────────────────────
export const rfqApi = {
  // GET /rfqs?status=&search=
  list: (params) => apiClient.get('/rfqs', { params }),

  // POST /rfqs  [admin, procurement_officer]
  create: (data) => apiClient.post('/rfqs', data),

  // GET /rfqs/:id  → RFQDetail
  get: (id) => apiClient.get(`/rfqs/${id}`),

  // PATCH /rfqs/:id  [admin, procurement_officer]
  update: (id, data) => apiClient.patch(`/rfqs/${id}`, data),

  // POST /rfqs/:id/close  [admin, procurement_officer]
  close: (id) => apiClient.post(`/rfqs/${id}/close`),
}

// ─── Quotations ───────────────────────────────────────────────────────────────
export const quotationApi = {
  // GET /quotations?rfq_id=&vendor_id=&status=
  list: (params) => apiClient.get('/quotations', { params }),

  // POST /quotations  [vendor only]
  submit: (data) => apiClient.post('/quotations', data),

  // GET /quotations/compare/:rfq_id  [admin, procurement_officer, manager]
  compare: (rfqId) => apiClient.get(`/quotations/compare/${rfqId}`),

  // GET /quotations/:id
  get: (id) => apiClient.get(`/quotations/${id}`),

  // PATCH /quotations/:id
  update: (id, data) => apiClient.patch(`/quotations/${id}`, data),

  // POST /quotations/:id/shortlist  [admin, procurement_officer]
  shortlist: (id) => apiClient.post(`/quotations/${id}/shortlist`),
}

// ─── Approvals ────────────────────────────────────────────────────────────────
export const approvalApi = {
  // GET /approvals?status=  [admin, manager, procurement_officer]
  list: (params) => apiClient.get('/approvals', { params }),

  // POST /approvals  [admin, procurement_officer]
  request: (data) => apiClient.post('/approvals', data),

  // POST /approvals/:id/decide  [admin, manager]
  decide: (id, data) => apiClient.post(`/approvals/${id}/decide`, data),

  // GET /approvals/purchase-orders
  listPOs: () => apiClient.get('/approvals/purchase-orders'),

  // POST /approvals/purchase-orders?quotation_id=&tax_rate=  [admin, procurement_officer]
  createPO: (quotationId, taxRate = 18.0) =>
    apiClient.post('/approvals/purchase-orders', {
      quotation_id: quotationId,
      tax_rate: taxRate,
    }),

  // GET /approvals/purchase-orders/:id
  getPO: (id) => apiClient.get(`/approvals/purchase-orders/${id}`),

  // GET /approvals/invoices
  listInvoices: () => apiClient.get('/approvals/invoices'),

  // POST /approvals/invoices  [admin, procurement_officer]
  createInvoice: (data) => apiClient.post('/approvals/invoices', data),

  // GET /approvals/invoices/:id
  getInvoice: (id) => apiClient.get(`/approvals/invoices/${id}`),

  // GET /approvals/invoices/:id/pdf  → blob download
  downloadInvoicePdf: (id) =>
    apiClient.get(`/approvals/invoices/${id}/pdf`, { responseType: 'blob' }),

  // POST /approvals/invoices/:id/send-email  [admin, procurement_officer]
  sendInvoiceEmail: (id, data) =>
    apiClient.post(`/approvals/invoices/${id}/send-email`, data),

  // PATCH /approvals/invoices/:id/mark-paid  [admin, procurement_officer]
  markInvoicePaid: (id) =>
    apiClient.patch(`/approvals/invoices/${id}/mark-paid`),
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const dashboardApi = {
  // GET /dashboard/stats  → DashboardStats
  stats: () => apiClient.get('/dashboard/stats'),

  // GET /dashboard/activity?limit=20
  activity: (limit = 20) => apiClient.get('/dashboard/activity', { params: { limit } }),
}