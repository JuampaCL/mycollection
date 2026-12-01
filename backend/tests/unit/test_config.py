from pathlib import Path

import pytest

from app.core.config import BASE_DIR, Settings, normalize_database_url


def test_normalize_database_url_defaults_to_local_sqlite():
    url = normalize_database_url(None)
    assert url == f"sqlite:///{(BASE_DIR / 'mycollect.db').as_posix()}"
    assert normalize_database_url("") == url


def test_normalize_database_url_converts_postgres_schemes():
    assert (
        normalize_database_url("postgres://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert (
        normalize_database_url("  postgresql://user:pass@host:5432/db  ")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert (
        normalize_database_url("postgresql+psycopg://user:pass@host/db")
        == "postgresql+psycopg://user:pass@host/db"
    )
    assert normalize_database_url("sqlite:///tmp/test.db") == "sqlite:///tmp/test.db"


def test_parse_cors_origins_variants():
    assert Settings.parse_cors_origins("http://a.com, https://b.com ") == [
        "http://a.com",
        "https://b.com",
    ]
    assert Settings.parse_cors_origins('["http://a.com", "https://b.com"]') == [
        "http://a.com",
        "https://b.com",
    ]
    assert Settings.parse_cors_origins("   ") == []
    assert Settings.parse_cors_origins(["http://a.com", "  "]) == ["http://a.com"]


def test_settings_properties_for_environment_and_vercel(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("VERCEL", raising=False)
    dev_settings = Settings(
        _env_file=None,
        ENVIRONMENT="development",
        COOKIE_SECURE=None,
        DATABASE_URL="sqlite:///custom.db",
        UPLOAD_DIR="custom_uploads",
    )
    assert dev_settings.is_sqlite is True
    assert dev_settings.cookie_secure_flag is False
    assert dev_settings.upload_path == Path("custom_uploads")

    prod_settings = Settings(
        _env_file=None,
        ENVIRONMENT="production",
        COOKIE_SECURE=None,
        POSTGRES_URL="postgres://u:p@h/db",
    )
    assert prod_settings.is_sqlite is False
    assert prod_settings.effective_database_url == "postgresql+psycopg://u:p@h/db"
    assert prod_settings.cookie_secure_flag is True

    explicit_false = Settings(_env_file=None, ENVIRONMENT="production", COOKIE_SECURE=False)
    assert explicit_false.cookie_secure_flag is False

    monkeypatch.setenv("VERCEL", "1")
    vercel_settings = Settings(_env_file=None, ENVIRONMENT="development", COOKIE_SECURE=None)
    assert vercel_settings.is_vercel is True
    assert vercel_settings.cookie_secure_flag is True
    assert vercel_settings.upload_path == Path("/tmp/mycollect_uploads")
