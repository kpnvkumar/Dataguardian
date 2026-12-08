
import re
from io import BytesIO
from pathlib import Path

from pypdf import PdfReader
from docx import Document


MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_EXTENSIONS = {
    ".pdf", ".docx", ".txt"
}


def extract_text(filename: str, content: bytes) -> str:
    extension = Path(filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError("Unsupported file format")

    if extension == ".pdf":
        if not content.startswith(b"%PDF-"):
            raise ValueError("Invalid PDF file")

        reader = PdfReader(BytesIO(content))

        if reader.is_encrypted:
            raise ValueError("Encrypted PDFs are not supported")

        return "\n".join(
            page.extract_text() or ""
            for page in reader.pages
        )

    elif extension == ".docx":
        if not content.startswith(b"PK"):
            raise ValueError("Invalid DOCX file")

        document = Document(BytesIO(content))

        paragraphs = [
            paragraph.text
            for paragraph in document.paragraphs
        ]

        for table in document.tables:
            for row in table.rows:
                paragraphs.append(
                    " ".join(cell.text for cell in row.cells)
                )

        return "\n".join(paragraphs)

    elif extension == ".txt":
        return content.decode("utf-8")

    raise ValueError("Unsupported file format")


def mask_value(value: str, data_type: str) -> str:
    if data_type == "email":
        name, domain = value.split("@", 1)
        return name[:1] + "***@" + domain

    if data_type == "phone":
        digits = re.sub(r"\D", "", value)
        return "XXXXXX" + digits[-4:]

    if data_type == "PAN-like":
        return value[:3] + "****" + value[-1:]

    if data_type == "Aadhaar-like":
        digits = re.sub(r"\D", "", value)
        return "XXXX XXXX " + digits[-4:]

    if data_type == "IP address":
        return "[IP MASKED]"

    return "[MASKED]"


def detect_sensitive_data(text: str) -> list:
    patterns = {
        "email": r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b",

        "phone": r"(?<!\w)(?:\+91[-\s]?)?[6-9]\d{9}(?!\w)",

        "PAN-like": r"\b[A-Z]{5}[0-9]{4}[A-Z]\b",

        "Aadhaar-like": r"(?<!\d)(?:\d{4}[- ]?){2}\d{4}(?!\d)",

        "IP address": r"\b(?:\d{1,3}\.){3}\d{1,3}\b"
    }

    findings = []

    for data_type, pattern in patterns.items():

        matches = re.finditer(pattern, text)

        for match in matches:
            value = match.group()

            findings.append({
                "type": data_type,
                "masked_value": mask_value(value, data_type)
            })

    return findings


def calculate_risk_score(findings: list) -> int:
    weights = {
        "email": 10,
        "phone": 15,
        "PAN-like": 25,
        "Aadhaar-like": 25,
        "IP address": 5
    }

    score = sum(
        weights.get(item["type"], 5)
        for item in findings
    )

    return min(score, 100)
