from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


ItemStatus = Literal["owned", "wishlist"]
ImageSourceType = Literal["upload", "search", "url", "none"]


class ItemBase(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    status: ItemStatus = "owned"
    creator: str | None = Field(default=None, max_length=160)
    brand: str | None = Field(default=None, max_length=120)
    model_or_edition: str | None = Field(default=None, max_length=160)
    release_year: int | None = Field(default=None, ge=1800, le=2100)
    condition: str | None = Field(default=None, max_length=40)
    tags: list[str] = Field(default_factory=list)
    extra_attributes: dict[str, Any] = Field(default_factory=dict)
    notes: str | None = Field(default=None, max_length=2000)
    image_url: str | None = Field(default=None, max_length=1024)
    image_source: ImageSourceType = "none"
    acquired_at: date | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("El título no puede estar vacío.")
        return cleaned

    @field_validator("tags")
    @classmethod
    def clean_tags(cls, tags: list[str]) -> list[str]:
        seen: set[str] = set()
        result: list[str] = []
        for tag in tags:
            cleaned = tag.strip()
            if cleaned and cleaned.lower() not in seen:
                seen.add(cleaned.lower())
                result.append(cleaned[:40])
        return result[:20]


class ItemCreate(ItemBase):
    pass


class ItemUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    status: ItemStatus | None = None
    creator: str | None = Field(default=None, max_length=160)
    brand: str | None = Field(default=None, max_length=120)
    model_or_edition: str | None = Field(default=None, max_length=160)
    release_year: int | None = Field(default=None, ge=1800, le=2100)
    condition: str | None = Field(default=None, max_length=40)
    tags: list[str] | None = None
    extra_attributes: dict[str, Any] | None = None
    notes: str | None = Field(default=None, max_length=2000)
    image_url: str | None = Field(default=None, max_length=1024)
    image_source: ImageSourceType | None = None
    acquired_at: date | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("El título no puede estar vacío.")
        return cleaned

    @field_validator("tags")
    @classmethod
    def clean_tags(cls, tags: list[str] | None) -> list[str] | None:
        if tags is None:
            return None
        seen: set[str] = set()
        result: list[str] = []
        for tag in tags:
            cleaned = tag.strip()
            if cleaned and cleaned.lower() not in seen:
                seen.add(cleaned.lower())
                result.append(cleaned[:40])
        return result[:20]


class ItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    collection_id: str
    title: str
    status: str
    creator: str | None = None
    brand: str | None = None
    model_or_edition: str | None = None
    release_year: int | None = None
    condition: str | None = None
    tags: list[str] = Field(default_factory=list)
    extra_attributes: dict[str, Any] = Field(default_factory=dict)
    notes: str | None = None
    image_url: str | None = None
    image_source: str = "none"
    acquired_at: date | None = None
    created_at: datetime
    updated_at: datetime


class ItemCounts(BaseModel):
    total: int = 0
    owned: int = 0
    wishlist: int = 0


class CollectionItemsResponse(BaseModel):
    items: list[ItemRead]
    total: int
    available_tags: list[str]
    counts: ItemCounts
