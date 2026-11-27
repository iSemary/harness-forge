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
  return (
    <Sheet open={state.open} onOpenChange={state.setOpen}>
      <SheetContent widthPreset={config.sheetWidth ?? "default"}>
        <form onSubmit={(e) => void state.submit(e)} className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>
              {state.isEditing ? `Edit ${config.title}` : config.createLabel}
            </SheetTitle>
            <SheetDescription>
              {state.isEditing
                ? `Update details for this ${config.title.toLowerCase()} record.`
                : `Create a new ${config.title.toLowerCase()} record.`}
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

                  {field.type === "select" && field.options ? (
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
              Cancel
            </Button>
            <Button type="submit" loading={state.submitting} disabled={state.submitting}>
              {state.isEditing ? "Save Changes" : config.createLabel}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
