# Especificación Técnica y Funcional — MyCollect

**MyCollect** es una aplicación web diseñada para que distintas personas organicen sus colecciones personales (vinilos, libros, CDs, figuritas, videojuegos, juegos de mesa, cómics, figuras, películas y categorías libres) y las compartan dentro de la plataforma para evitar regalos repetidos y descubrir qué artículos ya tienen o desean recibir (*Wishlist*).

---

## 1. Visión y Objetivo Principal

- **Problema que resuelve**: Quienes coleccionan objetos suelen recibir regalos duplicados o ediciones equivocadas porque amigos y familiares no saben exactamente qué tienen ya en su estantería.
- **Solución**: Cada usuario registrado administra sus propias colecciones e ítems indicando si **ya lo tiene (`owned`)** o si **lo quiere (`wishlist`)**. Otros usuarios registrados pueden buscar a esa persona, consultar sus colecciones visibles y verificar al instante mediante un buscador dedicado (**"¿Ya lo tiene?"**) si un posible regalo ya está en su poder o en su lista de deseos.

---

## 2. Decisiones de Diseño y Arquitectura

| Área | Decisión tomada | Justificación |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router) + TypeScript + Tailwind CSS | SSR/CSR moderno, enrutamiento por archivos, proxy same-origin `/api/v1/*` hacia FastAPI y experiencia responsive. |
| **Backend** | FastAPI (Python 3.11/3.12) + SQLAlchemy 2.0 + Alembic | Tipado estricto con Pydantic v2, rendimiento async para búsqueda externa de imágenes, migraciones limpias. |
| **Base de Datos** | PostgreSQL (Vercel Postgres / Neon en producción) y SQLite automático en desarrollo local | Cero fricción para desarrollar en local; escalabilidad y persistencia ACID en producción sin cambiar código ORM. |
| **Autenticación** | Email + contraseña con JWT propio (HS256 vía `PyJWT` + `bcrypt`) | Sin dependencia de proveedores OAuth externos en el MVP. Emisión dual: cookie `HttpOnly` (`SameSite=Lax`) + Bearer token JSON. |
| **Privacidad y Visibilidad** | **Solo visible para usuarios registrados dentro de la app** + bandera `is_private` por colección | Ningún endpoint de usuarios, colecciones, ítems o medios responde a visitantes anónimos (`401`). Las colecciones privadas solo las ve su dueño (`404` para terceros). |
| **Imágenes de Productos** | Subida propia (`Vercel Blob` / local) + **Búsqueda automática de imágenes** + URL externa | Si el usuario no tiene foto propia, el sistema sugiere imágenes buscando por marca, modelo/edición, creador/autor, categoría y título, e importa la elegida de forma segura. |
| **Estructura del Repositorio** | Monorepo separado (`frontend/` + `backend/`) con soporte para Vercel Python Functions | Despliegue económico y desacoplado; permite correr ambos proyectos gratis en Vercel Hobby o mover `backend/` a otro host en el futuro sin refactorizar. |

### Análisis de Costos en Vercel (Plan Hobby vs. Pro)

- **Vercel Hobby ($0/mes, uso personal no comercial)**:
  - Las **Vercel Python Functions** (para desplegar `backend/` con FastAPI con el preset FastAPI de Vercel, entrypoint `app.main:app` en `backend/pyproject.toml`) están **incluidas sin costo ($0)** dentro del plan Hobby.
  - Cuotas mensuales gratuitas del plan Hobby: hasta **1,000,000 invocaciones**, **4 CPU-hours activas**, **360 GB-hours de memoria** y **100 GB de transferencia**. Duración máxima hasta 300s (Fluid Compute) y bundle descomprimido de Python hasta 500 MB.
  - Al superar cuotas en Hobby, el proyecto se pausa hasta el siguiente ciclo en lugar de generar cobros automáticos.
- **Vercel Pro ($20/mes por usuario)**:
  - Requerido únicamente si la app pasa a ser un producto comercial o si se superan las cuotas mensuales del plan Hobby.
- **Almacenamiento e Infraestructura Complementaria**:
  - **PostgreSQL (Neon / Vercel Postgres)**: Plan gratuito suficiente para cientos de usuarios y miles de ítems.
  - **Vercel Blob**: Capa gratuita inicial para imágenes subidas e importadas. En desarrollo local se almacenan automáticamente en `backend/uploads/`.

---

## 3. Diagrama de Arquitectura

```mermaid
flowchart LR
  Browser["Navegador / Usuario"] -->|HTTPS / UI| Next["Next.js App Router (frontend/)"]
  Next -->|Proxy rewrite /api/v1/*| FastAPI["FastAPI API (backend/)"]
  FastAPI -->|SQLAlchemy 2.0| DB[("PostgreSQL (Prod) / SQLite (Local)")]
  FastAPI -->|Subida / Importación| Storage["Vercel Blob (Prod) / uploads local"]
  FastAPI -->|Búsqueda paralela HTTP| Providers["iTunes / Open Library / Google Books / Wikipedia / Wikimedia"]
```

### Flujo Same-Origin Proxy
El frontend expone sus rutas en el mismo origen y configura `rewrites()` en `frontend/next.config.ts` para redirigir `/api/v1/:path*` hacia `BACKEND_URL` (por defecto `http://127.0.0.1:8000`). Esto permite enviar cookies `HttpOnly` de sesión sin fricciones de CORS ni almacenamiento de tokens sensibles en `localStorage`.

---

## 4. Modelo de Datos

Todos los identificadores primarios usan UUID en formato `String(36)` para mantener compatibilidad total entre SQLite y PostgreSQL.

### 4.1 Tabla `users`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `String(36)` | PK | UUID del usuario |
| `email` | `String(255)` | Unique, Not Null, Index | Correo electrónico normalizado en minúsculas |
| `username` | `String(40)` | Unique, Not Null, Index | Identificador legible (`^[a-z0-9_.-]{3,30}$`) |
| `display_name` | `String(100)` | Not Null | Nombre visible en perfiles |
| `bio` | `Text` | Nullable | Descripción o gustos personales (útil para regalos) |
| `avatar_url` | `String(1024)` | Nullable | Foto de perfil |
| `password_hash` | `String(255)` | Not Null | Hash seguro generado con `bcrypt` |
| `created_at` | `DateTime(tz)` | Not Null | Fecha de creación UTC |
| `updated_at` | `DateTime(tz)` | Not Null | Última actualización UTC |

### 4.2 Tabla `collections`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `String(36)` | PK | UUID de la colección |
| `owner_id` | `String(36)` | FK -> `users.id` (CASCADE), Index | Dueño de la colección |
| `name` | `String(120)` | Not Null | Nombre de la colección (ej. "Vinilos Rock 70s") |
| `description` | `Text` | Nullable | Descripción general |
| `category` | `String(40)` | Not Null, default `"other"` | Categoría (`vinyl`, `books`, `cds`, `stickers`, `video_games`, `board_games`, `comics`, `figures`, `movies`, `other`) |
| `custom_category_label` | `String(80)` | Nullable | Etiqueta libre cuando `category = "other"` |
| `cover_image_url` | `String(1024)` | Nullable | Imagen de portada |
| `is_private` | `Boolean` | Not Null, default `False`, Index | Si es `True`, solo el dueño puede verla o buscar en ella |
| `created_at` | `DateTime(tz)` | Not Null | Fecha de creación UTC |
| `updated_at` | `DateTime(tz)` | Not Null | Última actualización UTC |

### 4.3 Tabla `items`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `String(36)` | PK | UUID del coleccionable |
| `collection_id` | `String(36)` | FK -> `collections.id` (CASCADE), Index | Colección padre |
| `title` | `String(200)` | Not Null, Index | Título o nombre principal del ítem |
| `status` | `String(20)` | Not Null, default `"owned"`, Index | `"owned"` (Lo tengo) o `"wishlist"` (Lo quiero) |
| `creator` | `String(160)` | Nullable | Artista, autor, estudio, desarrollador o editorial |
| `brand` | `String(120)` | Nullable | Marca, sello discográfico, fabricante o editorial |
| `model_or_edition` | `String(160)` | Nullable | Modelo, edición, plataforma, ISBN, número o SKU |
| `release_year` | `Integer` | Nullable | Año de lanzamiento o edición |
| `condition` | `String(40)` | Nullable | Estado físico (`mint`, `near_mint`, `good`, `fair`, `sealed`, etc.) |
| `tags` | `JSON` | Not Null, default `[]` | Lista de etiquetas para filtrar |
| `extra_attributes` | `JSON` | Not Null, default `{}` | Metadatos flexibles específicos por categoría (ej. formato RPM, páginas, idioma, escala) |
| `notes` | `Text` | Nullable | Notas personales (ej. "Tengo la edición japonesa, no regalar estándar") |
| `image_url` | `String(1024)` | Nullable | URL de imagen subida, importada o externa |
| `image_source` | `String(20)` | Not Null, default `"none"` | `"upload"`, `"search"`, `"url"` o `"none"` |
| `acquired_at` | `Date` | Nullable | Fecha de adquisición aproximada |
| `created_at` | `DateTime(tz)` | Not Null | Fecha de creación UTC |
| `updated_at` | `DateTime(tz)` | Not Null | Última actualización UTC |

---

## 5. Categorías y Metadatos Dinámicos

El sistema provee categorías predefinidas con campos adaptados en UI que nutren tanto la ficha del ítem como la búsqueda automática de imágenes:

1. **Vinilos (`vinyl`)**: Artista/Banda (`creator`), Sello discográfico (`brand`), Edición/Prensado (`model_or_edition`), extras: velocidad RPM, color/gramaje, catálogo.
2. **Libros (`books`)**: Autor (`creator`), Editorial (`brand`), Edición/ISBN (`model_or_edition`), extras: idioma, tapa dura/blanda, tomo.
3. **CDs (`cds`)**: Artista/Banda (`creator`), Sello (`brand`), Edición (`model_or_edition`), extras: cantidad de discos, digipak/jewel case.
4. **Figuritas / Cromos (`stickers`)**: Álbum/Colección (`creator`), Editorial/Marca (`brand`), Número/Variante (`model_or_edition`), extras: brillante/común, estado pegada/suelta.
5. **Videojuegos (`video_games`)**: Estudio/Publisher (`creator`), Plataforma/Marca (`brand`), Edición (`model_or_edition`), extras: formato físico/digital, región, completo en caja (CIB).
6. **Juegos de Mesa (`board_games`)**: Diseñador (`creator`), Editorial (`brand`), Edición/Expansión (`model_or_edition`), extras: jugadores, idioma.
7. **Cómics y Manga (`comics`)**: Guionista/Dibujante (`creator`), Editorial (`brand`), Tomo/Número (`model_or_edition`), extras: idioma, formato.
8. **Figuras y Coleccionables (`figures`)**: Personaje/Franquicia (`creator`), Marca/Fabricante (`brand`), Modelo/Escala (`model_or_edition`), extras: altura, con caja original.
9. **Películas y Series (`movies`)**: Director/Franquicia (`creator`), Distribuidora (`brand`), Formato/Edición (`model_or_edition`), extras: Blu-ray/4K/DVD, región.
10. **Otros (`other`)**: Campos genéricos + etiqueta personalizada en la colección.

---

## 6. Contrato de API REST (`/api/v1`)

> **Regla global de autenticación**: Todos los endpoints excepto `/api/v1/health`, `/api/v1/auth/register`, `/api/v1/auth/login` y `/api/v1/auth/logout` requieren sesión válida (`Cookie mycollect_token` o header `Authorization: Bearer <token>`). Sin sesión devuelven `401 Unauthorized`.

### 6.1 Salud
- `GET /api/v1/health`: Comprueba conexión a DB y reporta motor activo (`postgresql` / `sqlite`) y modo de storage (`vercel_blob` / `local`).

### 6.2 Autenticación y Cuenta (`/api/v1/auth`)
- `POST /api/v1/auth/register`: Crea cuenta (`email`, `username`, `display_name`, `password`), emite cookie `HttpOnly` + JSON `{ access_token, token_type, user }`.
- `POST /api/v1/auth/login`: Autentica con `identifier` (email o username) + `password`.
- `POST /api/v1/auth/logout`: Limpia la cookie de sesión.
- `GET /api/v1/auth/me`: Retorna usuario autenticado y resumen de conteos.
- `PATCH /api/v1/auth/me`: Actualiza `display_name`, `username`, `bio`, `avatar_url`.
- `POST /api/v1/auth/change-password`: Cambia contraseña verificando `current_password`.

### 6.3 Exploración de Usuarios y Buscador Anti-Regalos (`/api/v1/users`)
- `GET /api/v1/users?q=&limit=30&offset=0`: Lista usuarios registrados con conteos de sus colecciones visibles (`is_private=false`).
- `GET /api/v1/users/{username}`: Perfil del usuario y lista de sus colecciones visibles (`is_private=false`; si es el dueño viendo su propio perfil, incluye las privadas).
- `GET /api/v1/users/{username}/items/search?q=&status=&category=`: Busca ítems en todas las colecciones visibles del usuario coincidiendo por `title`, `creator`, `brand`, `model_or_edition`, `notes` y `tags`. Sirve tanto para verificar **"¿Ya lo tiene?"** como para consultar su **Wishlist (`status=wishlist`)**.

### 6.4 Colecciones (`/api/v1/collections`)
- `GET /api/v1/collections/mine?category=&q=`: Lista colecciones propias con conteos (`owned_count`, `wishlist_count`, `total_items`) y miniaturas de vista previa.
- `POST /api/v1/collections`: Crea colección para el usuario actual.
- `GET /api/v1/collections/{collection_id}`: Detalle de colección + datos del dueño. Si `is_private=true` y el usuario autenticado no es el dueño, responde `404`.
- `PATCH /api/v1/collections/{collection_id}`: Actualiza colección (solo dueño, `403` para terceros).
- `DELETE /api/v1/collections/{collection_id}`: Elimina colección e ítems en cascada (solo dueño, `403` para terceros).

### 6.5 Ítems (`/api/v1`)
- `GET /api/v1/collections/{collection_id}/items?q=&status=&tag=&sort=newest`: Lista y filtra ítems de una colección visible (`newest`, `oldest`, `title_asc`, `year_desc`), devolviendo además `available_tags` y `counts`.
- `POST /api/v1/collections/{collection_id}/items`: Agrega ítem a la colección (solo dueño).
- `GET /api/v1/items/{item_id}`: Detalle de ítem (respeta privacidad de la colección padre).
- `PATCH /api/v1/items/{item_id}`: Actualiza ítem (solo dueño). Permite alternar rápidamente entre `wishlist` y `owned`.
- `DELETE /api/v1/items/{item_id}`: Elimina ítem (solo dueño).

### 6.6 Medios, Subida y Búsqueda de Imágenes (`/api/v1/media`)
- `POST /api/v1/media/upload`: Recibe archivo `multipart/form-data`, valida MIME (`image/jpeg`, `image/png`, `image/webp`, `image/gif`), extensión y tamaño máximo (`5 MB`). Guarda en **Vercel Blob** si existe `BLOB_READ_WRITE_TOKEN` o en `backend/uploads/` en local.
- `GET /api/v1/media/files/{filename}`: Sirve archivos locales validando nombre estricto (`UUID + extensión`) y protegiendo contra path traversal; requiere sesión activa.
- `GET /api/v1/media/search-images?q=&category=&brand=&model=&creator=&limit=12`: Construye la consulta óptima con los metadatos del producto y consulta en paralelo proveedores gratuitos sin API key:
  - **Música (`vinyl`, `cds`)**: iTunes Search API (`album` 600x600) + Wikipedia + Wikimedia Commons.
  - **Películas (`movies`)**: iTunes Search API (`movie` 600x600) + Wikipedia + Wikimedia Commons.
  - **Libros / Cómics (`books`, `comics`)**: Open Library Covers + Google Books Volumes + Wikipedia.
  - **Juegos / Figuras / Figuritas / Otros**: Wikipedia (ES y EN PageImages) + Wikimedia Commons + proveedores complementarios.
  - Opcionalmente integra **Brave Image Search** (`BRAVE_SEARCH_API_KEY`) o **Serper** (`SERPER_API_KEY`) si se configuran en variables de entorno.
- `POST /api/v1/media/import-url`: Descarga de manera segura una URL de imagen elegida y la guarda en el almacenamiento propio (Vercel Blob o local). Incluye validación estricta anti-SSRF (bloquea esquemas no HTTP/HTTPS, localhost, IPs privadas, loopback, link-local y rangos reservados antes de realizar cualquier conexión saliente).

---

## 7. Seguridad Implementada

1. **Hashing de contraseñas**: `bcrypt` directo con salt aleatorio por contraseña.
2. **Tokens de sesión**: JWT firmado HS256 con expiración configurable (`JWT_EXPIRE_MINUTES`), entregado en cookie `HttpOnly` + `SameSite=Lax` (`Secure=True` automático en Vercel/HTTPS).
3. **Aislamiento de colecciones privadas**: Ocultas en listado de usuarios, perfil público-interno, buscador anti-regalos y endpoints directos de colección/ítem (`404` frente a terceros).
4. **Control de propiedad**: Operaciones de escritura/borrado validan `collection.owner_id == current_user.id` (`403` si no coincide).
5. **Protección SSRF en importación de imágenes**: Validación DNS y rechazo de rangos IP privados/reservados (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, IPv6 loopback/ULA/link-local) y redirecciones no seguras.
6. **Validación de archivos subidos**: Control de MIME, extensión permitida y límite de `5 MB`.

---

## 8. Variables de Entorno y Despliegue en Vercel

### Backend (`backend/.env`)
- `DATABASE_URL`: Cadena PostgreSQL (`postgresql://...` o `postgres://...`). Si se omite en local, usa `sqlite:///./mycollect.db`.
- `JWT_SECRET_KEY`: Secreto largo aleatorio para firmar JWT (obligatorio en producción).
- `JWT_EXPIRE_MINUTES`: Duración del token en minutos (default `10080` = 7 días).
- `COOKIE_SECURE`: `true` en producción HTTPS, `false` en desarrollo HTTP local.
- `CORS_ORIGINS`: Lista separada por comas o JSON de orígenes permitidos si se consume sin proxy.
- `BLOB_READ_WRITE_TOKEN`: Token de Vercel Blob para almacenamiento persistente de imágenes en producción.
- `BRAVE_SEARCH_API_KEY` / `SERPER_API_KEY` *(opcionales)*: Mejoran la búsqueda genérica de imágenes para figuras o juguetes raros.

### Frontend (`frontend/.env.local`)
- `BACKEND_URL`: URL del backend FastAPI (en local `http://127.0.0.1:8000`; en Vercel, la URL del proyecto backend `https://tu-backend.vercel.app`).

### Guía rápida de Despliegue en Vercel (2 proyectos en el mismo repo, plan Hobby $0)
1. **Base de datos y Storage**: Crear una base PostgreSQL gratuita (Neon / Vercel Postgres) y un store **Vercel Blob**.
2. **Proyecto Backend en Vercel**:
   - Importar el repositorio en Vercel seleccionando **Root Directory: `backend`**.
   - Configurar variables de entorno: `DATABASE_URL` (o `POSTGRES_URL`), `JWT_SECRET_KEY`, `BLOB_READ_WRITE_TOKEN`, `COOKIE_SECURE=true`.
   - Las migraciones se aplican solas en cada build de Vercel (`backend/scripts/vercel_build.py`, declarado en `[tool.vercel.scripts]` de `pyproject.toml`). En producción el build falla si faltan `DATABASE_URL`/`POSTGRES_URL` o `JWT_SECRET_KEY`. También se pueden correr a mano: `DATABASE_URL="..." uv run alembic upgrade head`.
3. **Proyecto Frontend en Vercel**:
   - Importar el mismo repositorio seleccionando **Root Directory: `frontend`**.
   - Configurar `BACKEND_URL=https://<tu-proyecto-backend>.vercel.app`.
   - Desplegar. Todas las llamadas a `/api/v1/*` pasarán por el proxy same-origin de Next.js hacia FastAPI.
