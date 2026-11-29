"use client";

import * as React from "react";
import Image from "next/image";
import { ImagePlus, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { errorMessage } from "@/lib/error-copy";
import { resolveMediaSrc, uploadMedia, type UploadedMedia } from "@/lib/media";
import { cn } from "@/lib/utils";
import { useI18n } from "@/context/i18n-context";

export interface MediaUploaderProps {
  /** Current media value (id + url), or null when empty. */
  value?: UploadedMedia | null;
  /** Called whenever the media changes (upload complete or removed). */
  onChange: (media: UploadedMedia | null) => void;
  /** Accepted file types, e.g. "image/*" or "image/png,image/jpeg,image/svg+xml". */
  accept?: string;
  /** Max file size in MB. Defaults to 10. */
  maxSize?: number;
  /** Visual style variant: avatar (round) or card (rounded-lg). */
  variant?: "avatar" | "card";
  /** Suggested aspect ratio label, e.g. "1:1". */
  aspectHint?: string;
  /** Helper text under the dropzone. */
  hint?: string;
  /** Access level to request on upload: public or private. Defaults to public. */
  accessLevel?: "public" | "private";
  /** Destination folder name. Defaults to "media". */
  folder?: string;
  disabled?: boolean;
  className?: string;
}

export function MediaUploader({
  value,
  onChange,
  accept = "image/*",
  maxSize = 10,
  variant = "card",
  aspectHint,
  hint,
  accessLevel = "public",
  folder = "media",
  disabled = false,
  className,
}: MediaUploaderProps) {
  const { t } = useI18n();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isDragOver, setIsDragOver] = React.useState(false);

  const rawUrl = value?.url ?? null;
  const initialResolvedSrc = React.useMemo(() => {
    return resolveMediaSrc(rawUrl) ?? rawUrl;
  }, [rawUrl]);

  const [imgSrc, setImgSrc] = React.useState<string | null>(initialResolvedSrc);
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgSrc(resolveMediaSrc(rawUrl) ?? rawUrl);
    setImgFailed(false);
  }, [rawUrl]);

  const previewUrl = imgSrc ?? rawUrl;
  const isImage = accept === "image/*" || accept.includes("image");
  const rounded = variant === "avatar";

  const handleFile = async (file: File) => {
    if (maxSize > 0 && file.size > maxSize * 1024 * 1024) {
      const msg = t("common.file_size_exceeded", `File size exceeds the ${maxSize} MB limit.`);
      setError(msg);
      toast.error(msg);
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const uploaded = await uploadMedia(file, { folder, access_level: accessLevel });
      onChange(uploaded);
      toast.success(t("common.uploaded_success", "Uploaded successfully"));
    } catch (err) {
      const msg = errorMessage(err, t("common.upload_failed", "Upload failed"));
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled && !uploading) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled || uploading) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const clear = () => {
    setError(null);
    onChange(null);
  };

  const triggerText = (previewUrl || value) && !uploading ? t("common.replace", "Replace") : t("common.upload", "Upload");

  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex items-center gap-4">
        {isImage ? (
          <div
            role="button"
            tabIndex={0}
            aria-disabled={disabled || uploading}
            onClick={() => !disabled && !uploading && inputRef.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !disabled && !uploading) {
                inputRef.current?.click();
              }
            }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden border border-dashed bg-muted/30 transition-all hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              rounded ? "size-20 rounded-full" : "aspect-video w-36 rounded-xl",
              isDragOver && "border-primary bg-primary/10",
              (disabled || uploading) && "cursor-not-allowed opacity-60",
              error ? "border-destructive" : "border-border/80"
            )}
          >
            {imgSrc && !imgFailed ? (
              <Image
                src={imgSrc}
                alt={value?.name ?? "preview"}
                fill
                className={cn("object-cover p-0.5", rounded && "rounded-full")}
                unoptimized
                onError={() => {
                  setImgFailed(true);
                }}
              />
            ) : (
              <div className="flex flex-col items-center gap-1 px-2 text-center text-muted-foreground">
                <ImagePlus className="size-6 opacity-75" />
              </div>
            )}
            {uploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-xs">
                <DotmSquare4 size={18} dotSize={2.8} speed={1.5} color="currentColor" />
              </div>
            )}
          </div>
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={() => !disabled && !uploading && inputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "flex h-16 w-44 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-muted-foreground transition-all hover:bg-muted/60",
              isDragOver && "border-primary bg-primary/10",
              (disabled || uploading) && "cursor-not-allowed opacity-60",
              error ? "border-destructive" : "border-border/80"
            )}
          >
            {uploading ? (
              <DotmSquare4 size={18} dotSize={2.8} speed={1.5} color="currentColor" />
            ) : (
              <UploadCloud className="size-5" />
            )}
            <span className="text-xs truncate max-w-[90%]">
              {value?.name ?? t("common.choose_file", "Choose file")}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="action"
            loading={uploading}
            loadingText={t("common.uploading", "Uploading...")}
            disabled={disabled || uploading}
            onClick={() => inputRef.current?.click()}
            className="text-xs gap-1.5"
          >
            <UploadCloud className="size-3.5" />
            {triggerText}
          </Button>

          {(previewUrl || value) && !uploading && (
            <Button
              type="button"
              variant="outline"
              size="action"
              className="text-destructive hover:bg-destructive/10 text-xs gap-1.5"
              disabled={disabled}
              onClick={clear}
              aria-label={t("common.remove", "Remove")}
            >
              <Trash2 className="size-3.5" />
              {t("common.remove", "Remove")}
            </Button>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          {error ??
            hint ??
            `PNG, JPG, SVG, WebP, or ICO — max ${maxSize} MB${aspectHint ? `, recommended ${aspectHint}` : ""}.`}
        </p>
      </div>
    </div>
  );
}
