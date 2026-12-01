from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


ALLOWED_CATEGORIES = (
    "vinyl",
    "books",
    "cds",
    "stickers",
    "video_games",
    "board_games",
    "comics",
    "figures",
    "movies",
    "other",
)

CategoryType = Literal[
    "vinyl",
    "books",
    "cds",
    "stickers",
    "video_games",
    "board_games",
    "comics",
    "figures",
    "movies",
    "other",
]


class CollectionBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    category: CategoryType = "other"
    custom_category_label: str | None = Field(default=None, max_length=80)
    cover_image_url: str | None = Field(default=None, max_length=1024)
    is_private: bool = False


class CollectionCreate(CollectionBase):
    pass


class CollectionUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    category: CategoryType | None = None
    custom_category_label: str | None = Field(default=None, max_length=80)
    cover_image_url: str | None = Field(default=None, max_length=1024)
    is_private: bool | None = None


class CollectionOwnerSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str
    display_name: str
    avatar_url: str | None = None


class CollectionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    owner_id: str
    name: str
    description: str | None = None
    category: str
    custom_category_label: str | None = None
    cover_image_url: str | None = None
    is_private: bool
    created_at: datetime
    updated_at: datetime
    owned_count: int = 0
    wishlist_count: int = 0
    total_items: int = 0
    preview_images: list[str] = Field(default_factory=list)
    owner: CollectionOwnerSummary | None = None
