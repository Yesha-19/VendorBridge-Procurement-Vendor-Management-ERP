from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import Optional
from app.models import RFQ, RFQItem, RFQVendor, Vendor, User, RFQStatus, UserRole
from app.config import get_db
from app.models import (
    Quotation, QuotationItem, RFQ, Vendor, User,
    QuotationStatus, RFQStatus
)
from app.schemas import (
    QuotationCreate, QuotationUpdate, QuotationOut, QuotationCompare
)
from app.utils import log_activity
from app.routes.auth import get_current_user, require_roles

router = APIRouter(prefix="/quotations", tags=["Quotations"])


def _load_quotation(db: Session, quotation_id: int) -> Quotation:
    q = db.query(Quotation).options(
        joinedload(Quotation.items),
        joinedload(Quotation.vendor),
    ).filter(Quotation.id == quotation_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found")
    return q


@router.get("", response_model=list[QuotationOut])
def list_quotations(
    rfq_id: Optional[int] = Query(None),
    vendor_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(Quotation).options(
        joinedload(Quotation.items),
        joinedload(Quotation.vendor),
    )

    # Vendors only see their own quotations
    if current_user.role == UserRole.vendor:
        vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
        if vendor:
            q = q.filter(Quotation.vendor_id == vendor.id)
        else:
            return []

    if rfq_id:
        q = q.filter(Quotation.rfq_id == rfq_id)
    if vendor_id:
        q = q.filter(Quotation.vendor_id == vendor_id)
    if status:
        q = q.filter(Quotation.status == status)

    return q.order_by(Quotation.submitted_at.desc()).all()


@router.post("", response_model=QuotationOut, status_code=201)
def submit_quotation(
    payload: QuotationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Determine vendor
    if current_user.role == UserRole.vendor:
        vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
        if not vendor:
            raise HTTPException(status_code=403, detail="No vendor profile linked to your account")
        vendor_id = vendor.id
    else:
        # Procurement officer submitting on behalf
        raise HTTPException(status_code=403, detail="Only vendors can submit quotations")

# Validate RFQ exists and is open
    rfq = db.query(RFQ).filter(RFQ.id == payload.rfq_id).first()
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    if rfq.status != RFQStatus.published:
        raise HTTPException(status_code=400, detail="RFQ is not accepting quotations")

    # SECURITY FIX: Ensure the vendor was actually invited to this RFQ
    is_invited = db.query(RFQVendor).filter_by(rfq_id=rfq.id, vendor_id=vendor_id).first()
    if not is_invited:
        raise HTTPException(status_code=403, detail="You were not invited to submit a quotation for this RFQ")

    # Prevent duplicate
    existing = db.query(Quotation).filter(
        Quotation.rfq_id == payload.rfq_id,
        Quotation.vendor_id == vendor_id
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="You have already submitted a quotation for this RFQ")

    # Calculate total
    total = sum(item.quantity * item.unit_price for item in payload.items)

    quotation = Quotation(
        rfq_id=payload.rfq_id,
        vendor_id=vendor_id,
        total_amount=total,
        delivery_days=payload.delivery_days,
        notes=payload.notes,
    )
    db.add(quotation)
    db.flush()

    for item_data in payload.items:
        db.add(QuotationItem(
            quotation_id=quotation.id,
            rfq_item_id=item_data.rfq_item_id,
            description=item_data.description,
            quantity=item_data.quantity,
            unit_price=item_data.unit_price,
        ))

    db.commit()
    db.refresh(quotation)

    log_activity(db, current_user.id, "QUOTATION_SUBMITTED", "quotation", quotation.id,
                 f"Quotation for RFQ {rfq.rfq_number} by {vendor.company_name}")
    db.commit()

    return _load_quotation(db, quotation.id)


@router.get("/compare/{rfq_id}", response_model=QuotationCompare)
def compare_quotations(
    rfq_id: int,
    current_user: User = Depends(require_roles("admin", "procurement_officer", "manager")),
    db: Session = Depends(get_db)
):
    rfq = db.query(RFQ).filter(RFQ.id == rfq_id).first()
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")

    quotations = db.query(Quotation).options(
        joinedload(Quotation.items),
        joinedload(Quotation.vendor),
    ).filter(
        Quotation.rfq_id == rfq_id,
        Quotation.status.in_([QuotationStatus.submitted, QuotationStatus.under_review, QuotationStatus.shortlisted])
    ).all()

    lowest_price_id = None
    fastest_delivery_id = None

    if quotations:
        lowest = min(quotations, key=lambda q: q.total_amount)
        fastest = min(quotations, key=lambda q: q.delivery_days)
        lowest_price_id = lowest.id
        fastest_delivery_id = fastest.id

    return QuotationCompare(
        rfq_id=rfq_id,
        quotations=quotations,
        lowest_price_id=lowest_price_id,
        fastest_delivery_id=fastest_delivery_id,
    )


@router.get("/{quotation_id}", response_model=QuotationOut)
def get_quotation(
    quotation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return _load_quotation(db, quotation_id)


@router.patch("/{quotation_id}", response_model=QuotationOut)
def update_quotation(
    quotation_id: int,
    payload: QuotationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    quotation = _load_quotation(db, quotation_id)

    if current_user.role == UserRole.vendor:
        vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
        if not vendor or quotation.vendor_id != vendor.id:
            raise HTTPException(status_code=403, detail="Not your quotation")
        if quotation.status not in [QuotationStatus.submitted]:
            raise HTTPException(status_code=400, detail="Quotation cannot be edited at this stage")

    for field, value in payload.model_dump(exclude_unset=True).items():
        if field == "items" and value is not None:
            # Replace items
            db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation_id).delete()
            total = 0
            for item_data in value:
                item = QuotationItem(
                    quotation_id=quotation_id,
                    rfq_item_id=item_data.rfq_item_id,
                    description=item_data.description,
                    quantity=item_data.quantity,
                    unit_price=item_data.unit_price,
                )
                db.add(item)
                total += item_data.quantity * item_data.unit_price
            quotation.total_amount = total
        else:
            setattr(quotation, field, value)

    db.commit()
    db.refresh(quotation)
    log_activity(db, current_user.id, "QUOTATION_UPDATED", "quotation", quotation_id)
    db.commit()
    return _load_quotation(db, quotation_id)


@router.post("/{quotation_id}/shortlist", response_model=QuotationOut)
def shortlist_quotation(
    quotation_id: int,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")
    quotation.status = QuotationStatus.shortlisted
    db.commit()
    db.refresh(quotation)
    log_activity(db, current_user.id, "QUOTATION_SHORTLISTED", "quotation", quotation_id)
    db.commit()
    return _load_quotation(db, quotation_id)