import api from "@/lib/api";

export interface UploadedMedia {
  id: string;
  uuid: string;
  url: string;
  name?: string | null;
  original_name?: string | null;
  mime_type?: string;
  size?: number;
  storage_key?: string;
}

export interface UploadMediaOptions {
  folder?: string;
  access_level?: "public" | "private";
}

/**
 * Resolves a media URL or relative content path into a browser-ready src string.
 */
export function resolveMediaSrc(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;

  if (/^(data:|blob:)/i.test(value)) return value;

  // If already absolute URL, check if host matches *.harness-forge.test
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      // In browser, ensure we load from current host to avoid CORS or port mismatches
      if (typeof window !== "undefined" && window.location.host) {
        if (parsed.hostname.endsWith("harness-forge.test") || parsed.hostname === "localhost") {
          return `${parsed.pathname}${parsed.search}`;
        }
      }
      return value;
    } catch {
      return value;
    }
  }

  if (value.startsWith("/")) {
    return value;
  }

  return `/apis/v1/media/${value}/content`;
}

/**
 * Upload a single media file.
 */
export async function uploadMedia(
  file: File,
  options: UploadMediaOptions = {}
): Promise<UploadedMedia> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", options.folder || "media");
  formData.append("access_level", options.access_level || "public");

  const res = await api.post("/media/upload", formData);
  const data = res.data?.data ?? res.data;

  if (!data?.id || !data?.url) {
    throw new Error("Invalid upload response format");
  }

  return {
    id: String(data.id),
    uuid: String(data.uuid ?? data.id),
    url: String(data.url),
    name: data.original_name ?? file.name,
    original_name: data.original_name ?? file.name,
    mime_type: data.mime_type,
    size: data.size_bytes ?? data.size,
    storage_key: data.storage_key,
  };
}

/**
 * Upload multiple media files in bulk.
 */
export async function uploadMediaBulk(
  files: File[],
  options: UploadMediaOptions = {}
): Promise<UploadedMedia[]> {
  const formData = new FormData();
  for (const f of files) {
    formData.append("files", f);
  }
  formData.append("folder", options.folder || "media");
  formData.append("access_level", options.access_level || "public");

  const res = await api.post("/media/upload/bulk", formData);
  const list = res.data?.data ?? res.data;

  if (!Array.isArray(list)) {
    throw new Error("Invalid bulk upload response format");
  }

  return list.map((data, index) => ({
    id: String(data.id),
    uuid: String(data.uuid ?? data.id),
    url: String(data.url),
    name: data.original_name ?? files[index]?.name,
    original_name: data.original_name ?? files[index]?.name,
    mime_type: data.mime_type,
    size: data.size_bytes ?? data.size,
    storage_key: data.storage_key,
  }));
}

/**
 * Delete a media file by ID.
 */
export async function deleteMedia(id: string): Promise<void> {
  await api.delete(`/media/${encodeURIComponent(id)}`);
}
