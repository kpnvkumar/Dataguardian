
from fastapi import APIRouter, Depends, Query
from app.config.database import db
from app.config.security import get_current_user
from fastapi import HTTPException, status
from bson import ObjectId
router = APIRouter(
    prefix="/api/reports",
    tags=["Privacy Reports"]
)



def format_scan(record, scan_type):
    return {
        "scan_id": str(record["_id"]),
        "scan_type": scan_type,
        "filename": record.get("filename"),
        "url": record.get("url"),
        "risk_score": record.get("risk_score", 0),
        "risk_level": record.get("risk_level", "Unknown"),
        "total_findings": record.get(
            "total_findings",
            len(record.get("findings", []))
        ),
        "findings": record.get("findings", []),
        "trackers": record.get("trackers", []),
        "total_cookies": record.get("total_cookies", 0),

        # AI analysis fields (available for document scans)
        "ai_analysis": record.get("ai_analysis"),
        "ai_status": record.get("ai_status", "unavailable"),

        "created_at": record.get("created_at"),
    }

@router.get("/history")
async def get_scan_history(
    limit: int = Query(default=50, ge=1, le=100),
    current_user=Depends(get_current_user)
):
    user_id = str(current_user["_id"])

    document_scans = list(
        db["document_scans"].find(
            {"user_id": user_id}
        ).sort("created_at", -1).limit(limit)
    )

    website_scans = list(
        db["website_scans"].find(
            {"user_id": user_id}
        ).sort("created_at", -1).limit(limit)
    )

    history = [
        format_scan(scan, "document")
        for scan in document_scans
    ]

    history.extend(
        format_scan(scan, "website")
        for scan in website_scans
    )

    history.sort(
        key=lambda item: item["created_at"],
        reverse=True
    )

    history = history[:limit]

    return {
        "total_scans": len(history),
        "document_scans": sum(
            1 for item in history
            if item["scan_type"] == "document"
        ),
        "website_scans": sum(
            1 for item in history
            if item["scan_type"] == "website"
        ),
        "history": history
    }
@router.delete("/history/{scan_id}")
async def delete_scan(
    scan_id: str,
    current_user=Depends(get_current_user)
):
    if not ObjectId.is_valid(scan_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid scan ID"
        )

    user_id = str(current_user["_id"])
    object_id = ObjectId(scan_id)

    for collection_name in ["document_scans", "website_scans"]:
        result = db[collection_name].delete_one({
            "_id": object_id,
            "user_id": user_id
        })

        if result.deleted_count == 1:
            return {
                "message": "Scan deleted successfully",
                "scan_id": scan_id
            }

    raise HTTPException(
        status_code=404,
        detail="Scan not found"
    )
@router.delete("/history")
async def delete_all_scans(
    current_user=Depends(get_current_user)
):
    user_id = str(current_user["_id"])

    document_result = db["document_scans"].delete_many({
        "user_id": user_id
    })

    website_result = db["website_scans"].delete_many({
        "user_id": user_id
    })

    total_deleted = (
        document_result.deleted_count +
        website_result.deleted_count
    )

    return {
        "message": "Scan history cleared successfully",
        "deleted_count": total_deleted
    }