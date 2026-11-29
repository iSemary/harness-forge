"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SearchablePaginatedSelect } from "@/components/ui/searchable-paginated-select";
import { BadgeSelect } from "@/components/ui/badge-select";
import { MediaUploader } from "@/components/media-uploader";
import { useI18n } from "@/context/i18n-context";
import type { UploadedMedia } from "@/lib/media";
import type { SimpleCRUDConfig } from "@/components/crud-types";

export interface CrudFormState {
  open: boolean;
  isEditing: boolean;
  values: Record<string, unknown>;
  errors: Record<string, string>;
  submitting: boolean;
  setOpen: (open: boolean) => void;
  setValue: (name: string, value: unknown) => void;
  submit: (e: React.FormEvent) => Promise<void>;
}

export function CrudFormSheet<T extends { uuid: string }>({
  config,
  state,
}: {
  config: SimpleCRUDConfig<T>;
  state: CrudFormState;
}) {
  const { t } = useI18n();

  return (
    <Sheet open={state.open} onOpenChange={state.setOpen}>
      <SheetContent
        widthPreset={config.sheetWidth ?? "default"}
        storageKey={`hf_sheet_width_${config.persistenceKey || "crud"}`}
      >
        <form onSubmit={(e) => void state.submit(e)} className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>
              {state.isEditing
                ? `${t("common.edit", "Edit")} ${t(`nav.${config.persistenceKey}`, config.title)}`
                : config.createLabel
                ? t(
                    `common.new_${config.persistenceKey.endsWith("s") ? config.persistenceKey.slice(0, -1) : config.persistenceKey}`,
                    config.createLabel
                  )
                : t("common.create", "Create")}
            </SheetTitle>
            <SheetDescription>
              {state.isEditing
                ? t("common.update_details", `Update details for this record.`)
                : t("common.create_new_record", `Create a new record.`)}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {config.fields.map((field) => {
              const val = state.values[field.name];
              const err = state.errors[field.name];
              const disabled = state.submitting || (state.isEditing && field.disabledOnEdit);

              if (field.type === "switch") {
                return (
                  <div
                    key={field.name}
                    className="flex items-center justify-between rounded-lg border border-border p-3"
                  >
                    <div className="space-y-0.5">
                      <Label htmlFor={`field-${field.name}`}>{field.label}</Label>
                      {field.helperText && (
                        <p className="text-xs text-muted-foreground">{field.helperText}</p>
                      )}
                    </div>
                    <Switch
                      id={`field-${field.name}`}
                      checked={Boolean(val)}
                      disabled={disabled}
                      onCheckedChange={(checked) => state.setValue(field.name, checked)}
                    />
                  </div>
                );
              }

              return (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor={`field-${field.name}`}>
                    {field.label}
                    {field.required && <span className="text-destructive">*</span>}
                  </Label>

                  {field.type === "badge-select" || field.type === "multi-select" ? (
                    <BadgeSelect
                      value={val as string[] | string | undefined}
                      onChange={(next) => state.setValue(field.name, next)}
                      options={field.badgeOptions}
                      suggestions={field.badgeSuggestions}
                      placeholder={field.placeholder ?? `Select ${field.label}...`}
                      searchPlaceholder={field.searchPlaceholder ?? `Search or add ${field.label}...`}
                      disabled={disabled}
                    />
                  ) : field.type === "async-select" && field.fetchOptions ? (
                    <SearchablePaginatedSelect
                      value={val !== undefined && val !== null ? String(val) : undefined}
                      onChange={(next) => state.setValue(field.name, next ?? "")}
                      placeholder={field.placeholder ?? `Select ${field.label}`}
                      searchPlaceholder={field.searchPlaceholder ?? `Search ${field.label}...`}
                      fetchPage={field.fetchOptions}
                      resolveOption={field.resolveOption}
                      getOptionValue={(item: any) =>
                        field.getOptionValue ? field.getOptionValue(item) : String(item.value || item.id || item)
                      }
                      getOptionLabel={(item: any) =>
                        field.getOptionLabel ? field.getOptionLabel(item) : String(item.label || item.name || item)
                      }
                      getOptionDescription={(item: any) =>
                        field.getOptionDescription ? field.getOptionDescription(item) : item.description
                      }
                      getOptionBadge={(item: any) =>
                        field.getOptionBadge ? field.getOptionBadge(item) : item.badge || item.provider
                      }
                      pageSize={field.pageSize ?? 10}
                      disabled={disabled}
                      size="default"
                      allowClear={!field.required}
                    />
                  ) : field.type === "select" && field.options ? (
                    <Select
                      value={String(val ?? "")}
                      onValueChange={(next) => state.setValue(field.name, next)}
                      disabled={disabled}
                    >
                      <SelectTrigger id={`field-${field.name}`} className="w-full">
                        <SelectValue placeholder={field.placeholder ?? `Select ${field.label}`} />
                      </SelectTrigger>
                      <SelectContent>
                        {field.options.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : field.type === "media" ? (
                    <MediaUploader
                      value={
                        val && typeof val === "object"
                          ? (val as UploadedMedia)
                          : val
                          ? { id: String(val), uuid: String(val), url: String(val) }
                          : null
                      }
                      onChange={(media) => state.setValue(field.name, media ? media.url : "")}
                      accept={field.accept || "image/*"}
                      maxSize={field.maxSizeMb ?? 10}
                      variant={field.mediaVariant ?? "card"}
                      aspectHint={field.aspectHint}
                      hint={field.helperText}
                      disabled={disabled}
                    />
                  ) : field.type === "textarea" ? (
                    <Textarea
                      id={`field-${field.name}`}
                      value={String(val ?? "")}
                      placeholder={field.placeholder}
                      disabled={disabled}
                      aria-invalid={Boolean(err)}
                      onChange={(e) => state.setValue(field.name, e.target.value)}
                    />
                  ) : (
                    <Input
                      id={`field-${field.name}`}
                      type={field.type === "number" ? "number" : field.type === "url" ? "url" : "text"}
                      step={field.type === "number" ? "any" : undefined}
                      value={val === undefined || val === null ? "" : String(val)}
                      placeholder={field.placeholder}
                      disabled={disabled}
                      aria-invalid={Boolean(err)}
                      onChange={(e) =>
                        state.setValue(
                          field.name,
                          field.type === "number"
                            ? e.target.value === ""
                              ? ""
                              : Number(e.target.value)
                            : e.target.value
                        )
                      }
                    />
                  )}

                  {field.helperText && !err && (
                    <p className="text-xs text-muted-foreground">{field.helperText}</p>
                  )}
                  {err && <p className="text-xs text-destructive">{err}</p>}
                </div>
              );
            })}
          </div>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => state.setOpen(false)}
              disabled={state.submitting}
            >
              {t("common.cancel", "Cancel")}
            </Button>
            <Button type="submit" loading={state.submitting} disabled={state.submitting}>
              {state.isEditing
                ? t("common.save_changes", "Save Changes")
                : config.createLabel
                ? t(
                    `common.new_${config.persistenceKey.endsWith("s") ? config.persistenceKey.slice(0, -1) : config.persistenceKey}`,
                    config.createLabel
                  )
                : t("common.create", "Create")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
