
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes.documents import router as documents_router
from app.config.database import (
    db,
    check_database_connection
)
from app.routes.reports import router as reports_router
from app.routes.auth import router as auth_router
from app.routes.websites import router as websites_router



app = FastAPI(
    title="DataGuardian API",
    description="Personal Data Privacy Management System",
    version="1.0.0"
)
app.include_router(websites_router)
app.include_router(reports_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(auth_router)
app.include_router(documents_router)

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
