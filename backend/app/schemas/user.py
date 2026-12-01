from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.collection import CollectionRead
from app.schemas.item import ItemRead


class UserDirectoryEntry(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str
    display_name: str
    bio: str | None = None
    avatar_url: str | None = None
    created_at: datetime
    visible_collections_count: int = 0
    owned_items_count: int = 0
    wishlist_items_count: int = 0
    categories: list[str] = Field(default_factory=list)


class UserProfileResponse(BaseModel):
    user: UserDirectoryEntry
    is_self: bool
    collections: list[CollectionRead]


class UserItemSearchHit(BaseModel):
    item: ItemRead
    collection_id: str
    collection_name: str
    collection_category: str
    collection_is_private: bool = False


class UserItemSearchResponse(BaseModel):
    username: str
    query: str
    total: int
    results: list[UserItemSearchHit]
