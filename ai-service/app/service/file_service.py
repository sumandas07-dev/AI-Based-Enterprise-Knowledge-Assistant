import ipaddress
import os
import socket
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urljoin, urlparse

import httpx

DEFAULT_ALLOWED_HOSTS = {"res.cloudinary.com", "api.cloudinary.com"}
MAX_PDF_SIZE_BYTES = int(os.getenv("MAX_PDF_SIZE_BYTES", str(25 * 1024 * 1024)))
MAX_REDIRECTS = 3


def _get_allowed_hosts() -> set[str]:
    configured = os.getenv("ALLOWED_PDF_HOSTS", "")
    if configured.strip():
        return {h.strip().lower() for h in configured.split(",") if h.strip()}
    return DEFAULT_ALLOWED_HOSTS


def _validate_public_ip(hostname: str) -> None:
    """Resolve hostname and ensure it does not point to private/loopback/link-local IPs."""
    try:
        addr_info = socket.getaddrinfo(hostname, None)
    except socket.gaierror as exc:
        raise ValueError(f"Unable to resolve host '{hostname}'") from exc

    if not addr_info:
        raise ValueError(f"No DNS records found for host '{hostname}'")

    for entry in addr_info:
        ip_str = entry[4][0]
        ip_obj = ipaddress.ip_address(ip_str)
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        ):
            raise ValueError("Blocked request to non-public IP address")


def validate_pdf_url(file_url: str) -> str:
    """
    Validate that the PDF download URL uses HTTPS, belongs to an allowlisted host,
    and resolves only to public IP addresses (SSRF protection).
    """
    if not file_url or not isinstance(file_url, str):
        raise ValueError("Invalid file URL")

    parsed = urlparse(file_url.strip())
    allow_http = os.getenv("ALLOW_INSECURE_PDF_URL", "false").lower() == "true"

    if parsed.scheme not in ({"https", "http"} if allow_http else {"https"}):
        raise ValueError("Only HTTPS URLs are allowed for PDF download")

    if not parsed.hostname:
        raise ValueError("URL missing hostname")

    hostname = parsed.hostname.lower()
    allowed_hosts = _get_allowed_hosts()
    if hostname not in allowed_hosts and not any(
        hostname.endswith(f".{allowed}") for allowed in allowed_hosts
    ):
        raise ValueError(f"Host '{hostname}' is not in the allowed PDF hosts list")

    _validate_public_ip(hostname)
    return file_url.strip()


async def download_pdf(file_url: str) -> Path:
    """
    Download a PDF from an allowlisted URL with SSRF validation,
    streaming size limits, and PDF magic-byte verification.
    """
    current_url = validate_pdf_url(file_url)

    temp_file = NamedTemporaryFile(
        mode="wb",
        suffix=".pdf",
        delete=False,
    )
    temp_path = Path(temp_file.name)

    try:
        async with httpx.AsyncClient(follow_redirects=False, timeout=60.0) as client:
            for _ in range(MAX_REDIRECTS + 1):
                validate_pdf_url(current_url)
                async with client.stream("GET", current_url) as response:
                    if response.status_code in (301, 302, 303, 307, 308):
                        location = response.headers.get("location")
                        if not location:
                            raise ValueError("Redirect response missing Location header")
                        current_url = urljoin(current_url, location)
                        continue

                    response.raise_for_status()

                    content_length = response.headers.get("content-length")
                    if content_length and int(content_length) > MAX_PDF_SIZE_BYTES:
                        raise ValueError(
                            f"PDF exceeds maximum allowed size of {MAX_PDF_SIZE_BYTES} bytes"
                        )

                    total_bytes = 0
                    header_checked = False
                    async for chunk in response.aiter_bytes(chunk_size=65536):
                        if not chunk:
                            continue
                        if not header_checked:
                            if not chunk.startswith(b"%PDF-"):
                                raise ValueError("Downloaded file is not a valid PDF")
                            header_checked = True

                        total_bytes += len(chunk)
                        if total_bytes > MAX_PDF_SIZE_BYTES:
                            raise ValueError(
                                f"PDF exceeds maximum allowed size of {MAX_PDF_SIZE_BYTES} bytes"
                            )
                        temp_file.write(chunk)

                    if total_bytes == 0:
                        raise ValueError("Downloaded PDF file is empty")

                    temp_file.close()
                    return temp_path

            raise ValueError("Too many redirects while downloading PDF")

    except Exception:
        temp_file.close()
        if temp_path.exists():
            temp_path.unlink()
        raise


def delete_pdf_temp_file(file_path: str | Path) -> None:
    path = Path(file_path)
    if path.exists():
        path.unlink()
