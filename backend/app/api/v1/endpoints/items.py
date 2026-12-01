from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.collection import Collection
from app.models.item import Item
from app.models.user import User
from app.schemas.item import CollectionItemsResponse, ItemCounts, ItemCreate, ItemRead, ItemUpdate

router = APIRouter(tags=["items"])


def _get_accessible_collection(
    collection_id: str,
    current_user: User,
    db: Session,
) -> Collection:
    collection = db.scalar(
        select(Collection)
        .where(Collection.id == collection_id)
        .options(selectinload(Collection.items))
    )
    if not collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Colección no encontrada.")
    if collection.is_private and collection.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Colección no encontrada.")
    return collection


def _matches_item_text(item: Item, query_lower: str) -> bool:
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
    return any(query_lower in text.lower() for text in haystacks)


@router.get("/collections/{collection_id}/items", response_model=CollectionItemsResponse)
def list_collection_items(
    collection_id: str,
    q: str = Query(default="", max_length=150),
    status_filter: Literal["owned", "wishlist"] | None = Query(default=None, alias="status"),
    tag: str | None = Query(default=None, max_length=50),
    sort: Literal["newest", "oldest", "title_asc", "year_desc"] = Query(default="newest"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CollectionItemsResponse:
    collection = _get_accessible_collection(collection_id, current_user, db)
    all_items = list(collection.items or [])

    owned_count = sum(1 for item in all_items if item.status == "owned")
    wishlist_count = sum(1 for item in all_items if item.status == "wishlist")

    tag_map: dict[str, str] = {}
    for item in all_items:
        for t in item.tags or []:
            key = t.strip().lower()
            if key and key not in tag_map:
                tag_map[key] = t.strip()
    available_tags = sorted(tag_map.values(), key=lambda s: s.lower())

    q_clean = q.strip().lower()
    tag_clean = tag.strip().lower() if tag else None

    filtered: list[Item] = []
    for item in all_items:
        if status_filter and item.status != status_filter:
            continue
        if tag_clean:
            item_tags_lower = {t.strip().lower() for t in (item.tags or [])}
            if tag_clean not in item_tags_lower:
                continue
        if not _matches_item_text(item, q_clean):
            continue
        filtered.append(item)

    if sort == "newest":
        filtered.sort(key=lambda item: item.created_at, reverse=True)
    elif sort == "oldest":
        filtered.sort(key=lambda item: item.created_at)
    elif sort == "title_asc":
        filtered.sort(key=lambda item: item.title.lower())
    elif sort == "year_desc":
        filtered.sort(key=lambda item: (item.release_year or 0, item.created_at), reverse=True)

    return CollectionItemsResponse(
        items=[ItemRead.model_validate(item) for item in filtered],
        total=len(filtered),
        available_tags=available_tags,
        counts=ItemCounts(
            total=len(all_items),
            owned=owned_count,
            wishlist=wishlist_count,
        ),
    )


@router.post(
    "/collections/{collection_id}/items",
    response_model=ItemRead,
    status_code=status.HTTP_201_CREATED,
)
def create_item(
    collection_id: str,
    payload: ItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ItemRead:
    collection = db.get(Collection, collection_id)
    if not collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Colección no encontrada.")
    if collection.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para agregar ítems a esta colección.",
        )

    item = Item(
        collection_id=collection.id,
        title=payload.title,
        status=payload.status,
        creator=payload.creator.strip() if payload.creator else None,
        brand=payload.brand.strip() if payload.brand else None,
        model_or_edition=payload.model_or_edition.strip() if payload.model_or_edition else None,
        release_year=payload.release_year,
        condition=payload.condition.strip() if payload.condition else None,
        tags=payload.tags,
        extra_attributes=payload.extra_attributes,
        notes=payload.notes.strip() if payload.notes else None,
        image_url=payload.image_url.strip() if payload.image_url else None,
        image_source=payload.image_source if payload.image_url else "none",
        acquired_at=payload.acquired_at,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return ItemRead.model_validate(item)


@router.get("/items/{item_id}", response_model=ItemRead)
def get_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ItemRead:
    item = db.scalar(
        select(Item)
        .where(Item.id == item_id)
        .options(selectinload(Item.collection))
    )
    if not item or not item.collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ítem no encontrado.")
    if item.collection.is_private and item.collection.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ítem no encontrado.")
    return ItemRead.model_validate(item)


@router.patch("/items/{item_id}", response_model=ItemRead)
def update_item(
    item_id: str,
    payload: ItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ItemRead:
    item = db.scalar(
        select(Item)
        .where(Item.id == item_id)
        .options(selectinload(Item.collection))
    )
    if not item or not item.collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ítem no encontrado.")
    if item.collection.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para editar este ítem.",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if isinstance(value, str) and field in {
            "creator",
            "brand",
            "model_or_edition",
            "condition",
            "notes",
            "image_url",
        }:
            setattr(item, field, value.strip() or None)
        else:
            setattr(item, field, value)

    if not item.image_url:
        item.image_source = "none"

    db.add(item)
    db.commit()
    db.refresh(item)
    return ItemRead.model_validate(item)


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    item = db.scalar(
        select(Item)
        .where(Item.id == item_id)
        .options(selectinload(Item.collection))
    )
    if not item or not item.collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ítem no encontrado.")
    if item.collection.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar este ítem.",
        )

    db.delete(item)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
