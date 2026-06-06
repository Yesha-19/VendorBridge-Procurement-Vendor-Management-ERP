from datetime import datetime, timedelta, timezone
from typing import Optional
import smtplib
import os
import io
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.application import MIMEApplication

from jose import jwt, JWTError
from passlib.context import CryptContext
from fastapi import HTTPException, status
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_CENTER, TA_LEFT
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.config import SECRET_KEY, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD

# ─── Password ─────────────────────────────────────────────────────────────────
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


# ─── JWT ──────────────────────────────────────────────────────────────────────
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ─── Serial Number Generators ─────────────────────────────────────────────────
def generate_rfq_number(db: Session) -> str:
    count = db.execute(text("SELECT nextval('rfq_seq')")).scalar()
    return f"RFQ-{datetime.now().year}-{count:04d}"

def generate_po_number(db: Session) -> str:
    count = db.execute(text("SELECT nextval('po_seq')")).scalar()
    return f"PO-{datetime.now().year}-{count:04d}"

def generate_invoice_number(db: Session) -> str:
    count = db.execute(text("SELECT nextval('inv_seq')")).scalar()
    return f"INV-{datetime.now().year}-{count:04d}"

# ─── Activity Logger ──────────────────────────────────────────────────────────
def log_activity(db: Session, user_id: Optional[int], action: str,
                 entity_type: Optional[str] = None, entity_id: Optional[int] = None,
                 detail: Optional[str] = None):
    from app.models import ActivityLog
    log = ActivityLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        detail=detail,
    )
    db.add(log)
    # commit happens in the route handler


# ─── PDF Invoice Generator ────────────────────────────────────────────────────
def generate_invoice_pdf(invoice, po, vendor, rfq) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4,
                            rightMargin=20*mm, leftMargin=20*mm,
                            topMargin=20*mm, bottomMargin=20*mm)

    styles = getSampleStyleSheet()
    story = []

    # ── Header ─────────────────────────────────────────────────────────────────
    title_style = ParagraphStyle("title", fontSize=22, textColor=colors.HexColor("#1e3a5f"),
                                 spaceAfter=4, fontName="Helvetica-Bold")
    sub_style   = ParagraphStyle("sub",   fontSize=10, textColor=colors.HexColor("#64748b"))
    right_style = ParagraphStyle("right", fontSize=10, alignment=TA_RIGHT,
                                 textColor=colors.HexColor("#374151"))

    header_data = [
        [Paragraph("<b>VendorBridge ERP</b>", title_style),
         Paragraph(f"<b>INVOICE</b><br/>{invoice.invoice_number}", right_style)],
        [Paragraph("Procurement & Vendor Management Platform", sub_style),
         Paragraph(f"Date: {invoice.created_at.strftime('%d %b %Y')}<br/>"
                   f"Due: {invoice.due_date.strftime('%d %b %Y') if invoice.due_date else 'N/A'}",
                   right_style)],
    ]
    header_table = Table(header_data, colWidths=[95*mm, 75*mm])
    header_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 1), (-1, 1), 1, colors.HexColor("#e2e8f0")),
        ("BOTTOMPADDING", (0, 1), (-1, 1), 8),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 10*mm))

    # ── Parties ────────────────────────────────────────────────────────────────
    label_style  = ParagraphStyle("label", fontSize=8, textColor=colors.HexColor("#94a3b8"),
                                  fontName="Helvetica-Bold", spaceAfter=2)
    value_style  = ParagraphStyle("value", fontSize=10, textColor=colors.HexColor("#1e293b"))

    party_data = [
        [Paragraph("BILL TO", label_style), Paragraph("PURCHASE ORDER", label_style)],
        [Paragraph(f"<b>{vendor.company_name}</b>", value_style),
         Paragraph(f"PO Number: <b>{po.po_number}</b>", value_style)],
        [Paragraph(vendor.contact_person, value_style),
         Paragraph(f"RFQ: {rfq.rfq_number}", value_style)],
        [Paragraph(vendor.email, value_style),
         Paragraph(f"Tax Rate: {po.tax_rate}%", value_style)],
        [Paragraph(vendor.gst_number or "GST: N/A", value_style), Paragraph("", value_style)],
    ]
    party_table = Table(party_data, colWidths=[95*mm, 75*mm])
    party_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f8fafc")),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
    ]))
    story.append(party_table)
    story.append(Spacer(1, 8*mm))

    # ── Line Items ─────────────────────────────────────────────────────────────
    story.append(Paragraph("Line Items", ParagraphStyle("h2", fontSize=12,
                            fontName="Helvetica-Bold", textColor=colors.HexColor("#1e3a5f"),
                            spaceAfter=4)))

    col_header_style = ParagraphStyle("ch", fontSize=9, fontName="Helvetica-Bold",
                                       textColor=colors.white)
    cell_style       = ParagraphStyle("cell", fontSize=9, textColor=colors.HexColor("#374151"))
    num_style        = ParagraphStyle("num", fontSize=9, alignment=TA_RIGHT,
                                      textColor=colors.HexColor("#374151"))

    item_data = [[
        Paragraph("Description", col_header_style),
        Paragraph("Qty", col_header_style),
        Paragraph("Unit Price (₹)", col_header_style),
        Paragraph("Total (₹)", col_header_style),
    ]]

    quotation = po.quotation
    for item in quotation.items:
        item_data.append([
            Paragraph(item.description, cell_style),
            Paragraph(str(float(item.quantity)), num_style),
            Paragraph(f"{float(item.unit_price):,.2f}", num_style),
            Paragraph(f"{item.total_price:,.2f}", num_style),
        ])

    items_table = Table(item_data, colWidths=[80*mm, 20*mm, 40*mm, 30*mm])
    items_table.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, 0),  colors.HexColor("#1e3a5f")),
        ("ROWBACKGROUNDS",(0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
        ("GRID",          (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ("VALIGN",        (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING",    (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(items_table)
    story.append(Spacer(1, 6*mm))

    # ── Totals ─────────────────────────────────────────────────────────────────
    totals_data = [
        ["", "Subtotal:", f"₹{float(invoice.subtotal):,.2f}"],
        ["", f"GST ({po.tax_rate}%):", f"₹{float(invoice.tax_amount):,.2f}"],
        ["", "TOTAL AMOUNT:", f"₹{float(invoice.total_amount):,.2f}"],
    ]
    totals_table = Table(totals_data, colWidths=[100*mm, 40*mm, 30*mm])
    totals_table.setStyle(TableStyle([
        ("ALIGN",          (1, 0), (-1, -1), "RIGHT"),
        ("FONTNAME",       (1, 2), (-1, 2),  "Helvetica-Bold"),
        ("FONTSIZE",       (1, 2), (-1, 2),  11),
        ("TEXTCOLOR",      (1, 2), (-1, 2),  colors.HexColor("#1e3a5f")),
        ("LINEABOVE",      (1, 2), (-1, 2),  1.5, colors.HexColor("#1e3a5f")),
        ("TOPPADDING",     (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING",  (0, 0), (-1, -1), 4),
    ]))
    story.append(totals_table)
    story.append(Spacer(1, 10*mm))

    # ── Footer ─────────────────────────────────────────────────────────────────
    footer_style = ParagraphStyle("footer", fontSize=8, alignment=TA_CENTER,
                                  textColor=colors.HexColor("#94a3b8"))
    story.append(Paragraph("─" * 80, footer_style))
    story.append(Paragraph(
        "This is a computer-generated invoice. For queries, contact procurement@vendorbridge.com",
        footer_style
    ))

    doc.build(story)
    buffer.seek(0)
    return buffer.read()


# ─── Email Sender ─────────────────────────────────────────────────────────────
def send_invoice_email(recipient: str, invoice_number: str, pdf_bytes: bytes,
                       custom_message: Optional[str] = None) -> bool:
    if not SMTP_USER or not SMTP_PASSWORD:
        # Log and return False in demo mode — don't crash
        print(f"[EMAIL SKIPPED] SMTP not configured. Would send {invoice_number} to {recipient}")
        return False

    try:
        msg = MIMEMultipart()
        msg["From"]    = SMTP_USER
        msg["To"]      = recipient
        msg["Subject"] = f"Invoice {invoice_number} from VendorBridge ERP"

        body = custom_message or (
            f"Please find attached invoice {invoice_number}.\n\n"
            f"Thank you for your business.\n\nVendorBridge Procurement Team"
        )
        msg.attach(MIMEText(body, "plain"))

        attachment = MIMEApplication(pdf_bytes, _subtype="pdf")
        attachment.add_header("Content-Disposition", "attachment",
                              filename=f"{invoice_number}.pdf")
        msg.attach(attachment)

        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.ehlo()
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.sendmail(SMTP_USER, recipient, msg.as_string())
        return True

    except Exception as e:
        logging.error("Email send failed: %s", type(e).__name__)
        return False
