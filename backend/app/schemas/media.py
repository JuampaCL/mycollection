from pydantic import BaseModel, Field


class UploadResponse(BaseModel):
    url: str
    storage: str
    content_type: str
    size: int


class ImageSearchResult(BaseModel):
    url: str
    thumbnail_url: str
    title: str
    source: str
    width: int | None = None
    height: int | None = None


class ImageSearchResponse(BaseModel):
    query_used: str
    results: list[ImageSearchResult] = Field(default_factory=list)


class ImportImageRequest(BaseModel):
    url: str = Field(min_length=8, max_length=2048)


class ImportImageResponse(BaseModel):
    url: str
    imported: bool
    storage: str
