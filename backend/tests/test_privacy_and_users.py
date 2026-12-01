from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_unauthenticated_requests_rejected(client: TestClient):
    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v1/users").status_code == 401
    assert client.get("/api/v1/users/alguien").status_code == 401
    assert client.get("/api/v1/users/alguien/items/search?q=dune").status_code == 401
    assert client.get("/api/v1/collections/mine").status_code == 401
    assert client.get("/api/v1/collections/some-id").status_code == 401
    assert client.get("/api/v1/media/search-images?q=dune").status_code == 401
    assert client.get("/api/v1/media/files/test.png").status_code == 401


def test_private_collections_hidden_and_gift_search_works(test_env):
    app, _, _ = test_env

    with TestClient(app) as client_a, TestClient(app) as client_b:
        register_user(client_a, "alice@example.com", "alice", "Alice")
        register_user(client_b, "bob@example.com", "bob", "Bob")

        # Alice creates a visible collection and a private collection
        pub_col = client_a.post(
            "/api/v1/collections",
            json={"name": "Vinilos", "category": "vinyl", "is_private": False},
        ).json()
        priv_col = client_a.post(
            "/api/v1/collections",
            json={"name": "Secreto", "category": "books", "is_private": True},
        ).json()

        # Add owned and wishlist items in visible collection + item in private collection
        owned_item = client_a.post(
            f"/api/v1/collections/{pub_col['id']}/items",
            json={
                "title": "Dark Side of the Moon",
                "status": "owned",
                "creator": "Pink Floyd",
                "tags": ["rock"],
            },
        ).json()
        client_a.post(
            f"/api/v1/collections/{pub_col['id']}/items",
            json={
                "title": "Wish You Were Here",
                "status": "wishlist",
                "creator": "Pink Floyd",
            },
        )
        priv_item = client_a.post(
            f"/api/v1/collections/{priv_col['id']}/items",
            json={"title": "Pink Floyd Secret Book", "status": "owned"},
        ).json()

        # Bob lists users and sees Alice's visible stats only
        users_resp = client_b.get("/api/v1/users?q=alice")
        assert users_resp.status_code == 200
        alice_entry = users_resp.json()[0]
        assert alice_entry["visible_collections_count"] == 1
        assert alice_entry["owned_items_count"] == 1
        assert alice_entry["wishlist_items_count"] == 1

        # Bob views Alice's profile -> private collection is omitted
        profile_resp = client_b.get("/api/v1/users/alice")
        assert profile_resp.status_code == 200
        col_ids = [c["id"] for c in profile_resp.json()["collections"]]
        assert pub_col["id"] in col_ids
        assert priv_col["id"] not in col_ids

        # Bob cannot access Alice's private collection or private item
        assert client_b.get(f"/api/v1/collections/{priv_col['id']}").status_code == 404
        assert client_b.get(f"/api/v1/collections/{priv_col['id']}/items").status_code == 404
        assert client_b.get(f"/api/v1/items/{priv_item['id']}").status_code == 404

        # Bob cannot mutate Alice's visible collection or item
        assert (
            client_b.patch(
                f"/api/v1/collections/{pub_col['id']}", json={"name": "Hack"}
            ).status_code
            == 403
        )
        assert (
            client_b.post(
                f"/api/v1/collections/{pub_col['id']}/items",
                json={"title": "Intruso"},
            ).status_code
            == 403
        )
        assert (
            client_b.patch(
                f"/api/v1/items/{owned_item['id']}", json={"title": "Hack"}
            ).status_code
            == 403
        )
        assert client_b.delete(f"/api/v1/items/{owned_item['id']}").status_code == 403

        # Anti-duplicate gift search returns visible owned & wishlist hits, excluding private
        search_resp = client_b.get("/api/v1/users/alice/items/search?q=Pink+Floyd")
        assert search_resp.status_code == 200
        data = search_resp.json()
        assert data["total"] == 2
        titles = [hit["item"]["title"] for hit in data["results"]]
        assert "Dark Side of the Moon" in titles
        assert "Wish You Were Here" in titles
        assert "Pink Floyd Secret Book" not in titles
        # Owned results sorted before wishlist
        assert data["results"][0]["item"]["status"] == "owned"
        assert data["results"][1]["item"]["status"] == "wishlist"
