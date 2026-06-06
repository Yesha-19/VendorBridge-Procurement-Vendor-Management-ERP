from sqlalchemy import (
    Column, Integer, String, Text, Numeric, Boolean,
    ForeignKey, DateTime, Enum as SAEnum, UniqueConstraint, Computed
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
from app.config import Base


# ─── Enums ────────────────────────────────────────────────────────────────────
class UserRole(str, enum.Enum):
    admin = "admin"
    procurement_officer = "procurement_officer"
    manager = "manager"
    vendor = "vendor"


class VendorStatus(str, enum.Enum):
    active = "active"
    inactive = "inactive"
    pending = "pending"


class RFQStatus(str, enum.Enum):
    draft = "draft"
    published = "published"
    closed = "closed"
    cancelled = "cancelled"


class QuotationStatus(str, enum.Enum):
    submitted = "submitted"
    under_review = "under_review"
    shortlisted = "shortlisted"
    rejected = "rejected"
    accepted = "accepted"


class ApprovalStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class POStatus(str, enum.Enum):
    generated = "generated"
    sent = "sent"
    acknowledged = "acknowledged"
    completed = "completed"
    cancelled = "cancelled"


class InvoiceStatus(str, enum.Enum):
    draft = "draft"
    sent = "sent"
    paid = "paid"
    overdue = "overdue"
    cancelled = "cancelled"


# ─── User ─────────────────────────────────────────────────────────────────────
class User(Base):
    __tablename__ = "users"

    id         = Column(Integer, primary_key=True, index=True)
    full_name  = Column(String(150), nullable=False)
    email      = Column(String(255), unique=True, nullable=False, index=True)
    password   = Column(String(255), nullable=False)
    role       = Column(SAEnum(UserRole), nullable=False, default=UserRole.procurement_officer)
    is_active  = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    rfqs_created    = relationship("RFQ", back_populates="creator", foreign_keys="RFQ.created_by")
    approvals_made  = relationship("Approval", back_populates="approver")
    pos_created     = relationship("PurchaseOrder", back_populates="creator")
    invoices_created = relationship("Invoice", back_populates="creator")
    activity_logs   = relationship("ActivityLog", back_populates="user")


# ─── Vendor ───────────────────────────────────────────────────────────────────
class Vendor(Base):
    __tablename__ = "vendors"

    id             = Column(Integer, primary_key=True, index=True)
    company_name   = Column(String(200), nullable=False)
    contact_person = Column(String(150), nullable=False)
    email          = Column(String(255), unique=True, nullable=False, index=True)
    phone          = Column(String(20))
    address        = Column(Text)
    category       = Column(String(100))
    gst_number     = Column(String(50))
    status         = Column(SAEnum(VendorStatus), default=VendorStatus.pending, nullable=False)
    rating         = Column(Numeric(3, 2), default=0.00)
    user_id        = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at     = Column(DateTime(timezone=True), server_default=func.now())
    updated_at     = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    quotations     = relationship("Quotation", back_populates="vendor")
    rfq_assignments = relationship("RFQVendor", back_populates="vendor")
    purchase_orders = relationship("PurchaseOrder", back_populates="vendor")
    invoices        = relationship("Invoice", back_populates="vendor")


# ─── RFQ ──────────────────────────────────────────────────────────────────────
class RFQ(Base):
    __tablename__ = "rfqs"

    id          = Column(Integer, primary_key=True, index=True)
    rfq_number  = Column(String(50), unique=True, nullable=False)
    title       = Column(String(300), nullable=False)
    description = Column(Text)
    status      = Column(SAEnum(RFQStatus), default=RFQStatus.draft, nullable=False)
    deadline    = Column(DateTime(timezone=True), nullable=False)
    created_by  = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at  = Column(DateTime(timezone=True), server_default=func.now())
    updated_at  = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    creator         = relationship("User", back_populates="rfqs_created", foreign_keys=[created_by])
    items           = relationship("RFQItem", back_populates="rfq", cascade="all, delete-orphan")
    vendor_assignments = relationship("RFQVendor", back_populates="rfq", cascade="all, delete-orphan")
    quotations      = relationship("Quotation", back_populates="rfq")
    purchase_orders = relationship("PurchaseOrder", back_populates="rfq")


class RFQItem(Base):
    __tablename__ = "rfq_items"

    id          = Column(Integer, primary_key=True, index=True)
    rfq_id      = Column(Integer, ForeignKey("rfqs.id", ondelete="CASCADE"), nullable=False)
    name        = Column(String(200), nullable=False)
    description = Column(Text)
    quantity    = Column(Numeric(12, 2), nullable=False)
    unit        = Column(String(50), default="units")

    rfq             = relationship("RFQ", back_populates="items")
    quotation_items = relationship("QuotationItem", back_populates="rfq_item")


class RFQVendor(Base):
    __tablename__ = "rfq_vendors"

    rfq_id     = Column(Integer, ForeignKey("rfqs.id", ondelete="CASCADE"), primary_key=True)
    vendor_id  = Column(Integer, ForeignKey("vendors.id", ondelete="CASCADE"), primary_key=True)
    invited_at = Column(DateTime(timezone=True), server_default=func.now())

    rfq    = relationship("RFQ", back_populates="vendor_assignments")
    vendor = relationship("Vendor", back_populates="rfq_assignments")


# ─── Quotation ────────────────────────────────────────────────────────────────
class Quotation(Base):
    __tablename__ = "quotations"
    __table_args__ = (UniqueConstraint("rfq_id", "vendor_id"),)

    id            = Column(Integer, primary_key=True, index=True)
    rfq_id        = Column(Integer, ForeignKey("rfqs.id", ondelete="CASCADE"), nullable=False)
    vendor_id     = Column(Integer, ForeignKey("vendors.id", ondelete="CASCADE"), nullable=False)
    total_amount  = Column(Numeric(14, 2), nullable=False)
    delivery_days = Column(Integer, nullable=False)
    notes         = Column(Text)
    status        = Column(SAEnum(QuotationStatus), default=QuotationStatus.submitted, nullable=False)
    submitted_at  = Column(DateTime(timezone=True), server_default=func.now())
    updated_at    = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    rfq      = relationship("RFQ", back_populates="quotations")
    vendor   = relationship("Vendor", back_populates="quotations")
    items    = relationship("QuotationItem", back_populates="quotation", cascade="all, delete-orphan")
    approval = relationship("Approval", back_populates="quotation", uselist=False)
    purchase_order = relationship("PurchaseOrder", back_populates="quotation", uselist=False)


class QuotationItem(Base):
    __tablename__ = "quotation_items"

    id            = Column(Integer, primary_key=True, index=True)
    quotation_id  = Column(Integer, ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False)
    rfq_item_id   = Column(Integer, ForeignKey("rfq_items.id", ondelete="SET NULL"), nullable=True)
    description   = Column(String(200), nullable=False)
    quantity      = Column(Numeric(12, 2), nullable=False)
    unit_price    = Column(Numeric(12, 2), nullable=False)
    total_price   = Column(Numeric(14, 2), Computed("quantity * unit_price"))

    quotation = relationship("Quotation", back_populates="items")
    rfq_item  = relationship("RFQItem", back_populates="quotation_items")




# ─── Approval ─────────────────────────────────────────────────────────────────
class Approval(Base):
    __tablename__ = "approvals"

    id            = Column(Integer, primary_key=True, index=True)
    quotation_id  = Column(Integer, ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False, unique=True)
    approver_id   = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    status        = Column(SAEnum(ApprovalStatus), default=ApprovalStatus.pending, nullable=False)
    remarks       = Column(Text)
    requested_at  = Column(DateTime(timezone=True), server_default=func.now())
    decided_at    = Column(DateTime(timezone=True), nullable=True)

    quotation = relationship("Quotation", back_populates="approval")
    approver  = relationship("User", back_populates="approvals_made")


# ─── Purchase Order ───────────────────────────────────────────────────────────
class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id           = Column(Integer, primary_key=True, index=True)
    po_number    = Column(String(50), unique=True, nullable=False)
    quotation_id = Column(Integer, ForeignKey("quotations.id", ondelete="RESTRICT"), nullable=False, unique=True)
    vendor_id    = Column(Integer, ForeignKey("vendors.id", ondelete="RESTRICT"), nullable=False)
    rfq_id       = Column(Integer, ForeignKey("rfqs.id", ondelete="RESTRICT"), nullable=False)
    subtotal     = Column(Numeric(14, 2), nullable=False)
    tax_rate     = Column(Numeric(5, 2), default=18.00, nullable=False)
    tax_amount   = Column(Numeric(14, 2), nullable=False)
    total_amount = Column(Numeric(14, 2), nullable=False)
    status       = Column(SAEnum(POStatus), default=POStatus.generated, nullable=False)
    created_by   = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at   = Column(DateTime(timezone=True), server_default=func.now())
    updated_at   = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    quotation = relationship("Quotation", back_populates="purchase_order")
    vendor    = relationship("Vendor", back_populates="purchase_orders")
    rfq       = relationship("RFQ", back_populates="purchase_orders")
    creator   = relationship("User", back_populates="pos_created")
    invoice   = relationship("Invoice", back_populates="po", uselist=False)


# ─── Invoice ──────────────────────────────────────────────────────────────────
class Invoice(Base):
    __tablename__ = "invoices"

    id             = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String(50), unique=True, nullable=False)
    po_id          = Column(Integer, ForeignKey("purchase_orders.id", ondelete="RESTRICT"), nullable=False, unique=True)
    vendor_id      = Column(Integer, ForeignKey("vendors.id", ondelete="RESTRICT"), nullable=False)
    subtotal       = Column(Numeric(14, 2), nullable=False)
    tax_amount     = Column(Numeric(14, 2), nullable=False)
    total_amount   = Column(Numeric(14, 2), nullable=False)
    status         = Column(SAEnum(InvoiceStatus), default=InvoiceStatus.draft, nullable=False)
    due_date       = Column(DateTime(timezone=True), nullable=True)
    paid_at        = Column(DateTime(timezone=True), nullable=True)
    created_by     = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at     = Column(DateTime(timezone=True), server_default=func.now())
    updated_at     = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    po      = relationship("PurchaseOrder", back_populates="invoice")
    vendor  = relationship("Vendor", back_populates="invoices")
    creator = relationship("User", back_populates="invoices_created")


# ─── Activity Log ─────────────────────────────────────────────────────────────
class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id          = Column(Integer, primary_key=True, index=True)
    user_id     = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action      = Column(String(100), nullable=False)
    entity_type = Column(String(50), nullable=True)
    entity_id   = Column(Integer, nullable=True)
    detail      = Column(Text, nullable=True)
    created_at  = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="activity_logs")