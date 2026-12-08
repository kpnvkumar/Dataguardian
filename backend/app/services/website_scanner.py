
import httpx
from bs4 import BeautifulSoup
from urllib.parse import urlparse, urljoin

TRACKER_PATTERNS = {
    "Google Analytics": ["google-analytics.com", "googletagmanager.com"],
    "Facebook Pixel": ["connect.facebook.net"],
    "Hotjar": ["hotjar.com"],
    "Microsoft Clarity": ["clarity.ms"],
    "Google Ads": ["googleadservices.com", "doubleclick.net"],
}


def validate_url(url: str):
    parsed = urlparse(url)

    if parsed.scheme not in ("http", "https"):
        raise ValueError("Only HTTP and HTTPS URLs are allowed")

    if not parsed.hostname:
        raise ValueError("Invalid website URL")

    # Basic protection against local/private network access.
    hostname = parsed.hostname.lower()

    blocked_hosts = (
        "localhost",
        "127.",
        "10.",
        "192.168.",
        "169.254.",
        "172.16.",
        "172.17.",
        "172.18.",
        "172.19.",
        "172.20.",
        "172.21.",
        "172.22.",
        "172.23.",
        "172.24.",
        "172.25.",
        "172.26.",
        "172.27.",
        "172.28.",
        "172.29.",
        "172.30.",
        "172.31.",
        "::1",
    )

    if hostname == "localhost" or hostname.startswith(blocked_hosts[1:]) or hostname in blocked_hosts[1:]:
        raise ValueError("Scanning local or private network addresses is not allowed")

    return parsed


async def scan_website(url: str):
    parsed = validate_url(url)

    async with httpx.AsyncClient(
        timeout=15,
        follow_redirects=True,
        max_redirects=5,
        headers={"User-Agent": "DataGuardian-PrivacyScanner/1.0"},
    ) as client:
        response = await client.get(url)

    final_parsed = validate_url(str(response.url))

    if response.status_code >= 400:
        raise ValueError(f"Website returned HTTP {response.status_code}")

    soup = BeautifulSoup(response.text, "html.parser")

    scripts = [
        urljoin(str(response.url), script.get("src"))
        for script in soup.find_all("script")
        if script.get("src")
    ]

    trackers = []

    for tracker_name, domains in TRACKER_PATTERNS.items():
        if any(
            domain in script_url.lower()
            for domain in domains
            for script_url in scripts
        ):
            trackers.append(tracker_name)

    cookies = response.headers.get_list("set-cookie")

    findings = []

    if final_parsed.scheme != "https":
        findings.append({
            "type": "HTTPS",
            "severity": "High",
            "description": "Website does not use HTTPS."
        })

    if trackers:
        findings.append({
            "type": "Trackers",
            "severity": "Medium",
            "description": f"Detected trackers: {', '.join(trackers)}"
        })

    insecure_cookies = [
        cookie for cookie in cookies
        if "secure" not in cookie.lower()
    ]

    if insecure_cookies:
        findings.append({
            "type": "Cookies",
            "severity": "Medium",
            "description": f"{len(insecure_cookies)} cookie(s) may be missing the Secure attribute."
        })

    return {
        "url": str(response.url),
        "status_code": response.status_code,
        "trackers": trackers,
        "total_cookies": len(cookies),
        "findings": findings,
    }
