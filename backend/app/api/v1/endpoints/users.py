from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.models.collection import Collection
from app.models.item import Item
from app.models.user import User
from app.schemas.collection import CollectionOwnerSummary, CollectionRead
from app.schemas.item import ItemRead
from app.schemas.user import (
    UserDirectoryEntry,
    UserItemSearchHit,
    UserItemSearchResponse,
    UserProfileResponse,
)
from app.db.session import get_db

router = APIRouter(prefix="/users", tags=["users"])


def _build_collection_read(collection: Collection, owner: User | None = None) -> CollectionRead:
    items = list(collection.items or [])
    owned_count = sum(1 for item in items if item.status == "owned")
    wishlist_count = sum(1 for item in items if item.status == "wishlist")
    sorted_items = sorted(items, key=lambda item: item.created_at, reverse=True)
    preview_images = [item.image_url for item in sorted_items if item.image_url][:4]

    owner_summary = None
    if owner is not None:
        owner_summary = CollectionOwnerSummary.model_validate(owner)

    return CollectionRead(
        id=collection.id,
        owner_id=collection.owner_id,
        name=collection.name,
        description=collection.description,
        category=collection.category,
        custom_category_label=collection.custom_category_label,
        cover_image_url=collection.cover_image_url,
        is_private=collection.is_private,
        created_at=collection.created_at,
        updated_at=collection.updated_at,
        owned_count=owned_count,
        wishlist_count=wishlist_count,
        total_items=len(items),
        preview_images=preview_images,
        owner=owner_summary,
    )


def _build_directory_entry(user: User, include_private: bool) -> UserDirectoryEntry:
    visible_collections = [
        col for col in (user.collections or []) if include_private or not col.is_private
    ]
    owned_items = 0
    wishlist_items = 0
    categories: list[str] = []
    seen_categories: set[str] = set()

    for col in visible_collections:
        if col.category not in seen_categories:
            seen_categories.add(col.category)
            categories.append(col.category)
        for item in col.items or []:
            if item.status == "owned":
                owned_items += 1
            elif item.status == "wishlist":
                wishlist_items += 1

    return UserDirectoryEntry(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        bio=user.bio,
        avatar_url=user.avatar_url,
        created_at=user.created_at,
        visible_collections_count=len(visible_collections),
        owned_items_count=owned_items,
        wishlist_items_count=wishlist_items,
        categories=categories,
    )


@router.get("", response_model=list[UserDirectoryEntry])
def list_users(
    q: str = Query(default="", max_length=100),
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[UserDirectoryEntry]:
    stmt = (
        select(User)
        .options(selectinload(User.collections).selectinload(Collection.items))
        .order_by(User.display_name.asc())
    )
    users = list(db.scalars(stmt).all())

    q_clean = q.strip().lower().lstrip("@")
    if q_clean:
        users = [
            u
            for u in users
            if q_clean in u.username.lower()
            or q_clean in u.display_name.lower()
            or (u.bio and q_clean in u.bio.lower())
        ]

    sliced = users[offset : offset + limit]
    return [_build_directory_entry(u, include_private=(u.id == current_user.id)) for u in sliced]


@router.get("/{username}", response_model=UserProfileResponse)
def get_user_profile(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    clean_username = username.strip().lower().lstrip("@")
    user = db.scalar(
        select(User)
        .where(User.username == clean_username)
        .options(selectinload(User.collections).selectinload(Collection.items))
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado.",
        )

    is_self = user.id == current_user.id
    visible_collections = [
        col for col in (user.collections or []) if is_self or not col.is_private
    ]
    visible_collections.sort(key=lambda c: c.updated_at, reverse=True)

    return UserProfileResponse(
        user=_build_directory_entry(user, include_private=is_self),
        is_self=is_self,
        collections=[_build_collection_read(col, owner=user) for col in visible_collections],
    )


def _item_matches_query(item: Item, query_lower: str) -> bool:
    if not query_lower:
        return True
    haystacks = [
        item.title,
        item.creator or "",
        item.brand or "",
        item.model_or_edition or "",
        item.notes or "",
        " ".join(item.tags or []),
    ]
    return any(query_lower in field.lower() for field in haystacks)


@router.get("/{username}/items/search", response_model=UserItemSearchResponse)
def search_user_items(
    username: str,
    q: str = Query(default="", max_length=150),
    status_filter: str | None = Query(default=None, alias="status"),
    category: str | None = Query(default=None, max_length=40),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserItemSearchResponse:
    clean_username = username.strip().lower().lstrip("@")
    user = db.scalar(
        select(User)
        .where(User.username == clean_username)
        .options(selectinload(User.collections).selectinload(Collection.items))
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado.",
        )

    is_self = user.id == current_user.id
    q_clean = q.strip().lower()
    hits: list[UserItemSearchHit] = []

    for col in user.collections or []:
        if not is_self and col.is_private:
            continue
        if category and col.category != category:
            continue
        for item in col.items or []:
            if status_filter and item.status != status_filter:
                continue
            if not _item_matches_query(item, q_clean):
                continue
            hits.append(
                UserItemSearchHit(
                    item=ItemRead.model_validate(item),
                    collection_id=col.id,
                    collection_name=col.name,
                    collection_category=col.category,
                    collection_is_private=col.is_private,
                )
            )

    hits.sort(
        key=lambda hit: (0 if hit.item.status == "owned" else 1, hit.item.title.lower())
    )
    return UserItemSearchResponse(
        username=user.username,
        query=q.strip(),
        total=len(hits),
        results=hits,
    )
