from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_collections_items_crud_filtering_and_cascade(client: TestClient):
    register_user(client, "carla@example.com", "carla", "Carla")

    col_resp = client.post(
        "/api/v1/collections",
        json={
            "name": "Biblioteca Fantasía",
            "description": "Novelas en español",
            "category": "books",
            "is_private": False,
        },
    )
    assert col_resp.status_code == 201
    col_id = col_resp.json()["id"]

    # Create 3 items with different tags, years, and statuses
    item1 = client.post(
        f"/api/v1/collections/{col_id}/items",
        json={
            "title": "Dune",
            "status": "owned",
            "creator": "Frank Herbert",
            "brand": "Nova",
            "model_or_edition": "Tapa Dura",
            "release_year": 1965,
            "tags": ["sci-fi", "clásico"],
            "extra_attributes": {"Idioma": "Español", "Páginas": "720"},
        },
    ).json()

    item2 = client.post(
        f"/api/v1/collections/{col_id}/items",
        json={
            "title": "El Nombre del Viento",
            "status": "wishlist",
            "creator": "Patrick Rothfuss",
            "brand": "Plaza & Janés",
            "release_year": 2007,
            "tags": ["fantasía", "saga"],
        },
    ).json()

    client.post(
        f"/api/v1/collections/{col_id}/items",
        json={
            "title": "Fundación",
            "status": "owned",
            "creator": "Isaac Asimov",
            "release_year": 1951,
            "tags": ["sci-fi"],
        },
    )

    assert item1["extra_attributes"]["Idioma"] == "Español"

    # Filter by status=wishlist
    wl = client.get(f"/api/v1/collections/{col_id}/items?status=wishlist").json()
    assert wl["total"] == 1
    assert wl["items"][0]["title"] == "El Nombre del Viento"
    assert wl["counts"] == {"total": 3, "owned": 2, "wishlist": 1}

    # Filter by tag and text query
    tagged = client.get(f"/api/v1/collections/{col_id}/items?tag=sci-fi&sort=year_desc").json()
    assert tagged["total"] == 2
    assert [i["title"] for i in tagged["items"]] == ["Dune", "Fundación"]

    searched = client.get(f"/api/v1/collections/{col_id}/items?q=Rothfuss").json()
    assert searched["total"] == 1
    assert searched["items"][0]["id"] == item2["id"]

    # Mark wishlist item as owned
    updated = client.patch(
        f"/api/v1/items/{item2['id']}",
        json={"status": "owned", "notes": "¡Me lo regalaron!"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "owned"

    # Delete collection cascades items
    del_col = client.delete(f"/api/v1/collections/{col_id}")
    assert del_col.status_code == 204
    assert client.get(f"/api/v1/items/{item1['id']}").status_code == 404
