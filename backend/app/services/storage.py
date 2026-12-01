import ipaddress
import re
import socket
from pathlib import Path
from urllib.parse import urlparse
import uuid

import httpx
from fastapi import HTTPException, status

from app.core.config import get_settings

ALLOWED_IMAGE_CONTENT_TYPES: dict[str, str] = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
}

ALLOWED_IMAGE_EXTENSIONS = {"jpg", "jpeg", "png", "webp", "gif"}
SAFE_FILENAME_REGEX = re.compile(r"^[a-f0-9-]+\.(jpg|jpeg|png|webp|gif)$", re.IGNORECASE)
VERCEL_BLOB_PUT_BASE = "https://blob.vercel-storage.com"


def _normalize_ext(content_type: str | None, filename: str | None) -> str:
    ct = (content_type or "").split(";")[0].strip().lower()
    if ct in ALLOWED_IMAGE_CONTENT_TYPES:
        return ALLOWED_IMAGE_CONTENT_TYPES[ct]
    if filename and "." in filename:
        ext = filename.rsplit(".", 1)[-1].lower()
        if ext in ALLOWED_IMAGE_EXTENSIONS:
            return "jpg" if ext == "jpeg" else ext
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Formato de imagen no soportado. Usa JPG, PNG, WEBP o GIF.",
    )


def validate_image_payload(
    content: bytes,
    content_type: str | None,
    filename: str | None = None,
) -> tuple[str, str]:
    """Validate image mime/extension and size limit; return (ext, normalized_content_type)."""
    settings = get_settings()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo de imagen está vacío.",
        )
    if len(content) > settings.MAX_UPLOAD_BYTES:
        max_mb = settings.MAX_UPLOAD_BYTES // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"La imagen supera el máximo permitido de {max_mb} MB.",
        )

    ct_clean = (content_type or "").split(";")[0].strip().lower()
    if ct_clean and ct_clean not in ALLOWED_IMAGE_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo debe ser una imagen válida (JPG, PNG, WEBP o GIF).",
        )

    ext = _normalize_ext(ct_clean or None, filename)
    normalized_ct = "image/jpeg" if ext == "jpg" else f"image/{ext}"
    return ext, normalized_ct


async def store_image_bytes(
    content: bytes,
    content_type: str | None,
    filename: str | None = None,
) -> tuple[str, str, str, int]:
    """Save image bytes either to Vercel Blob (if token set) or local upload dir."""
    settings = get_settings()
    ext, normalized_ct = validate_image_payload(content, content_type, filename)
    stored_name = f"{uuid.uuid4()}.{ext}"

    if settings.BLOB_READ_WRITE_TOKEN:
        headers = {
            "Authorization": f"Bearer {settings.BLOB_READ_WRITE_TOKEN}",
            "x-content-type": normalized_ct,
            "x-add-random-suffix": "1",
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.put(
                f"{VERCEL_BLOB_PUT_BASE}/mycollect/{stored_name}",
                content=content,
                headers=headers,
            )
            if resp.status_code >= 400:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="No se pudo subir la imagen a Vercel Blob.",
                )
            data = resp.json()
            return data["url"], "vercel_blob", normalized_ct, len(content)

    upload_dir = settings.upload_path
    upload_dir.mkdir(parents=True, exist_ok=True)
    target_path = upload_dir / stored_name
    target_path.write_bytes(content)
    return f"/api/v1/media/files/{stored_name}", "local", normalized_ct, len(content)


def resolve_safe_local_file(filename: str) -> Path:
    """Resolve an uploaded filename safely preventing path traversal."""
    if not SAFE_FILENAME_REGEX.match(filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nombre de archivo inválido.",
        )
    upload_dir = get_settings().upload_path.resolve()
    candidate = (upload_dir / filename).resolve()
    if candidate.parent != upload_dir or not candidate.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Archivo no encontrado.",
        )
    return candidate


def _is_forbidden_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def validate_public_http_url(raw_url: str) -> str:
    """Validate URL scheme and reject localhost, private, or reserved IPs to mitigate SSRF."""
    cleaned = raw_url.strip()
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc or not parsed.hostname:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La URL debe comenzar con http:// o https://.",
        )

    hostname = parsed.hostname.lower().rstrip(".")
    if hostname in {"localhost", "localhost.localdomain"} or hostname.endswith(".local"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="URL no permitida por seguridad.",
        )

    # Check literal IP address first
    try:
        ip_literal = ipaddress.ip_address(hostname)
        if _is_forbidden_ip(ip_literal):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No se permiten direcciones IP privadas o locales.",
            )
        return cleaned
    except ValueError:
        pass

    # Resolve hostname and reject if any resolved IP is private/reserved
    try:
        addr_infos = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo resolver el dominio de la URL indicada.",
        ) from exc

    for info in addr_infos:
        ip_str = info[4][0].split("%")[0]
        try:
            resolved_ip = ipaddress.ip_address(ip_str)
        except ValueError:
            continue
        if _is_forbidden_ip(resolved_ip):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El dominio resuelve a una dirección de red no permitida.",
            )

    return cleaned


async def import_remote_image(raw_url: str) -> tuple[str, bool, str]:
    """Validate URL against SSRF, download image safely, and store it; fallback safely on remote block."""
    safe_url = validate_public_http_url(raw_url)
    settings = get_settings()
    headers = {
        "User-Agent": "MyCollectApp/1.0 (+https://mycollect.local)",
        "Accept": "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
    }

    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
            resp = await client.get(safe_url, headers=headers)
            if resp.status_code >= 400:
                return safe_url, False, "external"

            # Re-validate final redirect destination
            validate_public_http_url(str(resp.url))

            ct = resp.headers.get("content-type", "").split(";")[0].strip().lower()
            if ct not in ALLOWED_IMAGE_CONTENT_TYPES:
                return safe_url, False, "external"

            content = resp.content
            if not content or len(content) > settings.MAX_UPLOAD_BYTES:
                return safe_url, False, "external"

            stored_url, storage, _, _ = await store_image_bytes(
                content=content,
                content_type=ct,
                filename=urlparse(str(resp.url)).path.rsplit("/", 1)[-1],
            )
            return stored_url, True, storage
    except HTTPException:
        raise
    except Exception:
        return safe_url, False, "external"
