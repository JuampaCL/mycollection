import httpx
import pytest

from app.core.config import get_settings
from app.services.image_search import build_search_query, search_product_images


def test_build_search_query_combines_and_deduplicates():
    q = build_search_query(
        q="  Dune  ",
        creator="Frank   Herbert",
        brand="dune",
        model="Tapa Dura",
        category="books",
    )
    assert q == "Dune Frank Herbert Tapa Dura"


def test_build_search_query_falls_back_to_category_keyword():
    assert build_search_query(category="vinyl") == "vinyl album"
    assert build_search_query(category="other") == ""


@pytest.mark.asyncio
async def test_search_product_images_empty_query_short_circuits():
    q, results = await search_product_images(q="   ", category="other")
    assert q == ""
    assert results == []


@pytest.mark.asyncio
async def test_search_product_images_books_providers_and_error_resilience(
    monkeypatch: pytest.MonkeyPatch,
):
    monkeypatch.delenv("BRAVE_SEARCH_API_KEY", raising=False)
    monkeypatch.delenv("SERPER_API_KEY", raising=False)
    get_settings.cache_clear()

    async def fake_get(self, url: str, params=None, headers=None, **_kwargs):
        req = httpx.Request("GET", url)
        if "openlibrary.org" in url:
            return httpx.Response(
                200,
                request=req,
                json={
                    "docs": [
                        {"title": "Dune", "author_name": ["Frank Herbert"], "cover_i": 12345},
                        {"title": "Sin portada"},
                    ]
                },
            )
        if "googleapis.com/books" in url:
            return httpx.Response(
                200,
                request=req,
                json={
                    "items": [
                        {
                            "volumeInfo": {
                                "title": "Dune Messiah",
                                "authors": ["Frank Herbert"],
                                "imageLinks": {
                                    "thumbnail": "http://books.google.com/cover?id=1&edge=curl"
                                },
                            }
                        }
                    ]
                },
            )
        if "es.wikipedia.org" in url:
            raise httpx.ConnectError("simulated timeout")
        return httpx.Response(200, request=req, json={"query": {"pages": {}}})

    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)
    try:
        query_used, results = await search_product_images(
            q="Dune",
            creator="Frank Herbert",
            category="books",
            limit=5,
        )
        assert query_used == "Dune Frank Herbert"
        urls = [r.url for r in results]
        assert "https://covers.openlibrary.org/b/id/12345-L.jpg" in urls
        assert "https://books.google.com/cover?id=1" in urls
    finally:
        get_settings.cache_clear()


@pytest.mark.asyncio
async def test_search_product_images_commons_filtering_and_paid_providers(
    monkeypatch: pytest.MonkeyPatch,
):
    monkeypatch.setenv("BRAVE_SEARCH_API_KEY", "brave-key")
    monkeypatch.setenv("SERPER_API_KEY", "serper-key")
    get_settings.cache_clear()

    async def fake_get(self, url: str, params=None, headers=None, **_kwargs):
        req = httpx.Request("GET", url)
        if "api.search.brave.com" in url:
            return httpx.Response(
                200,
                request=req,
                json={
                    "results": [
                        {
                            "title": "Brave Item",
                            "properties": {"url": "https://img.example.com/brave.jpg", "width": 800},
                            "thumbnail": {"src": "https://img.example.com/brave-thumb.jpg"},
                        }
                    ]
                },
            )
        if "commons.wikimedia.org" in url:
            return httpx.Response(
                200,
                request=req,
                json={
                    "query": {
                        "pages": {
                            "1": {
                                "title": "File:Valid.jpg",
                                "imageinfo": [
                                    {
                                        "mime": "image/jpeg",
                                        "thumburl": "https://upload.wikimedia.org/valid.jpg",
                                        "thumbwidth": 600,
                                        "thumbheight": 400,
                                    }
                                ],
                            },
                            "2": {
                                "title": "File:Vector.svg",
                                "imageinfo": [
                                    {
                                        "mime": "image/svg+xml",
                                        "url": "https://upload.wikimedia.org/vector.svg",
                                    }
                                ],
                            },
                        }
                    }
                },
            )
        return httpx.Response(200, request=req, json={"results": [], "docs": [], "query": {"pages": {}}})

    async def fake_post(self, url: str, json=None, headers=None, **_kwargs):
        req = httpx.Request("POST", url)
        if "google.serper.dev" in url:
            return httpx.Response(
                200,
                request=req,
                json={
                    "images": [
                        {
                            "title": "Serper Item",
                            "imageUrl": "https://img.example.com/serper.png",
                            "thumbnailUrl": "https://img.example.com/serper-t.png",
                            "imageWidth": 500,
                            "imageHeight": 500,
                        }
                    ]
                },
            )
        return httpx.Response(404, request=req)

    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)
    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    try:
        _, results = await search_product_images(q="LEGO Millennium Falcon", category="figures", limit=2)
        assert len(results) == 2
        assert results[0].source == "Brave Images"
        assert results[1].source == "Serper"

        _, all_results = await search_product_images(q="LEGO Millennium Falcon", category="figures", limit=10)
        urls = [r.url for r in all_results]
        assert "https://upload.wikimedia.org/valid.jpg" in urls
        assert "https://upload.wikimedia.org/vector.svg" not in urls
    finally:
        get_settings.cache_clear()
