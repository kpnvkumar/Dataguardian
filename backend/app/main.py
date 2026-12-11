
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config.rate_limiter import check_redis_connection, limiter
from app.config.database import (
    db,
    check_database_connection
)

from app.routes.documents import router as documents_router
from app.routes.reports import router as reports_router
from app.routes.auth import router as auth_router
from app.routes.websites import router as websites_router


app = FastAPI(
    title="DataGuardian API",
    description="Personal Data Privacy Management System",
    version="1.0.0"
)

# Rate limiter configuration
app.state.limiter = limiter
app.add_exception_handler(
    RateLimitExceeded,
    _rate_limit_exceeded_handler
)

# CORS configuration

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://dataguardian.pages.dev"
    ],
    allow_origin_regex=r"https://[a-z0-9-]+\.dataguardian\.pages\.dev",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# Register routers
app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(websites_router)
app.include_router(reports_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to DataGuardian API",
        "status": "Running"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/db-health")
def database_health():
    if check_database_connection():
        return {
            "status": "connected",
            "database": db.name
        }

    return {"status": "disconnected"}


@app.get("/redis-health")
def redis_health():
    connection_status = check_redis_connection()
    if connection_status is None:
        return {"status": "disabled"}
    if connection_status:
        return {"status": "connected"}

    return {"status": "disconnected"}
