"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  File,
  FileCode,
  FileSpreadsheet,
  FileText,
  Upload,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";
import { knowledgeBaseApi } from "./api";

interface UploadSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentId: string;
  onSuccess: () => void;
}

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20MB
const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".doc", ".txt", ".md", ".csv", ".json"];

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function getFileIcon(fileName: string) {
  const ext = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
  switch (ext) {
    case ".pdf":
      return <FileText className="size-4 text-red-500 shrink-0" />;
    case ".docx":
    case ".doc":
      return <FileText className="size-4 text-blue-500 shrink-0" />;
    case ".csv":
      return <FileSpreadsheet className="size-4 text-emerald-600 shrink-0" />;
    case ".json":
      return <FileCode className="size-4 text-amber-500 shrink-0" />;
    default:
      return <File className="size-4 text-zinc-500 shrink-0" />;
  }
}

export function UploadDocumentsSheet({
  open,
  onOpenChange,
  agentId,
  onSuccess,
}: UploadSheetProps) {
  const { t, isRTL } = useI18n();

  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const handleFilesSelected = (newFiles: FileList | File[]) => {
    const validFiles: File[] = [];
    const rejectedErrors: string[] = [];

    Array.from(newFiles).forEach((file) => {
      const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        rejectedErrors.push(
          `${file.name}: ${t("knowledge_base.unsupported_type", "Unsupported file format")}`
        );
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        rejectedErrors.push(
          `${file.name}: ${t("knowledge_base.file_too_large", "Exceeds 20MB size limit")}`
        );
        return;
      }
      // Check duplicate within current selection
      if (files.some((f) => f.name === file.name && f.size === file.size)) {
        return;
      }
      validFiles.push(file);
    });

    if (rejectedErrors.length > 0) {
      toast.error(rejectedErrors.join("; "));
    }

    if (validFiles.length > 0) {
      setFiles((prev) => [...prev, ...validFiles]);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelected(e.dataTransfer.files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) return;

    setIsUploading(true);
    try {
      const results = await knowledgeBaseApi.uploadAndAttachDocuments(agentId, files);
      toast.success(
        t(
          "knowledge_base.upload_success",
          `Successfully uploaded and queued ${results.length} document(s) for background indexing.`
        )
      );
      setFiles([]);
      onOpenChange(false);
      onSuccess();
    } catch (err: any) {
      toast.error(
        err?.message ||
          t("knowledge_base.upload_failed", "Failed to upload and attach documents")
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        widthPreset="md"
        side={isRTL ? "left" : "right"}
        storageKey="hf_sheet_kb_upload"
      >
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>
              {t("knowledge_base.upload_documents", "Upload Documents")}
            </SheetTitle>
            <SheetDescription>
              {t(
                "knowledge_base.upload_description",
                "Attach documents to this agent's knowledge base. Files are securely stored, parsed, and indexed into vector embeddings in the background."
              )}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Drop Zone */}
            <label
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={cn(
                "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-all",
                isDragging
                  ? "border-zinc-900 bg-zinc-50 dark:border-zinc-100 dark:bg-zinc-900/50"
                  : "border-zinc-200 dark:border-zinc-800 bg-muted/20 hover:bg-muted/40"
              )}
            >
              <div className="p-3 rounded-full bg-background border border-zinc-200 dark:border-zinc-800 shadow-xs">
                <UploadCloud className="size-6 text-zinc-600 dark:text-zinc-300" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  {t("knowledge_base.drag_and_drop", "Click to select or drag & drop files")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "knowledge_base.supported_formats_hint",
                    "PDF, DOCX, Markdown, Text, CSV, JSON (up to 20MB each)"
                  )}
                </p>
              </div>

              <input
                type="file"
                multiple
                accept=".pdf,.docx,.doc,.txt,.md,.csv,.json"
                className="sr-only"
                disabled={isUploading}
                onChange={(e) => {
                  if (e.target.files) {
                    handleFilesSelected(e.target.files);
                    e.target.value = "";
                  }
                }}
              />
            </label>

            {/* Selected Files List */}
            {files.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>
                    {t("knowledge_base.queued_files", "Selected files")} ({files.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setFiles([])}
                    disabled={isUploading}
                    className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
                  >
                    {t("common.clear_all", "Clear all")}
                  </button>
                </div>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {files.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-card text-card-foreground text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {getFileIcon(file.name)}
                        <div className="flex flex-col min-w-0">
                          <span className="font-medium text-foreground truncate max-w-[320px]">
                            {file.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {formatBytes(file.size)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        disabled={isUploading}
                        className="text-muted-foreground hover:text-foreground p-1 rounded-md"
                        aria-label={t("common.remove", "Remove file")}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <SheetFooter className="border-t border-zinc-200 dark:border-zinc-800 p-4">
            <Button
              type="button"
              variant="outline"
              size="action"
              onClick={() => onOpenChange(false)}
              disabled={isUploading}
            >
              {t("common.cancel", "Cancel")}
            </Button>
            <Button
              type="submit"
              variant="dark"
              size="action"
              disabled={files.length === 0}
              loading={isUploading}
            >
              <Upload className="size-4 me-1.5" />
              {t("knowledge_base.start_indexing", "Upload & Index")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
