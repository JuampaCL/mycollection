"""Optional manual script to populate demo users, collections, and items."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select  # noqa: E402

from app.core.security import hash_password  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import get_engine, get_session_factory  # noqa: E402
from app.models import Collection, Item, User  # noqa: E402


def seed() -> None:
    engine = get_engine()
    Base.metadata.create_all(bind=engine)
    db = get_session_factory()()

    try:
        if db.scalar(select(User).where(User.username == "sofia")):
            print("Demo data already exists.")
            return

        sofia = User(
            email="sofia@mycollect.demo",
            username="sofia",
            display_name="Sofía Méndez",
            bio="Colecciono vinilos de rock argentino, novelas de ciencia ficción y juegos de mesa.",
            password_hash=hash_password("Demo1234!"),
        )
        martin = User(
            email="martin@mycollect.demo",
            username="martin",
            display_name="Martín Ríos",
            bio="Fanático de Nintendo retro, cómics clásicos y álbumes de figuritas.",
            password_hash=hash_password("Demo1234!"),
        )
        db.add_all([sofia, martin])
        db.flush()

        vinyl_col = Collection(
            owner_id=sofia.id,
            name="Vinilos Imprescindibles",
            description="Ediciones en vinilo LP que ya tengo en la bandeja o estoy buscando.",
            category="vinyl",
            is_private=False,
        )
        books_col = Collection(
            owner_id=sofia.id,
            name="Biblioteca Sci-Fi & Fantasía",
            description="Novelas en papel; prefiero ediciones en tapa dura o Minotauro.",
            category="books",
            is_private=False,
        )
        private_col = Collection(
            owner_id=sofia.id,
            name="Notas Privadas de Compras",
            description="Lista privada que nadie más puede ver.",
            category="other",
            custom_category_label="Privado",
            is_private=True,
        )
        games_col = Collection(
            owner_id=martin.id,
            name="Juegos Nintendo Switch",
            description="Cartuchos físicos en caja.",
            category="video_games",
            is_private=False,
        )
        db.add_all([vinyl_col, books_col, private_col, games_col])
        db.flush()

        items = [
            Item(
                collection_id=vinyl_col.id,
                title="Clics Modernos",
                status="owned",
                creator="Charly García",
                brand="SG Discos",
                model_or_edition="Reedición Vinilo 180g",
                release_year=1983,
                condition="near_mint",
                tags=["rock nacional", "clásico", "180g"],
                extra_attributes={"RPM": "33 RPM", "Color": "Negro"},
                notes="Ya lo tengo en edición 2022, ¡no regalar!",
            ),
            Item(
                collection_id=vinyl_col.id,
                title="The Dark Side of the Moon",
                status="owned",
                creator="Pink Floyd",
                brand="Harvest / Parlophone",
                model_or_edition="50th Anniversary LP",
                release_year=1973,
                condition="mint",
                tags=["rock progresivo", "clásico"],
                extra_attributes={"RPM": "33 RPM"},
            ),
            Item(
                collection_id=vinyl_col.id,
                title="Artaud",
                status="wishlist",
                creator="Pescado Rabioso",
                brand="Talent / Sony",
                model_or_edition="Edición desplegable octogonal",
                release_year=1973,
                tags=["rock nacional", "wishlist"],
                notes="Cualquier reedición oficial en vinilo me encanta.",
            ),
            Item(
                collection_id=books_col.id,
                title="Dune",
                status="owned",
                creator="Frank Herbert",
                brand="Debolsillo / Nova",
                model_or_edition="Tapa dura ilustrada",
                release_year=1965,
                condition="near_mint",
                tags=["sci-fi", "saga"],
                extra_attributes={"Idioma": "Español", "Formato": "Tapa dura"},
            ),
            Item(
                collection_id=books_col.id,
                title="El Problema de los Tres Cuerpos",
                status="wishlist",
                creator="Cixin Liu",
                brand="Nova",
                model_or_edition="Edición rústica con solapas",
                release_year=2008,
                tags=["sci-fi", "trilogía"],
            ),
            Item(
                collection_id=private_col.id,
                title="Regalo sorpresa secreto",
                status="owned",
                notes="No debe aparecer en búsquedas de terceros.",
            ),
            Item(
                collection_id=games_col.id,
                title="The Legend of Zelda: Tears of the Kingdom",
                status="owned",
                creator="Nintendo",
                brand="Nintendo Switch",
                model_or_edition="Edición Estándar Física",
                release_year=2023,
                condition="mint",
                tags=["zelda", "aventura", "CIB"],
            ),
            Item(
                collection_id=games_col.id,
                title="Metroid Prime Remastered",
                status="wishlist",
                creator="Retro Studios",
                brand="Nintendo Switch",
                model_or_edition="Edición Física",
                release_year=2023,
                tags=["metroid", "acción"],
            ),
        ]
        db.add_all(items)
        db.commit()
        print("Demo seed completed successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
