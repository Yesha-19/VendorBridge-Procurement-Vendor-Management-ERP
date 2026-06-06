-- VendorBridge ERP - Complete Database Schema
-- Run: psql -U postgres -d vendorbridge -f schema.sql

-- ─── Extensions ──────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Enums ───────────────────────────────────────────────────────────────────
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('admin', 'procurement_officer', 'manager', 'vendor');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE vendor_status AS ENUM ('active', 'inactive', 'pending');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE rfq_status AS ENUM ('draft', 'published', 'closed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE quotation_status AS ENUM ('submitted', 'under_review', 'shortlisted', 'rejected', 'accepted');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE po_status AS ENUM ('generated', 'sent', 'acknowledged', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'paid', 'overdue', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ─── Users ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id          SERIAL PRIMARY KEY,
    full_name   VARCHAR(150) NOT NULL,
    email       VARCHAR(255) UNIQUE NOT NULL,
    password    VARCHAR(255) NOT NULL,
    role        user_role NOT NULL DEFAULT 'procurement_officer',
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Vendors ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS vendors (
    id              SERIAL PRIMARY KEY,
    company_name    VARCHAR(200) NOT NULL,
    contact_person  VARCHAR(150) NOT NULL,
    email           VARCHAR(255) UNIQUE NOT NULL,
    phone           VARCHAR(20),
    address         TEXT,
    category        VARCHAR(100),
    gst_number      VARCHAR(50),
    status          vendor_status NOT NULL DEFAULT 'pending',
    rating          NUMERIC(3,2) DEFAULT 0.00,
    user_id         INT REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── RFQs ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rfqs (
    id              SERIAL PRIMARY KEY,
    rfq_number      VARCHAR(50) UNIQUE NOT NULL,
    title           VARCHAR(300) NOT NULL,
    description     TEXT,
    status          rfq_status NOT NULL DEFAULT 'draft',
    deadline        TIMESTAMPTZ NOT NULL,
    created_by      INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── RFQ Line Items ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rfq_items (
    id          SERIAL PRIMARY KEY,
    rfq_id      INT NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
    name        VARCHAR(200) NOT NULL,
    description TEXT,
    quantity    NUMERIC(12,2) NOT NULL,
    unit        VARCHAR(50) DEFAULT 'units'
);

-- ─── RFQ ↔ Vendor Assignments ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rfq_vendors (
    rfq_id      INT NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
    vendor_id   INT NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    invited_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (rfq_id, vendor_id)
);

-- ─── Quotations ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS quotations (
    id              SERIAL PRIMARY KEY,
    rfq_id          INT NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
    vendor_id       INT NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    total_amount    NUMERIC(14,2) NOT NULL,
    delivery_days   INT NOT NULL,
    notes           TEXT,
    status          quotation_status NOT NULL DEFAULT 'submitted',
    submitted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (rfq_id, vendor_id)
);

-- ─── Quotation Line Items ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS quotation_items (
    id              SERIAL PRIMARY KEY,
    quotation_id    INT NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
    rfq_item_id     INT REFERENCES rfq_items(id) ON DELETE SET NULL,
    description     VARCHAR(200) NOT NULL,
    quantity        NUMERIC(12,2) NOT NULL,
    unit_price      NUMERIC(12,2) NOT NULL,
    total_price     NUMERIC(14,2) GENERATED ALWAYS AS (quantity * unit_price) STORED
);

-- ─── Approvals ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS approvals (
    id              SERIAL PRIMARY KEY,
    quotation_id    INT NOT NULL UNIQUE REFERENCES quotations(id) ON DELETE CASCADE,
    approver_id     INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status          approval_status NOT NULL DEFAULT 'pending',
    remarks         TEXT,
    requested_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decided_at      TIMESTAMPTZ
);

-- ─── Purchase Orders ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS purchase_orders (
    id              SERIAL PRIMARY KEY,
    po_number       VARCHAR(50) UNIQUE NOT NULL,
    quotation_id    INT NOT NULL UNIQUE REFERENCES quotations(id) ON DELETE RESTRICT,
    vendor_id       INT NOT NULL REFERENCES vendors(id) ON DELETE RESTRICT,
    rfq_id          INT NOT NULL REFERENCES rfqs(id) ON DELETE RESTRICT,
    subtotal        NUMERIC(14,2) NOT NULL,
    tax_rate        NUMERIC(5,2) NOT NULL DEFAULT 18.00,
    tax_amount      NUMERIC(14,2) NOT NULL,
    total_amount    NUMERIC(14,2) NOT NULL,
    status          po_status NOT NULL DEFAULT 'generated',
    created_by      INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Invoices ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS invoices (
    id              SERIAL PRIMARY KEY,
    invoice_number  VARCHAR(50) UNIQUE NOT NULL,
    po_id           INT NOT NULL UNIQUE REFERENCES purchase_orders(id) ON DELETE RESTRICT,
    vendor_id       INT NOT NULL REFERENCES vendors(id) ON DELETE RESTRICT,
    subtotal        NUMERIC(14,2) NOT NULL,
    tax_amount      NUMERIC(14,2) NOT NULL,
    total_amount    NUMERIC(14,2) NOT NULL,
    status          invoice_status NOT NULL DEFAULT 'draft',
    due_date        TIMESTAMPTZ,
    paid_at         TIMESTAMPTZ,
    created_by      INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Activity Logs ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS activity_logs (
    id          SERIAL PRIMARY KEY,
    user_id     INT REFERENCES users(id) ON DELETE SET NULL,
    action      VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id   INT,
    detail      TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Indexes ─────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_rfqs_status         ON rfqs(status);
CREATE INDEX IF NOT EXISTS idx_rfqs_created_by     ON rfqs(created_by);
CREATE INDEX IF NOT EXISTS idx_quotations_rfq      ON quotations(rfq_id);
CREATE INDEX IF NOT EXISTS idx_quotations_vendor   ON quotations(vendor_id);
CREATE INDEX IF NOT EXISTS idx_approvals_status    ON approvals(status);
CREATE INDEX IF NOT EXISTS idx_po_status           ON purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_invoice_status      ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_activity_user       ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_entity     ON activity_logs(entity_type, entity_id);

-- ─── Seed Demo Users ─────────────────────────────────────────────────────────
-- Passwords are bcrypt of "Password@123"
INSERT INTO users (full_name, email, password, role) VALUES
  ('Admin User',           'admin@vendorbridge.com',    '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'admin'),
  ('Procurement Officer',  'officer@vendorbridge.com',  '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'procurement_officer'),
  ('Manager Approver',     'manager@vendorbridge.com',  '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'manager'),
  ('Vendor User',          'vendor@vendorbridge.com',   '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'vendor')
ON CONFLICT (email) DO NOTHING;

-- ─── Seed Demo Vendor ─────────────────────────────────────────────────────────
INSERT INTO vendors (company_name, contact_person, email, phone, category, gst_number, status, user_id)
SELECT 'Acme Supplies Pvt. Ltd.', 'Vendor User', 'vendor@vendorbridge.com', '+91-9876543210', 'IT Hardware', '27AAPFU0939F1ZV', 'active', id
FROM users WHERE email = 'vendor@vendorbridge.com'
ON CONFLICT (email) DO NOTHING;