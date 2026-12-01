from pydantic import ValidationError
import pytest

from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    UserMeUpdate,
    normalize_username,
)
from app.schemas.collection import CollectionCreate
from app.schemas.item import ItemCreate, ItemUpdate


def test_normalize_username_strips_at_and_lowercases():
    assert normalize_username("  @Juan_Perez-1.2  ") == "juan_perez-1.2"


@pytest.mark.parametrize("bad_username", ["ab", "user name", "user$name", "a" * 31, "@@@"])
def test_normalize_username_rejects_invalid_values(bad_username: str):
    with pytest.raises(ValueError):
        normalize_username(bad_username)


def test_register_request_normalizes_fields():
    req = RegisterRequest(
        email="  User@Example.COM ",
        username="@Sofia_99",
        display_name="  Sofía López  ",
        password="Password123",
    )
    assert req.email == "user@example.com"
    assert req.username == "sofia_99"
    assert req.display_name == "Sofía López"


def test_register_request_rejects_blank_display_name_and_short_password():
    with pytest.raises(ValidationError):
        RegisterRequest(
            email="a@example.com",
            username="validuser",
            display_name="   a ",
            password="Password123",
        )
    with pytest.raises(ValidationError):
        RegisterRequest(
            email="a@example.com",
            username="validuser",
            display_name="Valid Name",
            password="123",
        )


def test_login_request_cleans_identifier():
    req = LoginRequest(identifier="  @UserName  ", password="secret")
    assert req.identifier == "username"


def test_user_me_update_allows_none_and_validates_present_fields():
    empty = UserMeUpdate()
    assert empty.username is None
    assert empty.display_name is None

    updated = UserMeUpdate(username="@New_User", display_name="  Nuevo Nombre  ")
    assert updated.username == "new_user"
    assert updated.display_name == "Nuevo Nombre"

    with pytest.raises(ValidationError):
        UserMeUpdate(display_name="   x")


def test_item_create_cleans_title_and_deduplicates_tags():
    long_tag = "a" * 60
    many_tags = [f"tag-{i}" for i in range(25)]
    item = ItemCreate(
        title="  Clics Modernos  ",
        tags=["  Rock ", "rock", "", "   ", long_tag, *many_tags],
        release_year=1983,
    )
    assert item.title == "Clics Modernos"
    assert len(item.tags) == 20
    assert item.tags[0] == "Rock"
    assert item.tags[1] == "a" * 40


def test_item_create_and_update_reject_invalid_title_or_year():
    with pytest.raises(ValidationError):
        ItemCreate(title="    ")

    with pytest.raises(ValidationError):
        ItemCreate(title="Old", release_year=1799)

    with pytest.raises(ValidationError):
        ItemCreate(title="Future", release_year=2101)

    with pytest.raises(ValidationError):
        ItemUpdate(title="   ")

    upd = ItemUpdate(tags=["Sci-Fi", "sci-fi", " Classic "])
    assert upd.tags == ["Sci-Fi", "Classic"]


def test_collection_create_validates_category():
    col = CollectionCreate(name="Mi colección", category="vinyl")
    assert col.category == "vinyl"
    assert col.is_private is False

    with pytest.raises(ValidationError):
        CollectionCreate(name="Inválida", category="not_a_category")  # type: ignore[arg-type]
