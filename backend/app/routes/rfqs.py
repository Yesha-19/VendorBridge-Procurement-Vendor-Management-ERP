from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import Optional
from app.models import RFQ, RFQItem, RFQVendor, Vendor, User, RFQStatus, UserRole
from app.config import get_db
from app.models import RFQ, RFQItem, RFQVendor, Vendor, User, RFQStatus
from app.schemas import RFQCreate, RFQUpdate, RFQOut, RFQDetail, VendorOut
from app.utils import generate_rfq_number, log_activity
from app.routes.auth import get_current_user, require_roles

router = APIRouter(prefix="/rfqs", tags=["RFQs"])


def _rfq_out(rfq: RFQ) -> dict:
    data = RFQOut.model_validate(rfq).model_dump()
    data["vendor_count"]    = len(rfq.vendor_assignments)
    data["quotation_count"] = len(rfq.quotations)
    return data


@router.get("", response_model=list[RFQOut])
def list_rfqs(
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(RFQ).options(
        joinedload(RFQ.items),
        joinedload(RFQ.vendor_assignments),
        joinedload(RFQ.quotations),
    )

    # Vendors only see RFQs they are assigned to
    if current_user.role == UserRole.vendor:
        vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
        if vendor:
            q = q.join(RFQVendor).filter(RFQVendor.vendor_id == vendor.id)
        else:
            return []

    if status:
        q = q.filter(RFQ.status == status)
    if search:
        q = q.filter(RFQ.title.ilike(f"%{search}%"))

    rfqs = q.order_by(RFQ.created_at.desc()).all()
    return [_rfq_out(r) for r in rfqs]


@router.post("", response_model=RFQOut, status_code=201)
def create_rfq(
    payload: RFQCreate,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    # Validate vendors exist
    vendors = db.query(Vendor).filter(Vendor.id.in_(payload.vendor_ids)).all()
    if len(vendors) != len(payload.vendor_ids):
        raise HTTPException(status_code=422, detail="One or more vendor IDs are invalid")

    rfq = RFQ(
        rfq_number=generate_rfq_number(db),
        title=payload.title,
        description=payload.description,
        deadline=payload.deadline,
        created_by=current_user.id,
        status=RFQStatus.draft,
    )
    db.add(rfq)
    db.flush()  # get rfq.id

    for item_data in payload.items:
        db.add(RFQItem(rfq_id=rfq.id, **item_data.model_dump()))

    for vendor in vendors:
        db.add(RFQVendor(rfq_id=rfq.id, vendor_id=vendor.id))

    db.commit()
    db.refresh(rfq)

    log_activity(db, current_user.id, "RFQ_CREATED", "rfq", rfq.id,
                 f"RFQ {rfq.rfq_number}: {rfq.title}")
    db.commit()

    return _rfq_out(rfq)


@router.get("/{rfq_id}", response_model=RFQDetail)
def get_rfq(
    rfq_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    rfq = db.query(RFQ).options(
        joinedload(RFQ.items),
        joinedload(RFQ.vendor_assignments).joinedload(RFQVendor.vendor),
        joinedload(RFQ.creator),
    ).filter(RFQ.id == rfq_id).first()

    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")

    detail = RFQDetail.model_validate(rfq).model_dump()
    detail["assigned_vendors"] = [
        VendorOut.model_validate(rv.vendor).model_dump()
        for rv in rfq.vendor_assignments
    ]
    detail["vendor_count"]    = len(rfq.vendor_assignments)
    detail["quotation_count"] = len(rfq.quotations)
    return detail


@router.patch("/{rfq_id}", response_model=RFQOut)
def update_rfq(
    rfq_id: int,
    payload: RFQUpdate,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    rfq = db.query(RFQ).filter(RFQ.id == rfq_id).first()
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    if rfq.status == RFQStatus.closed:
        raise HTTPException(status_code=400, detail="Cannot update a closed RFQ")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(rfq, field, value)

    db.commit()
    db.refresh(rfq)
    log_activity(db, current_user.id, "RFQ_UPDATED", "rfq", rfq.id,
                 f"Updated RFQ {rfq.rfq_number}")
    db.commit()
    return _rfq_out(rfq)


@router.post("/{rfq_id}/close", response_model=RFQOut)
def close_rfq(
    rfq_id: int,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    rfq = db.query(RFQ).filter(RFQ.id == rfq_id).first()
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    rfq.status = RFQStatus.closed
    db.commit()
    db.refresh(rfq)
    log_activity(db, current_user.id, "RFQ_CLOSED", "rfq", rfq.id,
                 f"Closed RFQ {rfq.rfq_number}")
    db.commit()
    return _rfq_out(rfq)

@router.post("/{rfq_id}/publish", response_model=RFQOut)
def publish_rfq(
    rfq_id: int,
    current_user: User = Depends(require_roles("admin", "procurement_officer")),
    db: Session = Depends(get_db)
):
    rfq = db.query(RFQ).filter(RFQ.id == rfq_id).first()
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    if rfq.status != RFQStatus.draft:
        raise HTTPException(status_code=400, detail="Only draft RFQs can be published")
        
    rfq.status = RFQStatus.published
    db.commit()
    db.refresh(rfq)
    log_activity(db, current_user.id, "RFQ_PUBLISHED", "rfq", rfq.id, f"Published RFQ {rfq.rfq_number}")
    db.commit()
    return _rfq_out(rfq)