from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)) -> dict[str, str]:
    settings = get_settings()
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Error de conexión a DB: {exc}") from exc

    return {
        "status": "ok",
        "database": "sqlite" if settings.is_sqlite else "postgresql",
        "storage": "vercel_blob" if settings.BLOB_READ_WRITE_TOKEN else "local",
    }
