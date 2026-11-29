# Media Management & File Storage Architecture

HarnessForge implements a centralized, multi-tenant media upload, storage, and streaming content delivery architecture designed for high throughput, strict security, and modular consumption across workspace and platform interfaces.

---

## 1. System Overview

The media architecture provides:
1. **Centralized Physical Storage with Database Isolation**: Local volume storage organized hierarchically by tenant or platform landlord context with unique, hashed keys and SHA-256 checksum verification. In multi-database mode, metadata is stored strictly in the caller's database: tenant uploads write to `harnessforge_{tenant_slug}.media_files` via `get_request_db()`, while platform assets reside in `harnessforge_landlord.media_files`.
2. **Strict Server-Side Validation**: Pure-Python magic-byte content sniffing that never trusts client `Content-Type` headers, coupled with per-category size limits and XML SVG sanitization.
3. **5-Role RBAC Authorization**: Granular permissions (`media:read`, `media:upload`, `media:delete`) mapped across the platform's 5-role hierarchy.
4. **Public & Private Streaming Delivery**: Inline content streaming (`/apis/v1/media/{id}/content`) supporting open public assets and JWT/cookie-authenticated private documents with sandbox CSP headers.
5. **Reusable Frontend UI**: Declarative `<MediaUploader />` component with drag-and-drop, aspect hints, `DotmSquare4` button spinners, error fallbacks, and schema-driven CRUD form integration.

```mermaid
flowchart TD
    subgraph Client ["Client Layer"]
        UploadComponent["<MediaUploader /> (Next.js)"]
        PreviewRenderer["Image Preview / Sidebar Brand"]
    end

    subgraph API ["Gateway & FastAPI Router (/apis/v1/media)"]
        UploadEndpoint["POST /apis/v1/media/upload (Depends: get_request_db)"]
        BulkEndpoint["POST /apis/v1/media/upload/bulk"]
        ContentEndpoint["GET /apis/v1/media/{id}/content"]
        CrudEndpoints["GET / DELETE /apis/v1/media/{id}"]
    end

    subgraph Security ["Validation & Sanitization Engine"]
        MagicSniffer["detect_mime_from_bytes() (Magic Bytes)"]
        ExtMatch["Extension-to-MIME Verifier"]
        SizeGuard["Size Limits (10MB Image / 50MB Video / 20MB Doc)"]
        SvgCleaner["xml.etree.ElementTree SVG Sanitizer"]
    end

    subgraph Storage ["Storage & Database Isolation"]
        TenantDB[("PostgreSQL: harnessforge_{slug}.media_files")]
        LandlordDB[("PostgreSQL: harnessforge_landlord.media_files")]
        FileDisk[("backend/storage/tenants/{slug}/...")]
        ActivityLog[("PostgreSQL: activity_logs")]
    end

    UploadComponent -->|"multipart/form-data"| UploadEndpoint
    UploadEndpoint --> MagicSniffer
    MagicSniffer --> ExtMatch
    ExtMatch --> SizeGuard
    SizeGuard --> SvgCleaner
    SvgCleaner -->|"Write disk"| FileDisk
    SvgCleaner -->|"Tenant: Insert row"| TenantDB
    SvgCleaner -->|"Landlord: Insert row"| LandlordDB
    SvgCleaner -->|"Audit log"| ActivityLog
    UploadEndpoint -->|"JSON response (URL, UUID, Checksum)"| UploadComponent
    PreviewRenderer -->|"GET (inline stream)"| ContentEndpoint
    ContentEndpoint --> FileDisk
```

---

## 2. Data Model & Database Schema

The `media_files` table maintains full lifecycle metadata for every asset:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| **`id`** | `UUID` | Primary Key, default `uuid4` | Unique canonical identifier. |
| **`tenant_id`** | `UUID` | Foreign Key (`tenants.id`), Nullable | Owning tenant. `NULL` for landlord platform assets. |
| **`created_by`** | `UUID` | Foreign Key (`users.id`), Nullable | User who uploaded the file. |
| **`storage_key`** | `VARCHAR(512)` | Unique, Indexed, Not Null | Relative path within storage volume. |
| **`original_name`** | `VARCHAR(255)` | Not Null | Original client filename. |
| **`hash_name`** | `VARCHAR(255)` | Not Null | Collision-free disk filename (`{uuid}.{ext}`). |
| **`extension`** | `VARCHAR(32)` | Not Null | Lowercase file extension (e.g., `png`, `pdf`). |
| **`mime_type`** | `VARCHAR(128)` | Not Null | Verified MIME type detected via magic bytes. |
| **`size_bytes`** | `BIGINT` | Not Null | Exact physical file size in bytes. |
| **`checksum_sha256`** | `VARCHAR(64)` | Not Null | SHA-256 cryptographic digest of the stored content. |
| **`disk`** | `VARCHAR(32)` | Default `"local"` | Storage disk driver (`local`, `s3`, etc.). |
| **`access_level`** | `VARCHAR(16)` | Default `"public"` | `"public"` or `"private"`. |
| **`status`** | `VARCHAR(16)` | Default `"active"` | `"active"` or `"deleted"`. |
| **`metadata_json`** | `JSONB` | Default `{}` | Extensible metadata (width, height, duration). |
| **`created_at`** | `TIMESTAMPTZ` | Not Null | Upload timestamp. |
| **`updated_at`** | `TIMESTAMPTZ` | Not Null | Last update timestamp. |
| **`deleted_at`** | `TIMESTAMPTZ` | Nullable | Soft-delete timestamp. |

---

## 3. Storage Hierarchy & Key Distribution

Files are stored physically on disk under `backend/storage/` (mapped as Docker volume `./backend:/workspace/backend`):

```text
backend/storage/
├── tenants/
│   ├── demo/
│   │   └── media/
│   │       └── 2026/
│   │           └── 11/
│   │               └── 57f824e4-ff42-4b1b-a93d-7dc1d0780c44.png
│   └── acme-corp/
│       └── media/
│           └── 2026/
│               └── 11/
│                   └── a83f2110-8b1e-4cb2-9d77-c99a80b1e4fa.webp
└── landlord/
    └── media/
        └── 2026/
            └── 11/
                └── c187b401-443b-47e2-a044-67d7195f22f8.svg
```

Storage keys follow:
- Tenant assets: `tenants/{tenant_slug}/media/{YYYY}/{MM}/{uuid}.{ext}`
- Landlord assets: `landlord/media/{YYYY}/{MM}/{uuid}.{ext}`

---

## 4. Security, Validation & Sanitization Engine

### 1. Magic-Byte Inspection (`detect_mime_from_bytes`)
Client-provided `Content-Type` headers are never trusted. The server inspects initial header bytes against canonical signatures:
- **PNG**: `89 50 4E 47 0D 0A 1A 0A`
- **JPEG**: `FF D8 FF`
- **GIF**: `47 49 46 38` (`GIF87a` / `GIF89a`)
- **WebP**: `52 49 46 46 ... 57 45 42 50` (`RIFF....WEBP`)
- **PDF**: `25 50 44 46` (`%PDF`)
- **ZIP**: `50 4B 03 04`
- **MP4 / Video**: `00 00 00 ... 66 74 79 70` (`....ftyp`)

If a binary is disguised (e.g. an ELF or shell script renamed to `avatar.png`), it is rejected immediately with `400 Bad Request`.

### 2. Extension-to-MIME Verification
The file extension must strictly match the detected MIME type. For example, a file detected as `image/png` must have a `.png` extension.

### 3. Category Size Caps
Enforced via configuration (`backend/app/core/config.py`):
- `MEDIA_MAX_PHOTO_SIZE_KB`: 10 MB (10,240 KB)
- `MEDIA_MAX_VIDEO_SIZE_KB`: 50 MB (51,200 KB)
- `MEDIA_MAX_DOCUMENT_SIZE_KB`: 20 MB (20,480 KB)
- `MEDIA_MAX_BULK_COUNT`: 10 files per request

### 4. SVG XML Hardening
SVG files represent vector XML and can harbor Cross-Site Scripting (XSS) vectors. All uploaded SVGs are sanitized using `xml.etree.ElementTree`:
- Disallows external entities (`<!ENTITY`, `<!DOCTYPE`) to neutralize XXE attacks.
- Recursively removes executable elements: `<script>`, `<foreignObject>`, `<applet>`, `<embed>`, `<object>`.
- Strips event attributes (`onload`, `onerror`, `onclick`, `onmouseover`, etc.).
- Strips `javascript:`, `vbscript:`, and `data:` URI schemes.
- Preserves standard SVG vector paths, fills, strokes, and shapes.

---

## 5. RBAC Authorization & Endpoints

Mounted under `/apis/v1/media` via `backend/app/api/v1/router.py`:

| Method | Endpoint | Permission | Auth Required | Description |
| :--- | :--- | :--- | :---: | :--- |
| `POST` | `/apis/v1/media/upload` | `media:upload` | Yes | Upload single file (multipart/form-data). |
| `POST` | `/apis/v1/media/upload/bulk` | `media:upload` | Yes | Upload multiple files (up to 10). |
| `GET` | `/apis/v1/media` | `media:read` | Yes | Paginated list of tenant or platform media. |
| `GET` | `/apis/v1/media/{id}` | `media:read` | Yes | Retrieve single media metadata record. |
| `GET` | `/apis/v1/media/{id}/content` | Special | Conditional | Stream physical file content inline. |
| `DELETE` | `/apis/v1/media/{id}` | `media:delete` | Yes | Soft-delete file and delete from disk. |

### Streaming Content Rules (`GET /{id}/content`)
- **`access_level="public"`**: No authentication required. Suitable for logos, avatars, and public attachments.
- **`access_level="private"`**: Requires valid JWT token or session cookie. The user must be a member of the owning tenant or a platform `super_admin`.
- **Response Headers**:
  - `Content-Disposition: inline; filename="{original_name}"`
  - `X-Content-Type-Options: nosniff`
  - `Cache-Control: public, max-age=31536000, immutable` (for public files)
  - `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` (for SVG files)

---

## 6. Frontend Architecture & Components

### 1. Reusable `<MediaUploader />`
Located at [`frontend/src/components/media-uploader.tsx`](file:///home/abdelrahman/me/harness-forge/frontend/src/components/media-uploader.tsx):
- **Variants**:
  - `avatar`: Rounded-full circular frame, ideal for logos and profile photos.
  - `card`: 16:9 aspect-video rounded-xl frame, ideal for banners and project covers.
- **Micro-Interactions**: Drag-and-drop hover state, replace/remove buttons, file size client warning, and `DotmSquare4` button spinner during network transmission.
- **Schema-Driven CRUD**: Supported as field type `"media"` in `CrudFormSheet` and `crud-types.ts`.

### 2. URL Normalization (`resolveMediaSrc`)
Located at [`frontend/src/lib/media.ts`](file:///home/abdelrahman/me/harness-forge/frontend/src/lib/media.ts):
Converts media IDs, relative URLs, or absolute URLs into current host-relative paths (e.g. `/apis/v1/media/{id}/content`), avoiding CORS issues or port mismatches across subdomains.

### 3. Tenant Branding & Sidebar Integration
- [`TenantBrandingContext`](file:///home/abdelrahman/me/harness-forge/frontend/src/context/tenant-branding-context.tsx): Fetches tenant details on mount and provides `logoUrl`, `tenantName`, and `applySettings()`.
- [`DashboardShell`](file:///home/abdelrahman/me/harness-forge/frontend/src/components/layout/dashboard-shell.tsx): Renders custom tenant logo in `SidebarHeader` with automatic fallback to the HarnessForge website logo ([`<LogoIcon />`](file:///home/abdelrahman/me/harness-forge/frontend/src/components/shared/logo.tsx)) if no logo is uploaded or if image loading fails.
- [`SettingsPage`](file:///home/abdelrahman/me/harness-forge/frontend/src/app/(app)/dashboard/settings/page.tsx): Offers interactive organization logo management with optimistic live preview and persistence via `PUT /apis/v1/settings`.

---

## 7. Testing & Quality Assurance

1. **Unit & Integration Suite** (`backend/tests/test_media_api.py`):
   - Single and bulk upload validation.
   - Disguised executable rejection.
   - Extension mismatch enforcement.
   - SVG XML sanitization and sandbox CSP headers.
   - Tenant isolation and private media authentication guards.
   - 5-role RBAC permission matrix.
   - Soft deletion and auditable activity logging.
   - Deprecated `/api/v1/media` 404 enforcement.

2. **Run Tests Locally**:
   ```bash
   cd backend
   .venv/bin/pytest tests/test_media_api.py
   .venv/bin/ruff check app/ tests/
   ```
