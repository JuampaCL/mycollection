from functools import lru_cache
import os
from pathlib import Path
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]
DEFAULT_UPLOAD_DIR = BASE_DIR / "uploads"


def normalize_database_url(raw_url: str | None) -> str:
    """Normalize PostgreSQL URLs to use psycopg v3 driver and default to local SQLite."""
    if not raw_url:
        return f"sqlite:///{(BASE_DIR / 'mycollect.db').as_posix()}"
    cleaned = raw_url.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    return cleaned


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "MyCollect API"
    API_V1_PREFIX: str = "/api/v1"
    ENVIRONMENT: Literal["development", "production", "test"] = "development"

    DATABASE_URL: str | None = None
    POSTGRES_URL: str | None = None

    JWT_SECRET_KEY: str = "dev-only-insecure-secret-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 24 * 7

    COOKIE_NAME: str = "mycollect_token"
    COOKIE_SECURE: bool | None = None
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"

    CORS_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    UPLOAD_DIR: str = str(DEFAULT_UPLOAD_DIR)
    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024
    BLOB_READ_WRITE_TOKEN: str | None = None

    BRAVE_SEARCH_API_KEY: str | None = None
    SERPER_API_KEY: str | None = None

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> list[str]:
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                import json

                return [str(x).strip() for x in json.loads(raw) if str(x).strip()]
            return [item.strip() for item in raw.split(",") if item.strip()]
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        return ["http://localhost:3000", "http://127.0.0.1:3000"]

    @property
    def is_vercel(self) -> bool:
        return os.getenv("VERCEL") == "1"

    @property
    def effective_database_url(self) -> str:
        return normalize_database_url(self.DATABASE_URL or self.POSTGRES_URL)

    @property
    def is_sqlite(self) -> bool:
        return self.effective_database_url.startswith("sqlite")

    @property
    def cookie_secure_flag(self) -> bool:
        if self.COOKIE_SECURE is not None:
            return self.COOKIE_SECURE
        return self.is_vercel or self.ENVIRONMENT == "production"

    @property
    def upload_path(self) -> Path:
        if self.is_vercel:
            return Path("/tmp/mycollect_uploads")
        return Path(self.UPLOAD_DIR)


@lru_cache
def get_settings() -> Settings:
    return Settings()
