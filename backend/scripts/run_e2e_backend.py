"""Isolated FastAPI backend launcher for Playwright E2E tests.

Creates a fresh SQLite database and temporary upload directory under
`backend/.e2e_tmp/` so development data is never modified.
"""

from pathlib import Path
import os
import shutil
import sys

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

E2E_DIR = BACKEND_ROOT / ".e2e_tmp"
DB_FILE = E2E_DIR / "e2e.db"
UPLOAD_DIR = E2E_DIR / "uploads"

PORT = int(os.getenv("E2E_BACKEND_PORT", "8001"))
FRONTEND_PORT = int(os.getenv("E2E_FRONTEND_PORT", "3001"))


def prepare_environment() -> None:
    if E2E_DIR.exists():
        shutil.rmtree(E2E_DIR, ignore_errors=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    os.environ["ENVIRONMENT"] = "test"
    os.environ["DATABASE_URL"] = f"sqlite:///{DB_FILE.as_posix()}"
    os.environ["UPLOAD_DIR"] = str(UPLOAD_DIR)
    os.environ["COOKIE_SECURE"] = "false"
    os.environ["JWT_SECRET_KEY"] = "e2e-test-secret-key-at-least-32-bytes-long"
    os.environ["CORS_ORIGINS"] = (
        f"http://127.0.0.1:{FRONTEND_PORT},http://localhost:{FRONTEND_PORT}"
    )
    os.environ.pop("BLOB_READ_WRITE_TOKEN", None)
    os.environ.pop("VERCEL", None)


def main() -> None:
    prepare_environment()

    import uvicorn
    from app.db.base import Base
    from app.db.session import engine

    # Ensure all models are imported so metadata is complete
    import app.models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=PORT,
        log_level="warning",
    )


if __name__ == "__main__":
    main()
