<div align="center">

```
██╗   ██╗███████╗███╗   ██╗██████╗  ██████╗ ██████╗ ██████╗ ██╗██████╗  ██████╗ ███████╗
██║   ██║██╔════╝████╗  ██║██╔══██╗██╔═══██╗██╔══██╗██╔══██╗██║██╔══██╗██╔════╝ ██╔════╝
██║   ██║█████╗  ██╔██╗ ██║██║  ██║██║   ██║██████╔╝██████╔╝██║██║  ██║██║  ███╗█████╗  
╚██╗ ██╔╝██╔══╝  ██║╚██╗██║██║  ██║██║   ██║██╔══██╗██╔══██╗██║██║  ██║██║   ██║██╔══╝  
 ╚████╔╝ ███████╗██║ ╚████║██████╔╝╚██████╔╝██║  ██║██████╔╝██║██████╔╝╚██████╔╝███████╗
  ╚═══╝  ╚══════╝╚═╝  ╚═══╝╚═════╝  ╚═════╝ ╚═╝  ╚═╝╚═════╝ ╚═╝╚═════╝  ╚═════╝ ╚══════╝
```

# VendorBridge — Procurement & Vendor Management ERP

**A full-stack ERP system to manage vendors, RFQs, quotations, approvals, and purchase orders — end to end.**

[![FastAPI](https://img.shields.io/badge/FastAPI-0.111.0-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-336791?style=flat-square&logo=postgresql&logoColor=white)](https://postgresql.org)
[![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![Vite](https://img.shields.io/badge/Vite-5.3-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Happy Path Flow](#-happy-path-flow)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [API Reference](#-api-reference)
- [User Roles](#-user-roles)
- [Database Schema](#-database-schema)
- [Screenshots](#-screenshots)
- [Known Issues](#-known-issues)

---

## 🚀 Overview

VendorBridge is a **Procurement & Vendor Management ERP** that streamlines the entire procurement lifecycle — from raising a Request for Quotation (RFQ) to generating a Purchase Order (PO) — with role-based access control, approval workflows, and invoice tracking.

### ✨ Core Features

| Feature | Description |
|---|---|
| 🔐 **Auth & RBAC** | JWT-based login with 4 roles: Admin, Manager, Procurement Officer, Vendor |
| 🏢 **Vendor Management** | Register, manage, and categorize vendors |
| 📋 **RFQ Management** | Create, publish, and close Requests for Quotation |
| 💰 **Quotation Submission** | Vendors submit itemized quotations against published RFQs |
| ✅ **Approval Workflow** | Multi-level approval process with manager decision |
| 📦 **Purchase Orders** | Auto-generate POs from approved quotations with tax calculation |
| 🧾 **Invoice Tracking** | Generate, email, and mark invoices as paid |
| 📊 **Dashboard** | Real-time stats, activity logs, and procurement analytics |

---

## 🔄 Happy Path Flow

```
┌─────────┐     ┌─────────┐     ┌────────────┐     ┌──────────┐     ┌────────┐
│  LOGIN  │────▶│ CREATE  │────▶│  SUBMIT    │────▶│ APPROVE  │────▶│GENERATE│
│         │     │   RFQ   │     │ QUOTATION  │     │QUOTATION │     │   PO   │
└─────────┘     └─────────┘     └────────────┘     └──────────┘     └────────┘
   User             Procurement      Vendor            Manager         Procurement
   Auth             Officer          Portal            Review          Officer
```

**Step-by-step:**

1. **Login** → User authenticates and receives a JWT token
2. **Create RFQ** → Procurement Officer creates an RFQ with items and assigns vendors
3. **Publish RFQ** → RFQ status changes from `draft` → `published`
4. **Submit Quotation** → Invited vendor submits an itemized quotation
5. **Shortlist** → Procurement Officer shortlists the best quotation
6. **Request Approval** → Sends quotation for manager approval
7. **Approve** → Manager approves the quotation
8. **Generate PO** → Procurement Officer generates a Purchase Order
9. **Invoice** → Invoice is created, emailed, and marked as paid

---

## 🛠 Tech Stack

### Backend
| Package | Version | Purpose |
|---|---|---|
| `FastAPI` | 0.111.0 | REST API framework |
| `SQLAlchemy` | 2.0.30 | ORM |
| `PostgreSQL` | 16+ | Primary database |
| `psycopg2-binary` | 2.9.9 | PostgreSQL adapter |
| `python-jose` | 3.3.0 | JWT authentication |
| `passlib[bcrypt]` | 1.7.4 | Password hashing |
| `pydantic` | 2.7.1 | Data validation |
| `reportlab` | 4.2.0 | PDF invoice generation |
| `slowapi` | 0.1.9 | Rate limiting |
| `uvicorn` | 0.29.0 | ASGI server |

### Frontend
| Package | Version | Purpose |
|---|---|---|
| `React` | 18.3.1 | UI framework |
| `Vite` | 5.3.1 | Build tool & dev server |
| `React Router DOM` | 6.23.1 | Client-side routing |
| `Axios` | 1.7.2 | HTTP client |
| `React Hook Form` | 7.52.0 | Form management |
| `Recharts` | 2.12.7 | Dashboard charts |
| `Lucide React` | 0.383.0 | Icon library |
| `React Hot Toast` | 2.4.1 | Toast notifications |

---

## 📁 Project Structure

```
VendorBridge-Procurement-Vendor-Management-ERP/
│
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── auth.py          # Login, signup, JWT
│   │   │   ├── vendors.py       # Vendor CRUD
│   │   │   ├── rfqs.py          # RFQ management
│   │   │   ├── quotations.py    # Quotation submission & review
│   │   │   ├── approvals.py     # Approval workflow, PO, Invoice
│   │   │   └── dashboard.py     # Stats & activity feed
│   │   ├── models.py            # SQLAlchemy ORM models
│   │   ├── schemas.py           # Pydantic request/response schemas
│   │   ├── config.py            # DB engine, env config
│   │   └── utils.py             # JWT, hashing, PDF, email helpers
│   ├── database/
│   │   └── schema.sql           # PostgreSQL schema
│   ├── main.py                  # FastAPI app entry point
│   ├── requirements.txt
│   └── .env                     # ← YOU CREATE THIS (see below)
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── client.js        # Axios instance with interceptors
│   │   │   ├── authApi.js       # Auth API calls
│   │   │   └── procurementApi.js# All other API calls
│   │   ├── components/
│   │   │   ├── common/          # ProtectedRoute, Navbar
│   │   │   ├── layout/          # AppLayout, Sidebar
│   │   │   └── ui/              # Button, Card, Table, Modal, Badge
│   │   ├── context/
│   │   │   └── AuthContext.jsx  # Auth state & role helpers
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── RFQs.jsx / RFQDetail.jsx
│   │   │   ├── Quotations.jsx / QuotationDetail.jsx
│   │   │   ├── Approvals.jsx
│   │   │   └── Vendors.jsx
│   │   ├── App.jsx              # Root routes
│   │   └── main.jsx             # React entry point
│   ├── package.json
│   └── vite.config.js
│
└── README.md
```

---

## ⚡ Getting Started

> You need **3 terminal windows** open simultaneously.

### Prerequisites

- Python 3.11 (not 3.12+)
- Node.js 18+
- PostgreSQL 16+

---

### Terminal 1 — Database Setup

```bash
# Add PostgreSQL to PATH (Windows)
set PATH=%PATH%;C:\Program Files\PostgreSQL\18\bin

# Connect to PostgreSQL
psql -U postgres

# Inside psql — run these:
CREATE DATABASE vendorbridge;
\c vendorbridge
\i 'C:/path/to/project/backend/database/schema.sql'
\q
```

---

### Terminal 2 — Python Backend

```bash
# Navigate to backend
cd VendorBridge-Procurement-Vendor-Management-ERP/backend

# Create virtual environment with Python 3.11
"C:\Users\YourName\AppData\Local\Programs\Python\Python311\python.exe" -m venv .venv311

# Activate
.venv311\Scripts\activate        # Windows
# source .venv311/bin/activate   # Linux/Mac

# Install dependencies
pip install -r requirements.txt

# Create .env file (see Environment Variables section below)

# Start the server
uvicorn main:app --reload --port 8000
```

✅ Backend runs at: `http://127.0.0.1:8000`
📖 Swagger docs at: `http://127.0.0.1:8000/docs`

---

### Terminal 3 — React Frontend

```bash
# Navigate to frontend
cd VendorBridge-Procurement-Vendor-Management-ERP/frontend

# Install packages
npm install

# Start dev server
npm run dev
```

✅ Frontend runs at: `http://localhost:5173`

---

## 🔑 Environment Variables

Create a `.env` file inside the `backend/` folder:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/vendorbridge
SECRET_KEY=supersecretkey123456789
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
FRONTEND_URL=http://localhost:5173

# Optional — for invoice email feature
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@email.com
SMTP_PASSWORD=your_app_password
```

> ⚠️ Never commit `.env` to Git. It's already in `.gitignore`.

---

## 📡 API Reference

| Method | Endpoint | Role | Description |
|---|---|---|---|
| `POST` | `/auth/signup` | Public | Register new user |
| `POST` | `/auth/login` | Public | Login & get JWT token |
| `GET` | `/auth/me` | Any | Get current user |
| `GET` | `/vendors` | Any | List all vendors |
| `POST` | `/vendors` | Admin/Procurement | Create vendor |
| `GET` | `/rfqs` | Any | List RFQs |
| `POST` | `/rfqs` | Admin/Procurement | Create RFQ |
| `POST` | `/rfqs/:id/close` | Admin/Procurement | Close RFQ |
| `GET` | `/quotations` | Any | List quotations |
| `POST` | `/quotations` | Vendor | Submit quotation |
| `POST` | `/quotations/:id/shortlist` | Admin/Procurement | Shortlist quotation |
| `POST` | `/approvals` | Admin/Procurement | Request approval |
| `POST` | `/approvals/:id/decide` | Admin/Manager | Approve or reject |
| `POST` | `/approvals/purchase-orders` | Admin/Procurement | Generate PO |
| `POST` | `/approvals/invoices` | Admin/Procurement | Create invoice |
| `GET` | `/dashboard/stats` | Any | Dashboard statistics |

Full interactive docs: `http://127.0.0.1:8000/docs`

---

## 👥 User Roles

| Role | Permissions |
|---|---|
| `admin` | Full access to everything |
| `procurement_officer` | Manage RFQs, vendors, request approvals, generate POs |
| `manager` | View and decide on approval requests |
| `vendor` | Submit and manage their own quotations |

---

## 🗄 Database Schema

Core tables and relationships:

```
users ──────────────────────────────────────────────────┐
  │                                                      │
  ├──[created_by]──▶ rfqs ──────────────────────────────┤
  │                    │                                 │
  │               rfq_items                              │
  │                    │                                 │
vendors ──[rfq_vendors]─┘                               │
  │                                                      │
  └──────────▶ quotations ──────────────────────────────┤
                   │                                     │
             quotation_items                             │
                   │                                     │
               approvals ──[approver_id]────────────────┤
                   │                                     │
           purchase_orders ──[created_by]───────────────┤
                   │                                     │
               invoices ──[created_by]──────────────────┘
```

---

## 🚨 Known Issues & Fixes Applied

| Issue | Fix |
|---|---|
| `slowapi` missing `request` param on `login` | Added `request: Request` as first param |
| `total_price` defined as both `Computed` column and `@property` | Removed duplicate `@property` |
| `create_po` indentation error | Fixed 4-space indent on function def |
| `quotation_id` undefined in log | Changed to `payload.quotation_id` |
| Python 3.14 breaks `psycopg2-binary` | Downgraded to Python 3.11 |
| `.env` parse errors from `echo` command | Recreated with PowerShell `Set-Content` |

---


## 📄 License

This project is licensed under the MIT License.

---

<div align="center">

Built with ❤️ for the Hackathon — **VendorBridge ERP**

`FastAPI` · `React` · `PostgreSQL` · `SQLAlchemy` · `Vite`

</div>
