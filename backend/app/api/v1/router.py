from fastapi import APIRouter

from app.api.v1.endpoints import auth, collections, health, items, media, users

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(collections.router)
api_router.include_router(items.router)
api_router.include_router(media.router)
