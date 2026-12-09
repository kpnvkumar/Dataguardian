
from fastapi import (
    APIRouter,
    UploadFile,
    File,
    HTTPException,
    Depends,
    Request
)
from collections import Counter
from app.config.rate_limiter import limiter
from app.services.ai_service import generate_ai_response
from datetime import datetime, timezone
from pathlib import Path
from bson import ObjectId

from app.config.database import db
from app.config.security import get_current_user

from app.services.document_scanner import (
    extract_text,
    detect_sensitive_data,
    calculate_risk_score,
    MAX_FILE_SIZE
)

router = APIRouter(
    prefix="/api/scans",
    tags=["Document Scanner"]
)

document_scans = db["document_scans"]


@router.post("/document")
@limiter.limit("5/minute")
async def scan_document(
    request: Request,
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Filename is required"
        )

    filename = Path(file.filename).name

    if Path(filename).suffix.lower() not in {
        ".pdf", ".docx", ".txt"
    }:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, DOCX and TXT files are supported"
        )

    content = await file.read(MAX_FILE_SIZE + 1)

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Maximum file size is 5 MB"
        )

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    try:
        text = extract_text(filename, content)

        if not text.strip():
            raise ValueError(
                "No readable text found in document. "
                "Scanned PDFs may require OCR."
            )

        findings = detect_sensitive_data(text)

        risk_score = calculate_risk_score(findings)

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception:
        raise HTTPException(
            status_code=422,
            detail="Unable to process this document"
        )

    if risk_score >= 60:
        risk_level = "High"
    elif risk_score >= 25:
        risk_level = "Medium"
    else:
        risk_level = "Low"
        # AI-powered privacy analysis
    category_counts = dict(
        Counter(item["type"] for item in findings)
    )

    ai_analysis = None
    ai_status = "unavailable"

    try:
        system_prompt = """
You are DataGuardian, an evidence-based document privacy analysis assistant.

Analyze only the document scan summary provided by the application.

Use exactly these four sections:

1. DETECTED DATA
- Explain the detected data categories and their counts.
- Do not reveal, reconstruct, or invent actual personal information.

2. PRIVACY RISKS
- Explain realistic privacy risks associated with the detected categories.
- Distinguish potential risks from confirmed incidents.
- Never claim that information was leaked, stolen, exposed,
  or misused without evidence.

3. RECOMMENDATIONS
- Provide exactly 4 practical recommendations.
- Make recommendations relevant to the detected categories.
- Avoid generic or irrelevant recommendations.

4. CONCLUSION
- Summarize the supplied risk score and risk level accurately.
- Explain that the score is an application-generated estimate,
  not a verified security assessment.

STRICT RULES:
- Maximum 200 words.
- Use simple, professional language.
- Do not use tables.
- Do not invent findings or personal information.
- Do not claim to have inspected the original document.
- Do not assume detected information has been shared externally.
- Never modify or recalculate the supplied risk score.
- If no sensitive data is detected, clearly state that
  no matching patterns were found by this scanner.
- Do not claim that the document is completely safe.
"""



        user_prompt = f"""
        Document privacy scan summary:

        Detected categories and counts: {category_counts}

        Total findings: {len(findings)}

        Existing risk score: {risk_score}/100

        Existing risk level: {risk_level}

        Provide a privacy analysis and recommendations.
        """

        ai_analysis = generate_ai_response(
            system_prompt,
            user_prompt
        )

        ai_status = "completed"

    except Exception:
        # AI failure must not interrupt document scanning.
        ai_status = "unavailable"

    scan_record = {
        "user_id": str(current_user["_id"]),
        "filename": filename,
        "status": "completed",
        "risk_score": risk_score,
        "risk_level": risk_level,
        "total_findings": len(findings),
        "findings": findings,
        "created_at": datetime.now(timezone.utc),
        "ai_analysis": ai_analysis,
"ai_status": ai_status,
    }

    result = document_scans.insert_one(scan_record)

    return {
        "message": "Document scanned successfully",
        "scan_id": str(result.inserted_id),
        "filename": filename,
        "risk_score": risk_score,
        "risk_level": risk_level,
        "total_findings": len(findings),
        "ai_analysis": ai_analysis,
        "ai_status": ai_status,
        "findings": findings
    }
