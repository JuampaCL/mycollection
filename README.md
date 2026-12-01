# MyCollect — Colecciones Personales y Lista Anti-Regalos Repetidos

**MyCollect** te permite registrar tus colecciones personales (vinilos, libros, CDs, figuritas, videojuegos, juegos de mesa, cómics, figuras, películas y más) diferenciando lo que **ya tienes** de lo que **quieres recibir (Wishlist)**, para que otros usuarios registrados puedan consultarlo y evitar regalos repetidos.

📖 Ver la especificación completa de arquitectura, modelo de datos, contratos de API y despliegue en [docs/SPEC.md](docs/SPEC.md).

---

## Stack Tecnológico

- **Frontend (`frontend/`)**: Next.js (App Router), TypeScript, Tailwind CSS, Lucide Icons.
- **Backend (`backend/`)**: FastAPI, Python 3.11/3.12, SQLAlchemy 2.0, Alembic, PyJWT, bcrypt, httpx.
- **Base de Datos**: PostgreSQL (Vercel Postgres / Neon en producción) y SQLite automático en desarrollo local.
- **Almacenamiento de Imágenes**: Vercel Blob en producción / carpeta local `backend/uploads/` en desarrollo + búsqueda automática de imágenes por marca, modelo, autor/artista, tipo y nombre.

---

## Requisitos Previos

- **Node.js** >= 20 y `npm`
- **Python** >= 3.11 y [`uv`](https://docs.astral.sh/uv/)

---

## Puesta en Marcha en Desarrollo Local

### 1. Backend (FastAPI)

```bash
cd backend
uv sync --python 3.12
# (Opcional) Copiar variables de entorno si quieres personalizarlas
# cp .env.example .env

# Ejecutar migraciones iniciales (crea mycollect.db en SQLite por defecto)
uv run alembic upgrade head

# (Opcional) Cargar usuarios, colecciones e ítems de ejemplo
uv run python scripts/seed_demo.py

# Iniciar servidor API en http://127.0.0.1:8000
uv run uvicorn app.main:app --reload --port 8000
```

> Nota en Windows PowerShell: si la política de ejecución bloquea scripts `.ps1`, usa `npm.cmd` y `npx.cmd` para comandos de Node.

### 2. Frontend (Next.js)

En otra terminal:

```bash
cd frontend
npm.cmd install
npm.cmd run dev
```

Abre [http://localhost:3000](http://localhost:3000).

El frontend ya incluye un proxy configurado en `frontend/next.config.ts` para reenviar `/api/v1/*` hacia `http://127.0.0.1:8000/api/v1/*` (configurable mediante `BACKEND_URL`).

---

## Verificación y Tests

### Tests del Backend (`pytest`)

```bash
cd backend
uv run pytest -v
```

### Lint y Build de Producción del Frontend

```bash
cd frontend
npm.cmd run lint
npm.cmd run build
```

---

## Credenciales de Demo (si ejecutaste `scripts/seed_demo.py`)

- **Usuario 1**: `sofia@mycollect.demo` / `Demo1234!` (`@sofia`)
- **Usuario 2**: `martin@mycollect.demo` / `Demo1234!` (`@martin`)
