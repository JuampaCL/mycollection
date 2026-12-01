from datetime import timedelta

from fastapi.testclient import TestClient

from app.core.security import create_access_token
from tests.conftest import register_user


def test_auth_edge_cases_tokens_and_profile_conflicts(test_env):
    app, _, _ = test_env

    with TestClient(app) as client_a, TestClient(app) as client_b:
        register_user(client_a, "u1@example.com", "user_one", "User One", "Pass1234!")
        register_user(client_b, "u2@example.com", "user_two", "User Two", "Pass1234!")

        # Expired token rejected
        expired_token = create_access_token("any-id", expires_delta=timedelta(seconds=-5))
        assert (
            client_a.get(
                "/api/v1/auth/me",
                headers={"Authorization": f"Bearer {expired_token}"},
            ).status_code
            == 401
        )

        # Malformed token rejected
        assert (
            client_a.get(
                "/api/v1/auth/me",
                headers={"Authorization": "Bearer not-a-jwt"},
            ).status_code
            == 401
        )

        # Token referencing non-existent user rejected
        ghost_token = create_access_token("00000000-0000-0000-0000-000000000000")
        assert (
            client_a.get(
                "/api/v1/auth/me",
                headers={"Authorization": f"Bearer {ghost_token}"},
            ).status_code
            == 401
        )

        # Updating username to an already taken one returns 409
        conflict = client_a.patch("/api/v1/auth/me", json={"username": "user_two"})
        assert conflict.status_code == 409

        # Wrong current password returns 400
        bad_pw = client_a.post(
            "/api/v1/auth/change-password",
            json={"current_password": "WrongPassword", "new_password": "NewPassword123!"},
        )
        assert bad_pw.status_code == 400


def test_collections_and_items_sorting_filtering_and_permissions(test_env):
    app, _, _ = test_env

    with TestClient(app) as owner, TestClient(app) as visitor:
        register_user(owner, "owner@example.com", "owner_u", "Owner")
        register_user(visitor, "visitor@example.com", "visitor_u", "Visitor")

        col_vinyl = owner.post(
            "/api/v1/collections",
            json={"name": "Vinilos Clásicos", "category": "vinyl", "description": "Rock 70s"},
        ).json()
        col_other = owner.post(
            "/api/v1/collections",
            json={
                "name": "Tazas del Mundo",
                "category": "other",
                "custom_category_label": "Cerámica",
                "is_private": True,
            },
        ).json()

        # Filter /collections/mine by category and q (including custom_category_label)
        assert len(owner.get("/api/v1/collections/mine?category=vinyl").json()) == 1
        by_custom = owner.get("/api/v1/collections/mine?q=cerámica").json()
        assert len(by_custom) == 1
        assert by_custom[0]["id"] == col_other["id"]

        # Create items to test sorting & clearing image_url
        item_z = owner.post(
            f"/api/v1/collections/{col_vinyl['id']}/items",
            json={
                "title": "Zooropa",
                "release_year": 1993,
                "tags": ["Rock", "90s"],
                "image_url": "https://example.com/z.jpg",
                "image_source": "url",
            },
        ).json()
        owner.post(
            f"/api/v1/collections/{col_vinyl['id']}/items",
            json={
                "title": "Abbey Road",
                "release_year": 1969,
                "tags": ["rock", "60s"],
            },
        )
        assert item_z["image_source"] == "url"

        # Clearing image_url resets image_source to "none"
        cleared = owner.patch(f"/api/v1/items/{item_z['id']}", json={"image_url": ""}).json()
        assert cleared["image_url"] is None
        assert cleared["image_source"] == "none"

        # Sort title_asc & oldest & available_tags deduplication
        asc_resp = owner.get(f"/api/v1/collections/{col_vinyl['id']}/items?sort=title_asc").json()
        assert [i["title"] for i in asc_resp["items"]] == ["Abbey Road", "Zooropa"]
        assert asc_resp["available_tags"] == ["60s", "90s", "Rock"]

        oldest_resp = owner.get(f"/api/v1/collections/{col_vinyl['id']}/items?sort=oldest").json()
        assert oldest_resp["items"][0]["title"] == "Zooropa"

        # Owner can see own private collection in profile & search
        self_profile = owner.get("/api/v1/users/owner_u").json()
        assert self_profile["is_self"] is True
        assert len(self_profile["collections"]) == 2

        # Unknown user returns 404
        assert visitor.get("/api/v1/users/no_existe").status_code == 404
        assert visitor.get("/api/v1/users/no_existe/items/search?q=x").status_code == 404

        # Visitor cannot delete owner's collection -> 403
        assert visitor.delete(f"/api/v1/collections/{col_vinyl['id']}").status_code == 403

        # Unknown collection/item returns 404
        assert owner.get("/api/v1/collections/missing-id").status_code == 404
        assert owner.delete("/api/v1/collections/missing-id").status_code == 404
        assert owner.get("/api/v1/items/missing-id").status_code == 404
        assert owner.patch("/api/v1/items/missing-id", json={"title": "X"}).status_code == 404
        assert owner.delete("/api/v1/items/missing-id").status_code == 404
