import asyncio
import re
from typing import Any

import httpx

from app.core.config import get_settings
from app.schemas.media import ImageSearchResult


DEFAULT_HEADERS = {
    "User-Agent": "MyCollectApp/1.0 (personal collection catalog; contact@mycollect.local)",
    "Accept": "application/json",
}

CATEGORY_KEYWORDS = {
    "vinyl": "vinyl album",
    "cds": "album cover",
    "books": "book cover",
    "comics": "comic book",
    "video_games": "video game",
    "board_games": "board game",
    "figures": "action figure",
    "stickers": "trading card sticker",
    "movies": "movie poster",
    "other": "",
}


def build_search_query(
    q: str = "",
    category: str = "other",
    brand: str = "",
    model: str = "",
    creator: str = "",
) -> str:
    """Build a deduplicated search query combining item metadata fields."""
    parts: list[str] = []
    seen_lower: set[str] = set()
    for raw in [q, creator, brand, model]:
        cleaned = " ".join(raw.strip().split())
        if cleaned and cleaned.lower() not in seen_lower:
            seen_lower.add(cleaned.lower())
            parts.append(cleaned)
    query = " ".join(parts).strip()
    if not query:
        return CATEGORY_KEYWORDS.get(category, "").strip()
    return query


async def _search_itunes(
    client: httpx.AsyncClient,
    query: str,
    entity: str,
    limit: int,
) -> list[ImageSearchResult]:
    resp = await client.get(
        "https://itunes.apple.com/search",
        params={"term": query, "entity": entity, "limit": limit},
    )
    if resp.status_code != 200:
        return []
    data = resp.json()
    results: list[ImageSearchResult] = []
    for item in data.get("results", []):
        artwork = item.get("artworkUrl100") or item.get("artworkUrl60")
        if not artwork:
            continue
        high_res = re.sub(r"\d+x\d+bb", "600x600bb", artwork)
        title = item.get("collectionName") or item.get("trackName") or query
        artist = item.get("artistName")
        label = f"{title} — {artist}" if artist else title
        results.append(
            ImageSearchResult(
                url=high_res,
                thumbnail_url=artwork,
                title=label[:160],
                source="iTunes",
                width=600,
                height=600,
            )
        )
    return results


async def _search_openlibrary(
    client: httpx.AsyncClient,
    query: str,
    limit: int,
) -> list[ImageSearchResult]:
    resp = await client.get(
        "https://openlibrary.org/search.json",
        params={"q": query, "limit": limit},
    )
    if resp.status_code != 200:
        return []
    data = resp.json()
    results: list[ImageSearchResult] = []
    for doc in data.get("docs", []):
        cover_i = doc.get("cover_i")
        if not cover_i:
            continue
        large_url = f"https://covers.openlibrary.org/b/id/{cover_i}-L.jpg"
        thumb_url = f"https://covers.openlibrary.org/b/id/{cover_i}-M.jpg"
        title = doc.get("title") or query
        authors = doc.get("author_name") or []
        label = f"{title} — {authors[0]}" if authors else title
        results.append(
            ImageSearchResult(
                url=large_url,
                thumbnail_url=thumb_url,
                title=label[:160],
                source="Open Library",
            )
        )
    return results


async def _search_google_books(
    client: httpx.AsyncClient,
    query: str,
    limit: int,
) -> list[ImageSearchResult]:
    resp = await client.get(
        "https://www.googleapis.com/books/v1/volumes",
        params={"q": query, "maxResults": min(limit, 10)},
    )
    if resp.status_code != 200:
        return []
    data = resp.json()
    results: list[ImageSearchResult] = []
    for item in data.get("items", []):
        info = item.get("volumeInfo", {})
        links = info.get("imageLinks") or {}
        raw_url = links.get("thumbnail") or links.get("smallThumbnail")
        if not raw_url:
            continue
        https_url = raw_url.replace("http://", "https://")
        larger_url = https_url.replace("&edge=curl", "")
        title = info.get("title") or query
        authors = info.get("authors") or []
        label = f"{title} — {authors[0]}" if authors else title
        results.append(
            ImageSearchResult(
                url=larger_url,
                thumbnail_url=https_url,
                title=label[:160],
                source="Google Books",
            )
        )
    return results


async def _search_wikipedia(
    client: httpx.AsyncClient,
    query: str,
    lang: str,
    limit: int,
) -> list[ImageSearchResult]:
    resp = await client.get(
        f"https://{lang}.wikipedia.org/w/api.php",
        params={
            "action": "query",
            "generator": "search",
            "gsrsearch": query,
            "gsrlimit": min(limit, 8),
            "prop": "pageimages",
            "pithumbsize": 600,
            "format": "json",
        },
    )
    if resp.status_code != 200:
        return []
    data = resp.json()
    pages = (data.get("query") or {}).get("pages") or {}
    results: list[ImageSearchResult] = []
    for page in pages.values():
        thumb = page.get("thumbnail") or {}
        src = thumb.get("source")
        if not src:
            continue
        results.append(
            ImageSearchResult(
                url=src,
                thumbnail_url=src,
                title=(page.get("title") or query)[:160],
                source=f"Wikipedia ({lang.upper()})",
                width=thumb.get("width"),
                height=thumb.get("height"),
            )
        )
    return results


async def _search_wikimedia_commons(
    client: httpx.AsyncClient,
    query: str,
    limit: int,
) -> list[ImageSearchResult]:
    resp = await client.get(
        "https://commons.wikimedia.org/w/api.php",
        params={
            "action": "query",
            "generator": "search",
            "gsrnamespace": 6,
            "gsrsearch": query,
            "gsrlimit": min(limit, 10),
            "prop": "imageinfo",
            "iiprop": "url|size|mime",
            "iiurlwidth": 600,
            "format": "json",
        },
    )
    if resp.status_code != 200:
        return []
    data = resp.json()
    pages = (data.get("query") or {}).get("pages") or {}
    results: list[ImageSearchResult] = []
    for page in pages.values():
        infos = page.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        mime = (info.get("mime") or "").lower()
        if mime not in {"image/jpeg", "image/png", "image/webp"}:
            continue
        url = info.get("thumburl") or info.get("url")
        if not url:
            continue
        title = (page.get("title") or query).replace("File:", "")
        results.append(
            ImageSearchResult(
                url=url,
                thumbnail_url=info.get("thumburl") or url,
                title=title[:160],
                source="Wikimedia Commons",
                width=info.get("thumbwidth") or info.get("width"),
                height=info.get("thumbheight") or info.get("height"),
            )
        )
    return results


async def _search_brave_images(
    client: httpx.AsyncClient,
    query: str,
    api_key: str,
    limit: int,
) -> list[ImageSearchResult]:
    resp = await client.get(
        "https://api.search.brave.com/res/v1/images/search",
        params={"q": query, "count": min(limit, 12)},
        headers={"X-Subscription-Token": api_key, "Accept": "application/json"},
    )
    if resp.status_code != 200:
        return []
    data = resp.json()
    results: list[ImageSearchResult] = []
    for item in data.get("results", []):
        props = item.get("properties") or {}
        thumb = (item.get("thumbnail") or {}).get("src")
        img_url = props.get("url") or thumb
        if not img_url:
            continue
        results.append(
            ImageSearchResult(
                url=img_url,
                thumbnail_url=thumb or img_url,
                title=(item.get("title") or query)[:160],
                source="Brave Images",
                width=props.get("width"),
                height=props.get("height"),
            )
        )
    return results


async def _search_serper_images(
    client: httpx.AsyncClient,
    query: str,
    api_key: str,
    limit: int,
) -> list[ImageSearchResult]:
    resp = await client.post(
        "https://google.serper.dev/images",
        json={"q": query, "num": min(limit, 12)},
        headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
    )
    if resp.status_code != 200:
        return []
    data = resp.json()
    results: list[ImageSearchResult] = []
    for item in data.get("images", []):
        img_url = item.get("imageUrl")
        if not img_url:
            continue
        results.append(
            ImageSearchResult(
                url=img_url,
                thumbnail_url=item.get("thumbnailUrl") or img_url,
                title=(item.get("title") or query)[:160],
                source="Serper",
                width=item.get("imageWidth"),
                height=item.get("imageHeight"),
            )
        )
    return results


async def search_product_images(
    q: str = "",
    category: str = "other",
    brand: str = "",
    model: str = "",
    creator: str = "",
    limit: int = 12,
) -> tuple[str, list[ImageSearchResult]]:
    """Search product images across category-tailored providers concurrently."""
    query = build_search_query(q=q, category=category, brand=brand, model=model, creator=creator)
    if not query:
        return "", []

    settings = get_settings()
    per_provider = max(4, min(limit, 10))
    cat_hint = CATEGORY_KEYWORDS.get(category, "")
    wiki_query = f"{query} {cat_hint}".strip() if cat_hint and cat_hint not in query.lower() else query

    async with httpx.AsyncClient(timeout=5.0, headers=DEFAULT_HEADERS, follow_redirects=True) as client:
        tasks: list[Any] = []

        if settings.BRAVE_SEARCH_API_KEY:
            tasks.append(_search_brave_images(client, wiki_query, settings.BRAVE_SEARCH_API_KEY, per_provider))
        if settings.SERPER_API_KEY:
            tasks.append(_search_serper_images(client, wiki_query, settings.SERPER_API_KEY, per_provider))

        if category in {"vinyl", "cds"}:
            tasks.extend(
                [
                    _search_itunes(client, query, "album", per_provider),
                    _search_wikipedia(client, wiki_query, "es", per_provider),
                    _search_wikipedia(client, wiki_query, "en", per_provider),
                    _search_wikimedia_commons(client, query, per_provider),
                ]
            )
        elif category == "movies":
            tasks.extend(
                [
                    _search_itunes(client, query, "movie", per_provider),
                    _search_wikipedia(client, wiki_query, "es", per_provider),
                    _search_wikipedia(client, wiki_query, "en", per_provider),
                ]
            )
        elif category in {"books", "comics"}:
            tasks.extend(
                [
                    _search_openlibrary(client, query, per_provider),
                    _search_google_books(client, query, per_provider),
                    _search_wikipedia(client, query, "es", per_provider),
                    _search_wikipedia(client, query, "en", per_provider),
                ]
            )
        else:
            tasks.extend(
                [
                    _search_wikipedia(client, wiki_query, "es", per_provider),
                    _search_wikipedia(client, wiki_query, "en", per_provider),
                    _search_wikimedia_commons(client, query, per_provider),
                    _search_openlibrary(client, query, 4),
                    _search_itunes(client, query, "album", 4),
                ]
            )

        provider_outputs = await asyncio.gather(*tasks, return_exceptions=True)

    deduped: list[ImageSearchResult] = []
    seen_urls: set[str] = set()
    for output in provider_outputs:
        if isinstance(output, Exception) or not isinstance(output, list):
            continue
        for res in output:
            if not res.url.startswith(("http://", "https://")):
                continue
            if res.url in seen_urls:
                continue
            seen_urls.add(res.url)
            deduped.append(res)
            if len(deduped) >= limit:
                return query, deduped

    return query, deduped
