from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.api.v1.endpoints.users import _build_collection_read
from app.db.session import get_db
from app.models.collection import Collection
from app.models.user import User
from app.schemas.collection import CollectionCreate, CollectionRead, CollectionUpdate

router = APIRouter(prefix="/collections", tags=["collections"])


@router.get("/mine", response_model=list[CollectionRead])
def list_my_collections(
    category: str | None = Query(default=None, max_length=40),
    q: str = Query(default="", max_length=120),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CollectionRead]:
    stmt = (
        select(Collection)
        .where(Collection.owner_id == current_user.id)
        .options(selectinload(Collection.items))
        .order_by(Collection.updated_at.desc())
    )
    collections = list(db.scalars(stmt).all())

    q_clean = q.strip().lower()
    filtered: list[Collection] = []
    for col in collections:
        if category and col.category != category:
            continue
        if q_clean:
            text_match = (
                q_clean in col.name.lower()
                or (col.description and q_clean in col.description.lower())
                or (col.custom_category_label and q_clean in col.custom_category_label.lower())
            )
            if not text_match:
                continue
        filtered.append(col)

    return [_build_collection_read(col, owner=current_user) for col in filtered]


@router.post("", response_model=CollectionRead, status_code=status.HTTP_201_CREATED)
def create_collection(
    payload: CollectionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CollectionRead:
    collection = Collection(
        owner_id=current_user.id,
        name=payload.name.strip(),
        description=payload.description.strip() if payload.description else None,
        category=payload.category,
        custom_category_label=(
            payload.custom_category_label.strip() if payload.custom_category_label else None
        ),
        cover_image_url=payload.cover_image_url.strip() if payload.cover_image_url else None,
        is_private=payload.is_private,
    )
    db.add(collection)
    db.commit()
    db.refresh(collection)
    collection.items = []
    return _build_collection_read(collection, owner=current_user)


@router.get("/{collection_id}", response_model=CollectionRead)
def get_collection(
    collection_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CollectionRead:
    collection = db.scalar(
        select(Collection)
        .where(Collection.id == collection_id)
        .options(selectinload(Collection.items), selectinload(Collection.owner))
    )
    if not collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Colección no encontrada.")

    if collection.is_private and collection.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Colección no encontrada.")

    return _build_collection_read(collection, owner=collection.owner)


@router.patch("/{collection_id}", response_model=CollectionRead)
def update_collection(
    collection_id: str,
    payload: CollectionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CollectionRead:
    collection = db.scalar(
        select(Collection)
        .where(Collection.id == collection_id)
        .options(selectinload(Collection.items), selectinload(Collection.owner))
    )
    if not collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Colección no encontrada.")

    if collection.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para editar esta colección.",
        )

    if payload.name is not None:
        collection.name = payload.name.strip()
    if payload.description is not None:
        collection.description = payload.description.strip() or None
    if payload.category is not None:
        collection.category = payload.category
    if payload.custom_category_label is not None:
        collection.custom_category_label = payload.custom_category_label.strip() or None
    if payload.cover_image_url is not None:
        collection.cover_image_url = payload.cover_image_url.strip() or None
    if payload.is_private is not None:
        collection.is_private = payload.is_private

    db.add(collection)
    db.commit()
    db.refresh(collection)
    return _build_collection_read(collection, owner=collection.owner)


@router.delete("/{collection_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_collection(
    collection_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    collection = db.get(Collection, collection_id)
    if not collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Colección no encontrada.")

    if collection.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar esta colección.",
        )

    db.delete(collection)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
