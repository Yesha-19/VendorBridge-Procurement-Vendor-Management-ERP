from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, extract, desc
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import joinedload

from app.config import get_db
from app.models import (
    RFQ, Vendor, Approval, PurchaseOrder, Invoice,
    User, ApprovalStatus, RFQStatus, ActivityLog
)
from app.schemas import DashboardStats, ActivityLogOut
from app.routes.auth import get_current_user

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    from sqlalchemy.orm import joinedload

    total_rfqs        = db.query(func.count(RFQ.id)).scalar()
    active_rfqs       = db.query(func.count(RFQ.id)).filter(RFQ.status == RFQStatus.published).scalar()
    pending_approvals = db.query(func.count(Approval.id)).filter(Approval.status == ApprovalStatus.pending).scalar()
    total_vendors     = db.query(func.count(Vendor.id)).scalar()
    total_pos         = db.query(func.count(PurchaseOrder.id)).scalar()
    total_invoices    = db.query(func.count(Invoice.id)).scalar()

    recent_pos = db.query(PurchaseOrder).options(
        joinedload(PurchaseOrder.vendor),
        joinedload(PurchaseOrder.rfq),
    ).order_by(PurchaseOrder.created_at.desc()).limit(5).all()

    recent_invoices = db.query(Invoice).options(
        joinedload(Invoice.vendor),
        joinedload(Invoice.po),
    ).order_by(Invoice.created_at.desc()).limit(5).all()

    # Monthly spending (last 6 months)
    # Monthly spending (last 6 months)
    six_months_ago = datetime.now(timezone.utc) - timedelta(days=180)

    monthly = db.query(
        extract("month", PurchaseOrder.created_at).label("month"),
        extract("year",  PurchaseOrder.created_at).label("year"),
        func.sum(PurchaseOrder.total_amount).label("total"),
    ).filter(
        PurchaseOrder.created_at >= six_months_ago
    ).group_by("year", "month").order_by(desc("year"), desc("month")).limit(6).all()

    monthly_spending = [
        {"month": int(r.month), "year": int(r.year), "total": float(r.total or 0)}
        for r in monthly
    ]

    return DashboardStats(
        total_rfqs=total_rfqs,
        active_rfqs=active_rfqs,
        pending_approvals=pending_approvals,
        total_vendors=total_vendors,
        total_pos=total_pos,
        total_invoices=total_invoices,
        recent_pos=recent_pos,
        recent_invoices=recent_invoices,
        monthly_spending=monthly_spending,
    )


@router.get("/activity", response_model=list[ActivityLogOut])
def get_activity_log(
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    from sqlalchemy.orm import joinedload
    logs = db.query(ActivityLog).options(
        joinedload(ActivityLog.user)
    ).order_by(ActivityLog.created_at.desc()).limit(min(limit, 100)).all()
    return logs