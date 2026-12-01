import socket
from pathlib import Path

from fastapi import HTTPException
import httpx
import pytest

from app.core.config import get_settings
from app.services.storage import (
    import_remote_image,
    resolve_safe_local_file,
    store_image_bytes,
    validate_image_payload,
    validate_public_http_url,
)


PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\x0bIDATx\x9cc`\x00\x00\x00"
    b"\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
)


def test_validate_image_payload_success_cases():
    assert validate_image_payload(PNG_BYTES, "image/png; charset=binary") == ("png", "image/png")
    assert validate_image_payload(PNG_BYTES, "image/jpg") == ("jpg", "image/jpeg")
    assert validate_image_payload(PNG_BYTES, None, "photo.JPEG") == ("jpg", "image/jpeg")
    assert validate_image_payload(PNG_BYTES, None, "cover.webp") == ("webp", "image/webp")


def test_validate_image_payload_rejects_empty_oversize_and_invalid_type(
    monkeypatch: pytest.MonkeyPatch,
):
    monkeypatch.setenv("MAX_UPLOAD_BYTES", "100")
    get_settings.cache_clear()
    try:
        with pytest.raises(HTTPException) as exc_empty:
            validate_image_payload(b"", "image/png")
        assert exc_empty.value.status_code == 400

        with pytest.raises(HTTPException) as exc_big:
            validate_image_payload(b"x" * 101, "image/png")
        assert exc_big.value.status_code == 413

        with pytest.raises(HTTPException) as exc_mime:
            validate_image_payload(b"abc", "application/javascript", "a.js")
        assert exc_mime.value.status_code == 400

        with pytest.raises(HTTPException) as exc_ext:
            validate_image_payload(b"abc", None, "file.svg")
        assert exc_ext.value.status_code == 400
    finally:
        get_settings.cache_clear()


@pytest.mark.asyncio
async def test_store_image_bytes_local_and_resolve(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path))
    monkeypatch.delenv("BLOB_READ_WRITE_TOKEN", raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    get_settings.cache_clear()
    try:
        url, storage, ct, size = await store_image_bytes(PNG_BYTES, "image/png", "pic.png")
        assert storage == "local"
        assert ct == "image/png"
        assert size == len(PNG_BYTES)
        filename = url.rsplit("/", 1)[-1]

        resolved = resolve_safe_local_file(filename)
        assert resolved.read_bytes() == PNG_BYTES

        with pytest.raises(HTTPException) as exc_bad:
            resolve_safe_local_file("../secret.png")
        assert exc_bad.value.status_code == 400

        with pytest.raises(HTTPException) as exc_missing:
            resolve_safe_local_file("00000000-0000-0000-0000-000000000000.png")
        assert exc_missing.value.status_code == 404
    finally:
        get_settings.cache_clear()


@pytest.mark.asyncio
async def test_store_image_bytes_vercel_blob_success_and_error(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_test_token")
    get_settings.cache_clear()
    try:
        async def fake_put_ok(self, url: str, content: bytes, headers: dict):
            assert headers["Authorization"] == "Bearer vercel_blob_rw_test_token"
            return httpx.Response(
                200,
                request=httpx.Request("PUT", url),
                json={"url": "https://public.blob.vercel-storage.com/mycollect/img.png"},
            )

        monkeypatch.setattr(httpx.AsyncClient, "put", fake_put_ok)
        url, storage, ct, size = await store_image_bytes(PNG_BYTES, "image/png", "pic.png")
        assert url == "https://public.blob.vercel-storage.com/mycollect/img.png"
        assert storage == "vercel_blob"
        assert ct == "image/png"
        assert size == len(PNG_BYTES)

        async def fake_put_fail(self, url: str, content: bytes, headers: dict):
            return httpx.Response(500, request=httpx.Request("PUT", url), text="err")

        monkeypatch.setattr(httpx.AsyncClient, "put", fake_put_fail)
        with pytest.raises(HTTPException) as exc_blob:
            await store_image_bytes(PNG_BYTES, "image/png", "pic.png")
        assert exc_blob.value.status_code == 502
    finally:
        get_settings.cache_clear()


@pytest.mark.parametrize(
    "bad_url",
    [
        "ftp://example.com/a.png",
        "javascript:alert(1)",
        "http://localhost/image.png",
        "http://printer.local/image.png",
        "http://127.0.0.1/image.png",
        "http://10.1.2.3/image.png",
        "http://192.168.1.1/image.png",
        "http://169.254.169.254/meta",
        "http://[::1]/image.png",
    ],
)
def test_validate_public_http_url_blocks_ssrf_targets(bad_url: str):
    with pytest.raises(HTTPException) as exc:
        validate_public_http_url(bad_url)
    assert exc.value.status_code == 400


def test_validate_public_http_url_handles_dns_resolution(monkeypatch: pytest.MonkeyPatch):
    assert validate_public_http_url("https://8.8.8.8/image.png") == "https://8.8.8.8/image.png"

    def fake_getaddrinfo_private(_host, _port):
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("10.0.0.42", 443))]

    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo_private)
    with pytest.raises(HTTPException) as exc_priv:
        validate_public_http_url("https://rebind.example.com/img.png")
    assert exc_priv.value.status_code == 400

    def fake_getaddrinfo_fail(_host, _port):
        raise socket.gaierror("unresolved")

    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo_fail)
    with pytest.raises(HTTPException) as exc_dns:
        validate_public_http_url("https://missing.invalid/img.png")
    assert exc_dns.value.status_code == 400

    def fake_getaddrinfo_public(_host, _port):
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 443))]

    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo_public)
    assert (
        validate_public_http_url("  https://cdn.example.com/cover.png  ")
        == "https://cdn.example.com/cover.png"
    )


@pytest.mark.asyncio
async def test_import_remote_image_downloads_or_falls_back(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
):
    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path))
    monkeypatch.delenv("BLOB_READ_WRITE_TOKEN", raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    get_settings.cache_clear()

    def fake_public_dns(_host, _port):
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 443))]

    monkeypatch.setattr(socket, "getaddrinfo", fake_public_dns)

    try:
        # 1. Valid remote image is downloaded and stored locally
        async def fake_get_ok(self, url: str, headers=None):
            return httpx.Response(
                200,
                request=httpx.Request("GET", url),
                headers={"content-type": "image/png"},
                content=PNG_BYTES,
            )

        monkeypatch.setattr(httpx.AsyncClient, "get", fake_get_ok)
        stored_url, imported, storage = await import_remote_image("https://cdn.example.com/a.png")
        assert imported is True
        assert storage == "local"
        assert stored_url.startswith("/api/v1/media/files/")

        # 2. Remote 403/404 falls back safely to external URL
        async def fake_get_403(self, url: str, headers=None):
            return httpx.Response(403, request=httpx.Request("GET", url))

        monkeypatch.setattr(httpx.AsyncClient, "get", fake_get_403)
        ext_url, imported, storage = await import_remote_image("https://cdn.example.com/hotlink.png")
        assert ext_url == "https://cdn.example.com/hotlink.png"
        assert imported is False
        assert storage == "external"

        # 3. Non-image response falls back to external
        async def fake_get_html(self, url: str, headers=None):
            return httpx.Response(
                200,
                request=httpx.Request("GET", url),
                headers={"content-type": "text/html"},
                content=b"<html>nope</html>",
            )

        monkeypatch.setattr(httpx.AsyncClient, "get", fake_get_html)
        ext_url, imported, storage = await import_remote_image("https://cdn.example.com/page")
        assert imported is False
        assert storage == "external"

        # 4. Redirect to loopback IP is blocked with HTTPException 400
        async def fake_get_redirect_ssrf(self, url: str, headers=None):
            return httpx.Response(
                200,
                request=httpx.Request("GET", "http://127.0.0.1/secret.png"),
                headers={"content-type": "image/png"},
                content=PNG_BYTES,
            )

        monkeypatch.setattr(httpx.AsyncClient, "get", fake_get_redirect_ssrf)
        with pytest.raises(HTTPException) as exc_redir:
            await import_remote_image("https://cdn.example.com/redirect")
        assert exc_redir.value.status_code == 400
    finally:
        get_settings.cache_clear()
