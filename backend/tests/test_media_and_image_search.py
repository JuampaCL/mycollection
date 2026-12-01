from fastapi.testclient import TestClient
import httpx
import pytest

from tests.conftest import register_user


PNG_1X1 = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\x0bIDATx\x9cc`\x00\x00\x00"
    b"\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
)


def test_upload_validation_and_file_serving(client: TestClient):
    register_user(client, "img@example.com", "imguser", "Image User")

    # Valid upload
    up = client.post(
        "/api/v1/media/upload",
        files={"file": ("cover.png", PNG_1X1, "image/png")},
    )
    assert up.status_code == 200, up.text
    data = up.json()
    assert data["storage"] == "local"
    assert data["url"].startswith("/api/v1/media/files/")

    # Serve file while authenticated
    file_resp = client.get(data["url"])
    assert file_resp.status_code == 200
    assert file_resp.content == PNG_1X1

    # Reject non-image mime type
    bad = client.post(
        "/api/v1/media/upload",
        files={"file": ("script.txt", b"hello", "text/plain")},
    )
    assert bad.status_code == 400

    # Reject oversized payload (> 5MB)
    big = client.post(
        "/api/v1/media/upload",
        files={"file": ("huge.png", b"x" * (5 * 1024 * 1024 + 10), "image/png")},
    )
    assert big.status_code == 413

    # Reject path traversal on files endpoint
    assert client.get("/api/v1/media/files/..%2Fpyproject.toml").status_code in (400, 404)


def test_ssrf_protection_on_import_url(client: TestClient):
    register_user(client, "ssrf@example.com", "ssrfuser", "SSRF User")

    for forbidden in [
        "http://127.0.0.1/secret.png",
        "http://localhost:8000/secret.png",
        "http://169.254.169.254/latest/meta-data",
        "http://10.0.0.5/internal.jpg",
        "file:///etc/passwd",
    ]:
        resp = client.post("/api/v1/media/import-url", json={"url": forbidden})
        assert resp.status_code == 400, f"Expected 400 for {forbidden}, got {resp.status_code}"


def test_search_images_combines_metadata_and_deduplicates(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
):
    register_user(client, "search@example.com", "searcher", "Searcher")

    async def fake_get(self, url: str, params=None, **_kwargs):
        req = httpx.Request("GET", url)
        if "itunes.apple.com" in url:
            return httpx.Response(
                200,
                request=req,
                json={
                    "results": [
                        {
                            "collectionName": "Clics Modernos",
                            "artistName": "Charly García",
                            "artworkUrl100": "https://example.org/clics-100x100bb.jpg",
                        },
                        {
                            "collectionName": "Clics Modernos",
                            "artistName": "Charly García",
                            "artworkUrl100": "https://example.org/clics-100x100bb.jpg",
                        },
                    ]
                },
            )
        if "wikipedia.org" in url:
            return httpx.Response(
                200,
                request=req,
                json={
                    "query": {
                        "pages": {
                            "1": {
                                "title": "Clics modernos",
                                "thumbnail": {
                                    "source": "https://upload.wikimedia.org/clics.jpg",
                                    "width": 600,
                                    "height": 600,
                                },
                            }
                        }
                    }
                },
            )
        return httpx.Response(200, request=req, json={"query": {"pages": {}}})

    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)

    resp = client.get(
        "/api/v1/media/search-images",
        params={
            "q": "Clics Modernos",
            "category": "vinyl",
            "creator": "Charly García",
            "brand": "SG Discos",
        },
    )
    assert resp.status_code == 200, resp.text
    payload = resp.json()
    assert "Clics Modernos" in payload["query_used"]
    assert "Charly García" in payload["query_used"]
    urls = [item["url"] for item in payload["results"]]
    assert "https://example.org/clics-600x600bb.jpg" in urls
    assert "https://upload.wikimedia.org/clics.jpg" in urls
    # Deduplicated
    assert len(urls) == len(set(urls))
