# Media Management Templates & Patterns

Copy-pasteable templates for media upload, validation, UI uploader components, and automated testing conforming to [`.skills/media-management/SKILL.md`](SKILL.md).

---

## 1. Backend: Uploading a File via `MediaService`

File: `backend/app/api/v1/endpoints/example.py`

```python
import uuid
from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.media.schemas import MediaFileResponse
from app.modules.media.service import MediaService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()

@router.post("/upload", response_model=MediaFileResponse, status_code=status.HTTP_201_CREATED)
async def upload_attachment(
    file: UploadFile = File(...),
    folder: str = Form("attachments"),
    access_level: str = Form("public"),
    actor: CurrentActor = Depends(require_permission(Permission.MEDIA_UPLOAD)),
    db: AsyncSession = Depends(get_db),
):
    media = await MediaService.upload(
        db,
        upload_file=file,
        actor=actor,
        folder=folder,
        access_level=access_level,
    )
    return MediaFileResponse.model_validate(media)
```

---

## 2. Frontend: Using `<MediaUploader />` in Settings or Form

File: `frontend/src/components/example-logo-form.tsx`

```tsx
"use client";

import React, { useState } from "react";
import { MediaUploader } from "@/components/media-uploader";
import { Label } from "@/components/ui/label";
import type { UploadedMedia } from "@/lib/media";

export function ExampleLogoForm() {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoId, setLogoId] = useState<string | null>(null);

  const handleMediaChange = (media: UploadedMedia | null) => {
    setLogoUrl(media?.url ?? null);
    setLogoId(media?.id ?? null);
  };

  return (
    <div className="space-y-2">
      <Label>Organization Logo</Label>
      <MediaUploader
        value={
          logoUrl
            ? {
                id: String(logoId ?? ""),
                uuid: String(logoId ?? ""),
                url: logoUrl,
                name: "Logo",
              }
            : null
        }
        onChange={handleMediaChange}
        variant="avatar"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
        maxSize={5}
        aspectHint="1:1"
        hint="Square PNG, JPG, WebP, or SVG (max 5 MB)."
        accessLevel="public"
        folder="branding"
      />
    </div>
  );
}
```

---

## 3. Frontend: Schema-Driven `"media"` Field in `CrudFormSheet`

File: `frontend/src/app/(app)/dashboard/projects/page.tsx`

```tsx
import { FormFieldConfig } from "@/components/crud-types";

const formFields: FormFieldConfig[] = [
  {
    name: "name",
    label: "Project Name",
    type: "text",
    required: true,
  },
  {
    name: "cover_image",
    label: "Cover Image",
    type: "media",
    accept: "image/png,image/jpeg,image/webp",
    maxSizeMb: 10,
    mediaVariant: "card",
    aspectHint: "16:9",
    description: "Recommended size: 1200x675 px. Appears in project catalog.",
  },
];
```

---

## 4. Frontend: Resolving Media URLs with Safe Fallback

File: `frontend/src/components/example-avatar.tsx`

```tsx
import Image from "next/image";
import { useState } from "react";
import { resolveMediaSrc } from "@/lib/media";
import { LogoIcon } from "@/components/shared/logo";

export function TenantAvatar({
  rawLogoUrl,
  tenantName,
}: {
  rawLogoUrl?: string | null;
  tenantName: string;
}) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveMediaSrc(rawLogoUrl);

  if (!resolved || failed) {
    return <LogoIcon size={32} />;
  }

  return (
    <Image
      src={resolved}
      alt={tenantName}
      width={32}
      height={32}
      unoptimized
      className="size-8 rounded-lg border border-border/70 bg-background object-contain p-0.5"
      onError={() => setFailed(true)}
    />
  );
}
```

---

## 5. Backend: Pytest Security Test for Disguised Files

File: `backend/tests/test_media_security.py`

```python
import io
import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_disguised_executable_rejected(client: AsyncClient, admin_token: str):
    """Ensure ELF / shell scripts renamed to .png are caught by magic-byte inspection."""
    fake_png = b"\x7fELF\x02\x01\x01\x00malicious binary content"
    files = {"file": ("malicious.png", io.BytesIO(fake_png), "image/png")}
    data = {"folder": "media", "access_level": "public"}

    response = await client.post(
        "/apis/v1/media/upload",
        files=files,
        data=data,
        headers={
            "Host": "demo.harness-forge.test",
            "Authorization": f"Bearer {admin_token}",
        },
    )
    assert response.status_code == 400
    assert "Disguised file or unsupported content" in response.text
```
