from datetime import timedelta

import jwt
import pytest

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_hash_and_verify_password():
    hashed = hash_password("MySecretPass123!")
    assert hashed != "MySecretPass123!"
    assert hashed.startswith("$2")
    assert verify_password("MySecretPass123!", hashed) is True
    assert verify_password("WrongPassword", hashed) is False


def test_hash_password_uses_unique_salt():
    h1 = hash_password("SamePassword!")
    h2 = hash_password("SamePassword!")
    assert h1 != h2
    assert verify_password("SamePassword!", h1) is True
    assert verify_password("SamePassword!", h2) is True


def test_verify_password_handles_malformed_hash_gracefully():
    assert verify_password("anything", "not-a-valid-bcrypt-hash") is False
    assert verify_password("anything", "") is False


def test_create_and_decode_access_token_roundtrip(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("JWT_SECRET_KEY", "unit-test-secret-key-at-least-32-bytes")
    get_settings.cache_clear()
    try:
        token = create_access_token("user-123", expires_delta=timedelta(minutes=30))
        payload = decode_access_token(token)
        assert payload["sub"] == "user-123"
        assert "iat" in payload
        assert "exp" in payload
        assert payload["exp"] - payload["iat"] == 1800
    finally:
        get_settings.cache_clear()


def test_decode_access_token_rejects_expired_token(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("JWT_SECRET_KEY", "unit-test-secret-key-at-least-32-bytes")
    get_settings.cache_clear()
    try:
        token = create_access_token("user-expired", expires_delta=timedelta(seconds=-10))
        with pytest.raises(jwt.ExpiredSignatureError):
            decode_access_token(token)
    finally:
        get_settings.cache_clear()


def test_decode_access_token_rejects_wrong_secret(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("JWT_SECRET_KEY", "first-secret-key-at-least-32-bytes-long")
    get_settings.cache_clear()
    try:
        token = create_access_token("user-1")
        monkeypatch.setenv("JWT_SECRET_KEY", "second-secret-key-at-least-32-bytes-long")
        get_settings.cache_clear()
        with pytest.raises(jwt.InvalidSignatureError):
            decode_access_token(token)
    finally:
        get_settings.cache_clear()
