from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional

from app.config import get_db
from app.models import Vendor, User, UserRole
from app.schemas import VendorCreate, VendorUpdate, VendorOut
from app.utils import log_activity
from app.routes.auth import get_current_user, require_roles

router = APIRouter(prefix="/vendors", tags=["Vendors"])


@router.get("", response_model=list[VendorOut])
def list_vendors(
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(Vendor)
    if search:
        q = q.filter(or_(
            Vendor.company_name.ilike(f"%{search}%"),
            Vendor.contact_person.ilike(f"%{search}%"),
            Vendor.email.ilike(f"%{search}%"),
        ))
    if category:
        q = q.filter(Vendor.category == category)
    if status:
        q = q.filter(Vendor.status == status)
    return q.order_by(Vendor.created_at.desc()).all()


@router.post("", response_model=VendorOut, status_code=201)
def create_vendor(
    payload: VendorCreate,
    current_user: User = Depends(require_roles(UserRole.admin, UserRole.procurement_officer)),
    db: Session = Depends(get_db)
):
    if db.query(Vendor).filter(Vendor.email == payload.email).first():
        raise HTTPException(status_code=409, detail="Vendor email already exists")
    vendor = Vendor(**payload.model_dump())
    db.add(vendor)
    db.commit()
    db.refresh(vendor)
    log_activity(db, current_user.id, "VENDOR_CREATED", "vendor", vendor.id,
                 f"Created vendor: {vendor.company_name}")
    db.commit()
    return vendor


@router.get("/{vendor_id}", response_model=VendorOut)
def get_vendor(
    vendor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    return vendor


@router.patch("/{vendor_id}", response_model=VendorOut)
def update_vendor(
    vendor_id: int,
    payload: VendorUpdate,
    current_user: User = Depends(require_roles(UserRole.admin, UserRole.procurement_officer)),
    db: Session = Depends(get_db)
):
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(vendor, field, value)
    db.commit()
    db.refresh(vendor)
    log_activity(db, current_user.id, "VENDOR_UPDATED", "vendor", vendor.id,
                 f"Updated vendor: {vendor.company_name}")
    db.commit()
    return vendor


@router.delete("/{vendor_id}", status_code=204)
def delete_vendor(
    vendor_id: int,
    current_user: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db)
):
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    db.delete(vendor)
    log_activity(db, current_user.id, "VENDOR_DELETED", "vendor", vendor_id,
                 f"Deleted vendor: {vendor.company_name}")
    db.commit()


@router.get("/categories/list")
def list_categories(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    rows = db.query(Vendor.category).filter(Vendor.category.isnot(None)).distinct().all()
    return [r[0] for r in rows if r[0]]