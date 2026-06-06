# VendorBridge — Procurement & Vendor Management ERP

Procurement and vendor management platform covering vendor onboarding, RFQs, quotations, approvals, purchase orders, invoices, and analytics.

**Stack:** FastAPI + PostgreSQL (backend) · React + Vite (frontend)

---

## Project Structure

```
VendorBridge-Procurement-Vendor-Management-ERP/
│
├── README.md                          # This file — overview, audit, and fix guide
│
├── backend/                           # FastAPI REST API
│   ├── main.py                        # App entry point: CORS, router registration, health checks, create_all tables
│   ├── requirements.txt               # Python dependencies (FastAPI, SQLAlchemy, Pydantic v2, ReportLab, etc.)
│   │
│   ├── database/
│   │   └── schema.sql                 # PostgreSQL DDL: enums, tables, indexes, demo seed users/vendor
│   │
│   └── app/
│       ├── config.py                  # Env vars (DB URL, JWT, SMTP), SQLAlchemy engine & get_db dependency
│       ├── models.py                  # SQLAlchemy ORM models and enums (User, Vendor, RFQ, Quotation, PO, Invoice, …)
│       ├── schemas.py                 # Pydantic request/response DTOs for all API endpoints
│       ├── utils.py                   # JWT, password hashing, serial numbers, PDF invoice, email, activity logging
│       │
│       └── routes/                    # API route modules (one domain per file)
│           ├── auth.py                # POST /auth/login, /signup; GET /me, /users; JWT & role guards
│           ├── vendors.py             # CRUD for vendor master data
│           ├── rfqs.py                # RFQ create/list/detail/update/close
│           ├── quotations.py          # Vendor quotation submit/compare/shortlist
│           ├── approvals.py           # Approvals, purchase orders, invoices, PDF & email
│           └── dashboard.py           # GET /dashboard/stats and /activity
│
└── frontend/                          # React SPA (Vite)
    ├── index.html                     # HTML shell
    ├── package.json                   # NPM dependencies and scripts
    ├── vite.config.js                 # Vite dev server and build config
    │
    └── src/
        ├── main.jsx                   # React root, BrowserRouter, toast provider
        ├── App.jsx                    # Route definitions and layout wrapper (imported by main.jsx)
        ├── index.css                  # Global styles
        │
        ├── api/
        │   ├── client.js              # Axios instance with JWT interceptor
        │   ├── authApi.js             # Auth API calls (login, signup, me)
        │   └── procurementApi.js      # Vendors, RFQs, quotations, approvals, dashboard API calls
        │
        ├── context/
        │   └── AuthContext.jsx        # Auth state, role helpers (canApprove, canCreatePO, …)
        │
        ├── hooks/
        │   └── useApi.js              # Reusable data-fetch hook
        │
        ├── utils/
        │   └── helpers.js             # Formatting and small UI helpers
        │
        ├── components/
        │   ├── common/
        │   │   └── ProtectedRoute.jsx # Redirect unauthenticated / wrong-role users
        │   ├── layout/
        │   │   ├── AppLayout.jsx      # Shell: sidebar + outlet
        │   │   └── Sidebar.jsx        # Role-aware navigation links
        │   └── ui/                    # Reusable UI primitives (Button, Card, Table, Modal, Badge, …)
        │
        └── pages/                     # Route-level screens
            ├── Login.jsx              # Login form
            ├── Signup.jsx             # Registration form
            ├── Dashboard.jsx          # KPI cards, recent POs/invoices, spending chart
            ├── Vendors.jsx            # Vendor list and management
            ├── RFQs.jsx               # RFQ list
            ├── RFQDetail.jsx          # Single RFQ detail
            ├── Quotations.jsx         # Quotation list
            └── QuotationDetail.jsx    # Quotation detail, shortlist, request approval
```

---

## Backend Audit — Verification & How to Fix

Each item was checked against the current codebase. **Status** indicates whether the issue exists today.

### Blocking (fix before production)

| # | Issue | Status | Location | How to Solve |
|---|-------|--------|----------|--------------|
| 11 Done | `payload.status.upper()` crashes on enum | **Present** | `backend/app/routes/approvals.py:142` | `ApprovalStatus` has no `.upper()`. Use `.value`: `f"APPROVAL_{payload.status.value.upper()}"` |
| 5 Done | Hardcoded JWT `SECRET_KEY` fallback | **Present** | `backend/app/config.py:10` | Fail fast if missing: `SECRET_KEY: str = os.environ["SECRET_KEY"]` (or validate in startup and raise `RuntimeError`) |

### High severity

| # | Issue | Status | Location | How to Solve |
|---|-------|--------|----------|--------------|
| 1 Done | `create_po` uses query params, not JSON body | **Present** | `approvals.py:168–173` | Change signature to `payload: POCreate`, read `payload.quotation_id` and `payload.tax_rate`. Update frontend `procurementApi.js` `createPO` to POST JSON body instead of query params. |
| 4 Done | JWT `sub` cast can 500 on bad token | **Present** | `backend/app/routes/auth.py:20–23` | Wrap in try/except: `try: user_id = int(payload.get("sub", ""))` except `(TypeError, ValueError): raise HTTPException(401, "Invalid token payload")` |
| 7 Done | No rate limiting on auth endpoints | **Present** | `auth.py`, `main.py` | Add `slowapi` (or `fastapi-limiter`). Example: `@limiter.limit("10/minute")` on `/auth/login` and `/auth/signup`, keyed by client IP. |
| 8 Done | Serial number race condition (`COUNT + 1`) | **Present** | `backend/app/utils.py:55–70` | Add PostgreSQL sequences in `schema.sql` (`po_seq`, `inv_seq`, `rfq_seq`). Replace count logic with `SELECT nextval('po_seq')` via `sqlalchemy.text`. |
| 9 Done | IDOR on `get_po` / `get_invoice` | **Present** | `approvals.py:212–218`, `272–278` | If `current_user.role == UserRole.vendor`, resolve vendor profile and return 403 when `po.vendor_id != vendor.id` (same for invoices). Also apply to PDF download and email endpoints. |

### Medium severity

| # | Issue | Status | Location | How to Solve |
|---|-------|--------|----------|--------------|
| 2 Done | `require_roles()` uses string literals | **Present** | `auth.py:29–36`; callers in `approvals.py`, `rfqs.py`, `quotations.py`, `vendors.py` | Change to `require_roles(UserRole.admin, UserRole.procurement_officer)` and compare with enum values consistently. |
| 6 Done | SMTP errors may leak credentials | **Present** | `backend/app/utils.py:251` | Log only exception type: `logging.error("Email send failed: %s", type(e).__name__)`. Use Python `logging`, not `print`. |
| 10 Done | Approval auto-assigns first manager | **Present** | `approvals.py:91–98` | Add optional `approver_id: Optional[int]` to `ApprovalCreate` in `schemas.py`. If provided, validate user is active manager/admin; else fall back to current auto-select. |
| 12 Done | `_load_po` missing `quotation.vendor` join | **Present** | `approvals.py:36–44` | Add `joinedload(PurchaseOrder.quotation).joinedload(Quotation.vendor)` to avoid lazy-load after session close. |
| 13 Done| `total_price` duplicated (SQL generated + Python `@property`) | **Present** | `schema.sql:118`, `models.py:187–189` | Pick one: (A) map DB column with `Column(Numeric, Computed("quantity * unit_price"))`, or (B) remove generated column from SQL and keep `@property`. |
| 15 Done | Role checks use `"vendor"` string | **Present** | `rfqs.py:35`, `quotations.py:43`, `approvals.py:159,232` | Replace with `current_user.role == UserRole.vendor`. |
| — Done | Uninvited vendors can submit quotations | **Present** | `quotations.py:76–81` | After RFQ validation, check `RFQVendor` membership: `db.query(RFQVendor).filter_by(rfq_id=..., vendor_id=...).first()` or 403. |
| — Done | RFQ always created as `published` (draft unused) | **Present** | `rfqs.py:68` | Either default to `RFQStatus.draft` and add `POST /rfqs/{id}/publish`, or remove `draft` from enum/schema if not needed. |
| — Done | Email failure returns HTTP 200 | **Present** | `approvals.py:327–328` | On `sent == False`, raise `HTTPException(503, "Email delivery failed")` or return 202 with explicit `"sent": false` and document client handling. |

### Low severity

| # | Issue | Status | Location | How to Solve |
|---|-------|--------|----------|--------------|
| 3 Done | Imports inside function bodies | **Present** | `approvals.py:92,158,231`; `dashboard.py:21,71`; `utils.py:56,62,68,77` | Move all imports to top of each file. |
| 14 Done | Dashboard monthly spending shows oldest 6 months | **Present** | `dashboard.py:41–45` | Filter `PurchaseOrder.created_at >= six_months_ago`, order by year/month **desc**, then `limit(6)`. |

### Not an issue (audit correction)

| # | Issue | Status | Notes |
|---|-------|--------|-------|
| — Done | `RFQCreate.vendor_ids` Pydantic v1 `min_length` | **Not present** | Project uses **Pydantic 2.7.1** (`requirements.txt`). `List[int] = Field(..., min_length=1)` is valid v2 syntax and enforces non-empty lists. No change required. |

---



---

## Production Readiness Verdict

| Category | Score | Summary |
|----------|-------|---------|
| Architecture | 7/10 | Clean layering; loses points for query-param POST, local imports, auto-manager assignment |
| Security | 5/10 | JWT structure OK; fallback secret, no auth rate limit, IDOR, missing RFQ-vendor check |
| Performance | 6/10 | Good `joinedload` usage; serial-number race and broken dashboard date filter |
| Scalability | 6/10 | Reasonable DB pool; no caching; COUNT-based IDs don't scale under concurrency |
| Maintainability | 7/10 | Clear module split; string/enum role mixing hurts long-term |
| Code Quality | 7/10 | Consistent style; approval crash and unused `POCreate` are gaps |
| API Design | 7/10 | REST-ish and consistent; `create_po` deviation and no pagination |

**Verdict:** Suitable for a controlled hackathon demo. **Not production-ready** until Issues 5, 11, 9, 4, 7, and 8 are resolved.

---

## Quick Start

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt

# Create .env with SECRET_KEY and DATABASE_URL (no fallback in production)
psql -U postgres -d vendorbridge -f database/schema.sql

uvicorn main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:5173

### Demo credentials (from `schema.sql`)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@vendorbridge.com | Password@123 |
| Procurement Officer | officer@vendorbridge.com | Password@123 |
| Manager | manager@vendorbridge.com | Password@123 |
| Vendor | vendor@vendorbridge.com | Password@123 |
