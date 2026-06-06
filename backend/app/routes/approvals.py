from app.schemas import POCreate
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session, joinedload
from datetime import datetime, timezone, timedelta
from typing import Optional
from app.models import RFQ, RFQItem, RFQVendor, Vendor, User, RFQStatus, UserRole
from app.config import get_db
from app.models import (
    Approval, Quotation, PurchaseOrder, Invoice,
    User, ApprovalStatus, QuotationStatus, POStatus, InvoiceStatus,
    UserRole, Vendor
)
from app.schemas import (
    ApprovalCreate, ApprovalDecision, ApprovalOut,
    POOut, InvoiceOut, InvoiceCreate, InvoiceEmailRequest
)
from app.utils import (
    generate_po_number, generate_invoice_number,
    generate_invoice_pdf, send_invoice_email, log_activity
)
from app.routes.auth import get_current_user, require_roles
from app.models import RFQ, PurchaseOrder, Invoice, ActivityLog
router = APIRouter(prefix="/approvals", tags=["Approvals & PO"])


def _load_approval(db: Session, approval_id: int) -> Approval:
    a = db.query(Approval).options(
        joinedload(Approval.quotation).joinedload(Quotation.vendor),
        joinedload(Approval.quotation).joinedload(Quotation.items),
        joinedload(Approval.approver),
    ).filter(Approval.id == approval_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Approval not found")
    return a


def _load_po(db: Session, po_id: int) -> PurchaseOrder:
    po = db.query(PurchaseOrder).options(
        joinedload(PurchaseOrder.vendor),
        joinedload(PurchaseOrder.rfq),
        joinedload(PurchaseOrder.quotation).joinedload(Quotation.items),
        joinedload(PurchaseOrder.quotation).joinedload(Quotation.vendor), # Added to prevent lazy-load crash
    ).filter(PurchaseOrder.id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase Order not found")
    return po


def _load_invoice(db: Session, invoice_id: int) -> Invoice:
    inv = db.query(Invoice).options(
        joinedload(Invoice.vendor),
        joinedload(Invoice.po).joinedload(PurchaseOrder.rfq),
        joinedload(Invoice.po).joinedload(PurchaseOrder.quotation).joinedload(Quotation.items),
    ).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return inv


# ─── Approvals ────────────────────────────────────────────────────────────────
@router.get("", response_model=list[ApprovalOut])
def list_approvals(
    status: Optional[str] = Query(None),
    current_user: User = Depends(require_roles("admin", "manager", "procurement_officer")),
    db: Session = Depends(get_db)
):
    q = db.query(Approval).options(
        joinedload(Approval.quotation).joinedload(Quotation.vendor),
        joinedload(Approval.quotation).joinedload(Quotation.items),
        joinedload(Approval.approver),
    )
    if status:
        q = q.filter(Approval.status == status)
    if current_user.role == "manager":
        q = q.filter(Approval.approver_id == current_user.id)
    return q.order_by(Approval.requested_at.desc()).all()


@router.post("", response_model=ApprovalOut, status_code=201)
def request_approval(
    payload: ApprovalCreate,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    quotation = db.query(Quotation).filter(Quotation.id == payload.quotation_id).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")
    if quotation.status not in [QuotationStatus.shortlisted, QuotationStatus.submitted]:
        raise HTTPException(status_code=400, detail="Quotation must be shortlisted before approval")
    if db.query(Approval).filter(Approval.quotation_id == payload.quotation_id).first():
        raise HTTPException(status_code=409, detail="Approval already requested for this quotation")

   # Assign to a manager (first available, or use approver_id if provided)
    
    manager = None
    
    # If the user explicitly provided an approver, validate them
    if getattr(payload, "approver_id", None):
        manager = db.query(User).filter(
            User.id == payload.approver_id,
            User.role.in_([UserRole.manager, UserRole.admin]),
            User.is_active == True
        ).first()
        if not manager:
            raise HTTPException(status_code=400, detail="Provided approver is invalid or inactive")
    else:
        # Fallback to auto-selecting the first available manager or admin
        manager = db.query(User).filter(User.role == UserRole.manager, User.is_active == True).first()
        if not manager:
            manager = db.query(User).filter(User.role == UserRole.admin, User.is_active == True).first()

    if not manager:
        raise HTTPException(status_code=500, detail="No manager available for approval")

    approval = Approval(
        quotation_id=payload.quotation_id,
        approver_id=manager.id,
        remarks=payload.remarks,
    )
    quotation.status = QuotationStatus.under_review
    db.add(approval)
    db.commit()
    db.refresh(approval)

    log_activity(db, current_user.id, "APPROVAL_REQUESTED", "approval", approval.id,
                 f"Approval requested for quotation #{payload.quotation_id}")
    db.commit()
    return _load_approval(db, approval.id)


@router.post("/{approval_id}/decide", response_model=ApprovalOut)
def decide_approval(
    approval_id: int,
    payload: ApprovalDecision,
    current_user: User = Depends(require_roles("admin", "manager")),
    db: Session = Depends(get_db)
):
    approval = db.query(Approval).filter(Approval.id == approval_id).first()
    if not approval:
        raise HTTPException(status_code=404, detail="Approval not found")
    if approval.status != ApprovalStatus.pending:
        raise HTTPException(status_code=400, detail="Approval already decided")
    if current_user.role == "manager" and approval.approver_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not assigned to you")

    approval.status     = payload.status
    approval.remarks    = payload.remarks
    approval.decided_at = datetime.now(timezone.utc)

    quotation = db.query(Quotation).filter(Quotation.id == approval.quotation_id).first()
    if payload.status == ApprovalStatus.approved:
        quotation.status = QuotationStatus.accepted
    else:
        quotation.status = QuotationStatus.rejected

    db.commit()
    log_activity(db, current_user.id, f"APPROVAL_{payload.status.value.upper()}", "approval", approval_id,
                 f"Decision: {payload.status.value} | Remarks: {payload.remarks or '-'}")
    db.commit()
    return _load_approval(db, approval_id)


# ─── Purchase Orders ──────────────────────────────────────────────────────────
@router.get("/purchase-orders", response_model=list[POOut])
def list_pos(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(PurchaseOrder).options(
        joinedload(PurchaseOrder.vendor),
        joinedload(PurchaseOrder.rfq),
    )

    if current_user.role == UserRole.vendor:
        vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
        if vendor:
            q = q.filter(PurchaseOrder.vendor_id == vendor.id)
        else:
            return []
    return q.order_by(PurchaseOrder.created_at.desc()).all()


@router.post("/purchase-orders", response_model=POOut, status_code=201)
def create_po(
    payload: POCreate,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    quotation = db.query(Quotation).options(
        joinedload(Quotation.items),
        joinedload(Quotation.vendor),
    ).filter(Quotation.id == payload.quotation_id).first()

    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")
    if quotation.status != QuotationStatus.accepted:
        raise HTTPException(status_code=400, detail="Quotation must be approved before generating PO")
    if db.query(PurchaseOrder).filter(PurchaseOrder.quotation_id == payload.quotation_id).first():
        raise HTTPException(status_code=409, detail="PO already exists for this quotation")

    subtotal   = float(quotation.total_amount)
    tax_amount = round(subtotal * payload.tax_rate / 100, 2)
    total      = round(subtotal + tax_amount, 2)

    po = PurchaseOrder(
        po_number=generate_po_number(db),
        quotation_id=payload.quotation_id,
        vendor_id=quotation.vendor_id,
        rfq_id=quotation.rfq_id,
        subtotal=subtotal,
        tax_rate=payload.tax_rate,
        tax_amount=tax_amount,
        total_amount=total,
        created_by=current_user.id,
    )
    db.add(po)
    db.commit()
    db.refresh(po)

    log_activity(db, current_user.id, "PO_GENERATED", "purchase_order", po.id,
                 f"PO {po.po_number} generated for quotation #{payload.quotation_id}")
    db.commit()
    return _load_po(db, po.id)


@router.get("/purchase-orders/{po_id}", response_model=POOut)
def get_po(
    po_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    po = _load_po(db, po_id)
   
    if current_user.role == UserRole.vendor:
        vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
        if not vendor or po.vendor_id != vendor.id:
            raise HTTPException(status_code=403, detail="Access denied")
    return po


# ─── Invoices ──────────────────────────────────────────────────────────────────
@router.get("/invoices", response_model=list[InvoiceOut])
def list_invoices(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(Invoice).options(
        joinedload(Invoice.vendor),
        joinedload(Invoice.po),
    )
  
    if current_user.role == UserRole.vendor:
        vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
        if vendor:
            q = q.filter(Invoice.vendor_id == vendor.id)
        else:
            return []
    return q.order_by(Invoice.created_at.desc()).all()


@router.post("/invoices", response_model=InvoiceOut, status_code=201)
def create_invoice(
    payload: InvoiceCreate,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    po = _load_po(db, payload.po_id)

    if db.query(Invoice).filter(Invoice.po_id == payload.po_id).first():
        raise HTTPException(status_code=409, detail="Invoice already exists for this PO")

    invoice = Invoice(
        invoice_number=generate_invoice_number(db),
        po_id=payload.po_id,
        vendor_id=po.vendor_id,
        subtotal=po.subtotal,
        tax_amount=po.tax_amount,
        total_amount=po.total_amount,
        due_date=payload.due_date or datetime.now(timezone.utc) + timedelta(days=30),
        created_by=current_user.id,
    )
    db.add(invoice)
    db.commit()
    db.refresh(invoice)

    log_activity(db, current_user.id, "INVOICE_CREATED", "invoice", invoice.id,
                 f"Invoice {invoice.invoice_number} for PO {po.po_number}")
    db.commit()
    return _load_invoice(db, invoice.id)


@router.get("/invoices/{invoice_id}", response_model=InvoiceOut)
def get_invoice(
    invoice_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    invoice = _load_invoice(db, invoice_id)

    if current_user.role == UserRole.vendor:
        vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
        if not vendor or invoice.vendor_id != vendor.id:
            raise HTTPException(status_code=403, detail="Access denied")
    return invoice


@router.get("/invoices/{invoice_id}/pdf")
def download_invoice_pdf(
    invoice_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    invoice = _load_invoice(db, invoice_id)

    if current_user.role == UserRole.vendor:
        vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
        if not vendor or invoice.vendor_id != vendor.id:
            raise HTTPException(status_code=403, detail="Access denied")
            
    po      = invoice.po
    vendor  = invoice.vendor
    rfq     = po.rfq

    pdf_bytes = generate_invoice_pdf(invoice, po, vendor, rfq)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{invoice.invoice_number}.pdf"'},
    )


@router.post("/invoices/{invoice_id}/send-email")
def email_invoice(
    invoice_id: int,
    payload: InvoiceEmailRequest,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    invoice = _load_invoice(db, invoice_id)
    po      = invoice.po
    vendor  = invoice.vendor
    rfq     = po.rfq

    pdf_bytes = generate_invoice_pdf(invoice, po, vendor, rfq)
    sent = send_invoice_email(
        recipient=payload.recipient_email,
        invoice_number=invoice.invoice_number,
        pdf_bytes=pdf_bytes,
        custom_message=payload.message,
    )

    if sent:
        invoice.status = InvoiceStatus.sent
        db.commit()
        log_activity(db, current_user.id, "INVOICE_EMAILED", "invoice", invoice_id,
                     f"Sent to {payload.recipient_email}")
        db.commit()
        return {"message": f"Invoice sent to {payload.recipient_email}"}
    else:
        # Throw an actual HTTP error so the frontend can catch it
        raise HTTPException(status_code=503, detail="Email delivery failed (SMTP not configured or server error)")


@router.patch("/invoices/{invoice_id}/mark-paid", response_model=InvoiceOut)
def mark_invoice_paid(
    invoice_id: int,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    invoice.status  = InvoiceStatus.paid
    invoice.paid_at = datetime.now(timezone.utc)
    db.commit()
    log_activity(db, current_user.id, "INVOICE_PAID", "invoice", invoice_id)
    db.commit()
    return _load_invoice(db, invoice_id)