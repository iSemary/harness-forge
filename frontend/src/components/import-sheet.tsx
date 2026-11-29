"use client";

import * as React from "react";
import { FileUp } from "lucide-react";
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
import { errorMessage } from "@/lib/error-copy";

export function ImportSheet({
  open,
  onOpenChange,
  title,
  onImport,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  onImport: (file: File) => Promise<{ imported: number; errors: string[] }>;
  onSuccess: () => void;
}) {
  const { t } = useI18n();
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      const res = await onImport(file);
      toast.success(
        `${t("common.import", "Imported")} ${res.imported} ${t("common.records", "record(s)")}`
      );
      if (res.errors?.length) {
        toast.warning(`${res.errors.length} row(s) skipped`);
      }
      setFile(null);
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(errorMessage(err, "Import failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent widthPreset="sm" storageKey="hf_sheet_width_import">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>
              {t("common.import", "Import")} {title}
            </SheetTitle>
            <SheetDescription>
              {t(
                "common.import_description",
                "Upload a CSV file with column headers matching this resource."
              )}
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 p-6 space-y-4">
            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center cursor-pointer hover:bg-muted/50 transition-colors">
              <FileUp className="size-8 text-muted-foreground" />
              <span className="text-sm font-medium">
                {file ? file.name : t("common.choose_csv", "Choose a CSV file")}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("common.csv_hint", "UTF-8 CSV up to 10 MB")}
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              {t("common.cancel", "Cancel")}
            </Button>
            <Button type="submit" disabled={!file || busy} loading={busy}>
              {t("common.import_csv", "Import CSV")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
