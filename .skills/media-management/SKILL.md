---
name: media-management
description: Production-grade multi-tenant media upload, magic-byte validation, SVG sanitization, storage, and streaming delivery architecture for HarnessForge
---

# Media Management & File Storage Specification

This skill defines the architectural, security, and UI/UX conventions for file uploads, server-side content inspection, disk storage, and streaming content delivery across backend and frontend modules.

---

## 1. Storage & Tenant Isolation Architecture

All uploaded media is managed centrally via the `backend/app/modules/media/` module and stored in the dedicated backend storage directory (`backend/storage/`).

### Directory Layout
- **Tenant Media:** `backend/storage/tenants/{tenant_slug}/media/{YYYY}/{MM}/{uuid}.{ext}`
- **Landlord Media:** `backend/storage/landlord/media/{YYYY}/{MM}/{uuid}.{ext}`
- Storage keys follow: `{folder}/{YYYY}/{MM}/{uuid}.{ext}` (unique per file).

### Database Model (`media_files`)
- **`id`**: UUID primary key.
- **`tenant_id`**: Nullable UUID foreign key (`tenants.id`). `NULL` for landlord platform media; scoped to tenant for workspace media.
- **`created_by`**: UUID foreign key (`users.id`).
- **`storage_key`**: Unique storage relative path.
- **`original_name`**, **`extension`**, **`mime_type`**, **`size_bytes`**, **`checksum_sha256`**, **`disk`**.
- **`access_level`**: `"public"` (accessible without credentials) or `"private"` (requires valid tenant membership or super_admin).
- **`status`**: `"active"` or `"deleted"`.
- **`metadata_json`**: Extensible metadata (width, height, aspect ratio, audio/video duration).
- Soft deletion via `deleted_at`.

### Multi-Database Tenant Isolation
- In multi-database architectures, media file records are stored in the caller's active database:
  - Tenant workspace media resides in `harnessforge_{tenant_slug}.media_files`.
  - Landlord platform media resides in `harnessforge_landlord.media_files`.
- Media API routes MUST inject `db: AsyncSession = Depends(get_request_db)` to ensure requests from workspace subdomains write directly to the tenant's database.

---

## 2. Server-Side Validation & Security Rules

### Never Trust Client `Content-Type`
Client-sent `Content-Type` headers can be easily spoofed. All uploaded files MUST undergo pure-Python magic-byte inspection via `detect_mime_from_bytes(head_bytes)`:
- Validates file signatures (PNG `89504e47`, JPEG `ffd8ff`, GIF `47494638`, WebP `52494646...57454250`, PDF `25504446`, ZIP `504b0304`, MP4 `000000..66747970`, etc.).
- Extension must strictly match the detected MIME type (`.png` -> `image/png`, `.jpg` -> `image/jpeg`, etc.). Mismatches or disguised executables (`.exe`, `.sh`, `.php` renamed to `.jpg`) must be rejected with `400 Bad Request`.

### Size Caps by Category
- **Photos / Images:** Max 10 MB (`MEDIA_MAX_PHOTO_SIZE_KB = 10240`).
- **Videos / Audio:** Max 50 MB (`MEDIA_MAX_VIDEO_SIZE_KB = 51200`).
- **Documents:** Max 20 MB (`MEDIA_MAX_DOCUMENT_SIZE_KB = 20480`).
- **Bulk Upload Count:** Max 10 files per request (`MEDIA_MAX_BULK_COUNT = 10`).

### SVG Sanitization & XML Hardening
All uploaded SVGs MUST be parsed and sanitized with `xml.etree.ElementTree`:
- Rejects XML entity bombs / XXE attacks (`<!ENTITY`, `<!DOCTYPE`).
- Recursively strips malicious elements: `<script>`, `<foreignObject>`, `<applet>`, `<embed>`, `<object>`.
- Strips event attributes (`onload`, `onerror`, `onclick`, `onmouseover`, etc.).
- Strips `javascript:`, `vbscript:`, and `data:` URIs in `href` and `xlink:href` attributes.
- Served with strict CSP: `default-src 'none'; style-src 'unsafe-inline'; sandbox`.

---

## 3. RBAC Permissions Matrix

All media API operations are guarded by canonical permissions:

| Permission | Identifier | Allowed Roles |
| --- | --- | --- |
| **`MEDIA_READ`** | `media:read` | `super_admin`, `admin`, `developer`, `project_manager`, `reviewer` |
| **`MEDIA_UPLOAD`** | `media:upload` | `super_admin`, `admin`, `developer`, `project_manager` |
| **`MEDIA_DELETE`** | `media:delete` | `super_admin`, `admin`, `project_manager` |

- `GET /apis/v1/media/{media_id}/content` is a `@public_endpoint` that allows open access for `access_level="public"`, but strictly verifies JWT / cookie auth and tenant membership for `access_level="private"`.

---

## 4. Streaming Content Delivery & Headers

When serving files from `GET /apis/v1/media/{media_id}/content`:
- **Content-Disposition:** Use `content_disposition_type="inline"` so browsers and `<img />` tags render images directly.
- **Cache-Control:**
  - Public: `public, max-age=31536000, immutable` (SHA-256 / UUID keyed).
  - Private: `private, no-cache, no-store, must-revalidate`.
- **Security Headers:** Always include `X-Content-Type-Options: nosniff`. For SVGs, enforce sandbox CSP.

---

## 5. Frontend UI & UX Standards

### Reusable `<MediaUploader />` (`@/components/media-uploader`)
- **Drag-and-Drop Dropzone:** Seamless file selection, dropzone visual highlight (`border-primary bg-primary/10`).
- **Loading State:** MUST use `DotmSquare4` button spinner with `loading={uploading}` and `loadingText="Uploading..."`. Never use unstyled spinning icons.
- **Live Preview:** Displays uploaded or initial image preview, supporting `variant="avatar"` (round) and `variant="card"` (aspect-video / rounded-xl).
- **Aspect Hints:** Display recommended aspect ratios (e.g. `1:1`, `16:9`).
- **Client Size Guardrail:** Pre-checks `file.size` before network transmission and displays friendly error toast.
- **URL Resolution:** Always use `resolveMediaSrc()` from `@/lib/media` to convert IDs, relative paths, or host-prefixed URLs into browser-safe paths.
- **Error Fallback:** Image rendering must handle `onError` to fall back to default placeholder or website logo.

### Axios Multipart Handling
In `frontend/src/lib/api.ts`, ensure `config.data instanceof FormData` deletes any manually set `"Content-Type"` header so the browser automatically appends the correct multipart boundary.

---

## 6. Do / Don't Rules

- **DO** inject `get_request_db()` in media endpoints so workspace uploads are persisted in the tenant's isolated database.
- **DO** use `detect_mime_from_bytes()` on upload before accepting any file.
- **DO** serve media files under `/apis/v1/media/{id}/content` using `content_disposition_type="inline"`.
- **DO** record activity logs on upload and deletion via `record_activity()`.
- **DO** use `resolveMediaSrc(url)` on the frontend to support both relative paths and absolute media URLs.
- **DO** fall back to the website logo (`<LogoIcon />`) in UI headers when no tenant logo is configured or when the image fails to load.
- **DON'T** inject `get_db()` into tenant media endpoints, as it defaults to the landlord database.
- **DON'T** trust client-provided `Content-Type` headers or file extensions alone.
- **DON'T** serve SVGs without XML sanitization and sandbox CSP headers.
- **DON'T** hardcode `/api/v1/media` paths — always mount under `/apis/v1/media`.
- **DON'T** expose private media without verifying the caller's active tenant membership.
