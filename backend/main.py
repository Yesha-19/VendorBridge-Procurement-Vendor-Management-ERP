from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
import os
from dotenv import load_dotenv

load_dotenv()

from app.config import engine, FRONTEND_URL
from app.models import Base

# Import all routers
from app.routes.auth        import router as auth_router
from app.routes.vendors     import router as vendors_router
from app.routes.rfqs        import router as rfqs_router
from app.routes.quotations  import router as quotations_router
from app.routes.approvals   import router as approvals_router
from app.routes.dashboard   import router as dashboard_router
limiter = Limiter(key_func=get_remote_address)
# ─── Create all tables (idempotent on restart) ────────────────────────────────
Base.metadata.create_all(bind=engine)

# ─── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="VendorBridge ERP API",
    description="Procurement & Vendor Management ERP Backend",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
# ─── CORS ─────────────────────────────────────────────────────────────────────
origins = [
    FRONTEND_URL,
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Routers ──────────────────────────────────────────────────────────────────
app.include_router(auth_router)
app.include_router(vendors_router)
app.include_router(rfqs_router)
app.include_router(quotations_router)
app.include_router(approvals_router)
app.include_router(dashboard_router)


# ─── Health Check ─────────────────────────────────────────────────────────────
@app.get("/", tags=["Health"])
def root():
    return {"status": "ok", "app": "VendorBridge ERP API", "version": "1.0.0"}


@app.get("/health", tags=["Health"])
def health():
    from sqlalchemy import text
    from app.config import SessionLocal
    try:
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db.close()
        db_status = "connected"
    except Exception as e:
        db_status = f"error: {str(e)}"
    return {"api": "ok", "database": db_status}