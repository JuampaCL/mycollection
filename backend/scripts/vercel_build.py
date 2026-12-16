"""Build step for Vercel: apply Alembic migrations before the function goes live.

Vercel runs this after installing dependencies (see ``[tool.vercel.scripts]`` in
``pyproject.toml``). In production the build fails if there is no database URL
or JWT secret, so the app never goes live against an ephemeral SQLite file.
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def main() -> int:
    vercel_env = os.getenv("VERCEL_ENV", "development")
    db_url = os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL")
    is_production = vercel_env == "production"

    if is_production and not os.getenv("JWT_SECRET_KEY"):
        print("ERROR: JWT_SECRET_KEY no está configurada en producción.", file=sys.stderr)
        return 1

    if not db_url:
        if is_production:
            print("ERROR: falta DATABASE_URL / POSTGRES_URL en producción.", file=sys.stderr)
            return 1
        print(f"Sin DATABASE_URL en '{vercel_env}': se omiten las migraciones.")
        return 0

    print(f"Aplicando migraciones Alembic ({vercel_env})...")
    result = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=BACKEND_DIR,
        check=False,
    )
    return result.returncode


if __name__ == "__main__":
    sys.exit(main())
