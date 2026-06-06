from __future__ import annotations
from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional, List
from datetime import datetime
from app.models import (
    UserRole, VendorStatus, RFQStatus, QuotationStatus,
    ApprovalStatus, POStatus, InvoiceStatus
)


# ─── Auth ──────────────────────────────────────────────────────────────────────
class SignupRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=6)
    role: UserRole = UserRole.procurement_officer


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: UserRole
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=6)
    role: UserRole = UserRole.procurement_officer


# ─── Vendor ───────────────────────────────────────────────────────────────────
class VendorCreate(BaseModel):
    company_name: str = Field(..., min_length=2, max_length=200)
    contact_person: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: Optional[str] = None
    address: Optional[str] = None
    category: Optional[str] = None
    gst_number: Optional[str] = None
    status: VendorStatus = VendorStatus.pending


class VendorUpdate(BaseModel):
    company_name: Optional[str] = None
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    category: Optional[str] = None
    gst_number: Optional[str] = None
    status: Optional[VendorStatus] = None


class VendorOut(BaseModel):
    id: int
    company_name: str
    contact_person: str
    email: str
    phone: Optional[str]
    address: Optional[str]
    category: Optional[str]
    gst_number: Optional[str]
    status: VendorStatus
    rating: Optional[float]
    created_at: datetime

    model_config = {"from_attributes": True}


# ─── RFQ ──────────────────────────────────────────────────────────────────────
class RFQItemCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    quantity: float = Field(..., gt=0)
    unit: str = "units"


class RFQItemOut(BaseModel):
    id: int
    name: str
    description: Optional[str]
    quantity: float
    unit: str

    model_config = {"from_attributes": True}


class RFQCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=300)
    description: Optional[str] = None
    deadline: datetime
    vendor_ids: List[int] = Field(..., min_length=1)
    items: List[RFQItemCreate] = Field(..., min_length=1)


class RFQUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    deadline: Optional[datetime] = None
    status: Optional[RFQStatus] = None


class RFQOut(BaseModel):
    id: int
    rfq_number: str
    title: str
    description: Optional[str]
    status: RFQStatus
    deadline: datetime
    created_by: int
    created_at: datetime
    items: List[RFQItemOut] = []
    vendor_count: Optional[int] = 0
    quotation_count: Optional[int] = 0

    model_config = {"from_attributes": True}


class RFQDetail(RFQOut):
    creator: Optional[UserOut] = None
    assigned_vendors: List[VendorOut] = []


# ─── Quotation ────────────────────────────────────────────────────────────────
class QuotationItemCreate(BaseModel):
    rfq_item_id: Optional[int] = None
    description: str = Field(..., min_length=1, max_length=200)
    quantity: float = Field(..., gt=0)
    unit_price: float = Field(..., gt=0)


class QuotationItemOut(BaseModel):
    id: int
    rfq_item_id: Optional[int]
    description: str
    quantity: float
    unit_price: float
    total_price: float

    model_config = {"from_attributes": True}


class QuotationCreate(BaseModel):
    rfq_id: int
    delivery_days: int = Field(..., gt=0)
    notes: Optional[str] = None
    items: List[QuotationItemCreate] = Field(..., min_length=1)


class QuotationUpdate(BaseModel):
    delivery_days: Optional[int] = None
    notes: Optional[str] = None
    items: Optional[List[QuotationItemCreate]] = None


class QuotationOut(BaseModel):
    id: int
    rfq_id: int
    vendor_id: int
    total_amount: float
    delivery_days: int
    notes: Optional[str]
    status: QuotationStatus
    submitted_at: datetime
    items: List[QuotationItemOut] = []
    vendor: Optional[VendorOut] = None

    model_config = {"from_attributes": True}


class QuotationCompare(BaseModel):
    rfq_id: int
    quotations: List[QuotationOut]
    lowest_price_id: Optional[int]
    fastest_delivery_id: Optional[int]


# ─── Approval ─────────────────────────────────────────────────────────────────
class ApprovalCreate(BaseModel):
    quotation_id: int
    remarks: Optional[str] = None


class ApprovalDecision(BaseModel):
    status: ApprovalStatus
    remarks: Optional[str] = None


class ApprovalOut(BaseModel):
    id: int
    quotation_id: int
    approver_id: int
    status: ApprovalStatus
    remarks: Optional[str]
    requested_at: datetime
    decided_at: Optional[datetime]
    quotation: Optional[QuotationOut] = None
    approver: Optional[UserOut] = None

    model_config = {"from_attributes": True}


# ─── Purchase Order ───────────────────────────────────────────────────────────
class POCreate(BaseModel):
    quotation_id: int
    tax_rate: float = Field(default=18.0, ge=0, le=100)


class POOut(BaseModel):
    id: int
    po_number: str
    quotation_id: int
    vendor_id: int
    rfq_id: int
    subtotal: float
    tax_rate: float
    tax_amount: float
    total_amount: float
    status: POStatus
    created_at: datetime
    vendor: Optional[VendorOut] = None
    rfq: Optional[RFQOut] = None

    model_config = {"from_attributes": True}


# ─── Invoice ──────────────────────────────────────────────────────────────────
class InvoiceCreate(BaseModel):
    po_id: int
    due_date: Optional[datetime] = None


class InvoiceOut(BaseModel):
    id: int
    invoice_number: str
    po_id: int
    vendor_id: int
    subtotal: float
    tax_amount: float
    total_amount: float
    status: InvoiceStatus
    due_date: Optional[datetime]
    paid_at: Optional[datetime]
    created_at: datetime
    vendor: Optional[VendorOut] = None
    po: Optional[POOut] = None

    model_config = {"from_attributes": True}


class InvoiceEmailRequest(BaseModel):
    recipient_email: EmailStr
    message: Optional[str] = None


# ─── Dashboard ────────────────────────────────────────────────────────────────
class DashboardStats(BaseModel):
    total_rfqs: int
    active_rfqs: int
    pending_approvals: int
    total_vendors: int
    total_pos: int
    total_invoices: int
    recent_pos: List[POOut] = []
    recent_invoices: List[InvoiceOut] = []
    monthly_spending: List[dict] = []


# ─── Activity Log ─────────────────────────────────────────────────────────────
class ActivityLogOut(BaseModel):
    id: int
    user_id: Optional[int]
    action: str
    entity_type: Optional[str]
    entity_id: Optional[int]
    detail: Optional[str]
    created_at: datetime
    user: Optional[UserOut] = None

    model_config = {"from_attributes": True}


# ─── Generic ──────────────────────────────────────────────────────────────────
class MessageResponse(BaseModel):
    message: str


class PaginatedResponse(BaseModel):
    items: list
    total: int
    page: int
    size: int
    pages: int