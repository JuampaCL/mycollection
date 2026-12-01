from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import FileResponse

from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.media import (
    ImageSearchResponse,
    ImportImageRequest,
    ImportImageResponse,
    UploadResponse,
)
from app.services.image_search import search_product_images
from app.services.storage import (
    import_remote_image,
    resolve_safe_local_file,
    store_image_bytes,
)

router = APIRouter(prefix="/media", tags=["media"])


@router.post("/upload", response_model=UploadResponse)
async def upload_image(
    file: UploadFile = File(...),
    _current_user: User = Depends(get_current_user),
) -> UploadResponse:
    content = await file.read()
    url, storage, content_type, size = await store_image_bytes(
        content=content,
        content_type=file.content_type,
        filename=file.filename,
    )
    return UploadResponse(
        url=url,
        storage=storage,
        content_type=content_type,
        size=size,
    )


@router.get("/files/{filename}")
def get_uploaded_file(
    filename: str,
    _current_user: User = Depends(get_current_user),
) -> FileResponse:
    file_path = resolve_safe_local_file(filename)
    return FileResponse(
        path=file_path,
        headers={"Cache-Control": "private, max-age=86400"},
    )


@router.get("/search-images", response_model=ImageSearchResponse)
async def search_images(
    q: str = Query(default="", max_length=200),
    category: str = Query(default="other", max_length=40),
    brand: str = Query(default="", max_length=120),
    model: str = Query(default="", max_length=160),
    creator: str = Query(default="", max_length=160),
    limit: int = Query(default=12, ge=1, le=24),
    _current_user: User = Depends(get_current_user),
) -> ImageSearchResponse:
    query_used, results = await search_product_images(
        q=q,
        category=category,
        brand=brand,
        model=model,
        creator=creator,
        limit=limit,
    )
    return ImageSearchResponse(query_used=query_used, results=results)


@router.post("/import-url", response_model=ImportImageResponse)
async def import_image_from_url(
    payload: ImportImageRequest,
    _current_user: User = Depends(get_current_user),
) -> ImportImageResponse:
    url, imported, storage = await import_remote_image(payload.url)
    return ImportImageResponse(url=url, imported=imported, storage=storage)
