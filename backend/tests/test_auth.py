from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_register_login_me_and_logout(client: TestClient):
    reg = register_user(client, "ana@example.com", "Ana_1", "Ana Gómez", "Password123!")
    assert reg["user"]["username"] == "ana_1"
    assert reg["user"]["email"] == "ana@example.com"
    assert reg["access_token"]

    # Cookie HttpOnly should authenticate /me automatically
    me_resp = client.get("/api/v1/auth/me")
    assert me_resp.status_code == 200
    assert me_resp.json()["username"] == "ana_1"

    # Duplicate email and username rejected
    dup_email = client.post(
        "/api/v1/auth/register",
        json={
            "email": "ANA@example.com",
            "username": "otra_ana",
            "display_name": "Otra",
            "password": "Password123!",
        },
    )
    assert dup_email.status_code == 409

    dup_user = client.post(
        "/api/v1/auth/register",
        json={
            "email": "otra@example.com",
            "username": "ana_1",
            "display_name": "Otra",
            "password": "Password123!",
        },
    )
    assert dup_user.status_code == 409

    # Logout clears cookie
    logout_resp = client.post("/api/v1/auth/logout")
    assert logout_resp.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401

    # Login by username and Bearer token works
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"identifier": "@ana_1", "password": "Password123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]

    # Update profile and change password
    patch_resp = client.patch(
        "/api/v1/auth/me",
        json={"display_name": "Ana M. Gómez", "bio": "Colecciono vinilos"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["display_name"] == "Ana M. Gómez"
    assert patch_resp.json()["bio"] == "Colecciono vinilos"

    ch_resp = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "Password123!", "new_password": "NewPassword99!"},
    )
    assert ch_resp.status_code == 200

    # Old password fails, new password works
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"identifier": "ana@example.com", "password": "Password123!"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"identifier": "ana@example.com", "password": "NewPassword99!"},
        ).status_code
        == 200
    )
