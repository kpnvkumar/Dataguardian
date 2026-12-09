
import asyncio
import ipaddress
import socket
import httpx

from bs4 import BeautifulSoup
from urllib.parse import urlparse, urljoin


TRACKER_PATTERNS = {
    "Google Analytics": [
        "google-analytics.com",
        "googletagmanager.com"
    ],
    "Facebook Pixel": [
        "connect.facebook.net"
    ],
    "Hotjar": [
        "hotjar.com"
    ],
    "Microsoft Clarity": [
        "clarity.ms"
    ],
    "Google Ads": [
        "googleadservices.com",
        "doubleclick.net"
    ],
}

MAX_REDIRECTS = 5
MAX_RESPONSE_SIZE = 2 * 1024 * 1024  # 2 MB


async def validate_url(url: str):
    parsed = urlparse(url)

    if parsed.scheme not in ("http", "https"):
        raise ValueError("Only HTTP and HTTPS URLs are allowed")

    if not parsed.hostname:
        raise ValueError("Invalid website URL")

    if parsed.username or parsed.password:
        raise ValueError("URLs containing credentials are not allowed")

    try:
        port = parsed.port
    except ValueError:
        raise ValueError("Invalid URL port")

    expected_port = 443 if parsed.scheme == "https" else 80

    if port is not None and port != expected_port:
        raise ValueError("Only standard HTTP and HTTPS ports are allowed")

    hostname = parsed.hostname.rstrip(".").lower()

    if not hostname:
        raise ValueError("Invalid hostname")

    # Resolve hostname and reject private or non-public IP addresses.
    try:
        loop = asyncio.get_running_loop()

        addresses = await loop.getaddrinfo(
            hostname,
            port or expected_port,
            type=socket.SOCK_STREAM
        )

    except socket.gaierror:
        raise ValueError("Unable to resolve website hostname")

    if not addresses:
        raise ValueError("Website hostname has no valid IP addresses")

    for address in addresses:
        ip_address = ipaddress.ip_address(address[4][0].split("%")[0])

        if not ip_address.is_global:
            raise ValueError(
                "Scanning local, private or reserved network addresses is not allowed"
            )

    return parsed


async def scan_website(url: str):

    current_url = url
    response_url = None
    status_code = None
    cookies = []
    html_content = None

    async with httpx.AsyncClient(
        timeout=15,
        follow_redirects=False,
        trust_env=False,
        headers={
            "User-Agent": "DataGuardian-PrivacyScanner/1.0"
        }
    ) as client:

        for redirect_count in range(MAX_REDIRECTS + 1):

            # Validate every destination BEFORE making the request.
            await validate_url(current_url)

            async with client.stream(
                "GET",
                current_url
            ) as response:

                # Handle redirects manually.
                if response.status_code in (301, 302, 303, 307, 308):

                    location = response.headers.get("location")

                    if not location:
                        raise ValueError(
                            "Website returned an invalid redirect"
                        )

                    if redirect_count >= MAX_REDIRECTS:
                        raise ValueError(
                            "Website exceeded the maximum redirect limit"
                        )

                    current_url = urljoin(
                        str(response.url),
                        location
                    )

                    continue

                if response.status_code >= 400:
                    raise ValueError(
                        f"Website returned HTTP {response.status_code}"
                    )

                content_type = response.headers.get(
                    "content-type", ""
                ).lower()

                if content_type and not (
                    "text/html" in content_type
                    or "application/xhtml+xml" in content_type
                ):
                    raise ValueError(
                        "Website did not return an HTML document"
                    )

                response_body = bytearray()

                async for chunk in response.aiter_bytes():

                    if len(response_body) + len(chunk) > MAX_RESPONSE_SIZE:
                        raise ValueError(
                            "Website response exceeds the 2 MB limit"
                        )

                    response_body.extend(chunk)

                response_url = str(response.url)
                status_code = response.status_code

                cookies = response.headers.get_list("set-cookie")

                html_content = bytes(response_body)

                break

        if html_content is None:
            raise ValueError("Unable to retrieve website content")

    final_parsed = urlparse(response_url)

    soup = BeautifulSoup(
        html_content,
        "html.parser"
    )

    scripts = [
        urljoin(response_url, script.get("src"))
        for script in soup.find_all("script")
        if script.get("src")
    ]

    trackers = []

    for tracker_name, domains in TRACKER_PATTERNS.items():

        if any(
            domain in urlparse(script_url).hostname.lower()
            if urlparse(script_url).hostname
            else False
            for domain in domains
            for script_url in scripts
        ):
            trackers.append(tracker_name)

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
            "description": (
                f"Detected trackers: {', '.join(trackers)}"
            )
        })

    insecure_cookies = [
        cookie
        for cookie in cookies
        if "secure" not in cookie.lower().split(";")
    ]

    if insecure_cookies:
        findings.append({
            "type": "Cookies",
            "severity": "Medium",
            "description": (
                f"{len(insecure_cookies)} cookie(s) "
                "may be missing the Secure attribute."
            )
        })

    return {
        "url": response_url,
        "status_code": status_code,
        "trackers": trackers,
        "total_cookies": len(cookies),
        "findings": findings,
    }