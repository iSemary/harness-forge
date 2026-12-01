"use client";

import type { FormEvent } from "react";
import { Lock, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { USER_FORM_FIELDS, formatRoleName, type UserFormFieldDef, type UserFormFieldId } from "../config";
import type { Role } from "@/features/roles/types";

export interface UserFormValues {
  name: string;
  email: string;
  password: string;
  roleIds: string[];
}

interface UserFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingUserId: string | null;
  values: UserFormValues;
  onValuesChange: (patch: Partial<UserFormValues>) => void;
  roles: Role[];
  saving: boolean;
  onSubmit: (e: FormEvent) => void;
}

/** One dynamic renderer for the create/edit form fields from USER_FORM_FIELDS. */
function UserFormField({
  def,
  editing,
  value,
  disabled,
  onChange,
}: {
  def: UserFormFieldDef;
  editing: boolean;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const required = def.required(editing);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={def.inputId} className="text-xs font-medium text-foreground">
        {def.label(editing)}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      <Input
        id={def.inputId}
        type={def.type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={def.placeholder}
        className="h-9 text-xs"
        required={required}
        minLength={def.minLength}
      />
    </div>
  );
}

/** Create / edit member sheet. Text fields come from USER_FORM_FIELDS; the role list is role data. */
export function UserFormSheet({
  open,
  onOpenChange,
  editingUserId,
  values,
  onValuesChange,
  roles,
  saving,
  onSubmit,
}: UserFormSheetProps) {
  const editing = editingUserId !== null;
  const fieldValue: Record<string, string> = {
    full_name: values.name,
    email: values.email,
    password: values.password,
  };
  const fieldPatchKey: Record<UserFormFieldId, "name" | "email" | "password"> = {
    full_name: "name",
    email: "email",
    password: "password",
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent widthPreset="md" className="flex flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="px-6 py-4 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
              <UserPlus className="size-4 text-foreground" />
            </div>
            <div>
              <SheetTitle className="text-sm font-semibold text-foreground">
                {editingUserId ? "Edit Team Member" : "New Team Member"}
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                {editingUserId
                  ? "Update team member details and assigned workspace roles."
                  : "Add a new team member and grant their initial RBAC roles."}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={onSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {USER_FORM_FIELDS.map((def) => {
              const patchKey = fieldPatchKey[def.id];
              return (
                <UserFormField
                  key={def.id}
                  def={def}
                  editing={editing}
                  value={fieldValue[def.id]}
                  disabled={saving}
                  onChange={(value) => {
                    const patch: Partial<UserFormValues> = {};
                    patch[patchKey] = value;
                    onValuesChange(patch);
                  }}
                />
              );
            })}

            {/* Roles Selection */}
            <div className="space-y-2 pt-2 border-t border-border/80">
              <Label className="text-xs font-medium text-foreground">
                Assigned Roles <span className="text-destructive">*</span>
              </Label>
              <div className="space-y-2">
                {roles.map((role) => {
                  const isChecked = values.roleIds.includes(role.id);
                  return (
                    <label
                      key={role.id}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border/80 bg-card hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <Checkbox
                          checked={isChecked}
                          disabled={saving}
                          onCheckedChange={() => {
                            onValuesChange({
                              roleIds: isChecked
                                ? values.roleIds.filter((id) => id !== role.id)
                                : [...values.roleIds, role.id],
                            });
                          }}
                        />
                        <div className="flex flex-col">
                          <span className="text-xs font-medium text-foreground capitalize">
                            {formatRoleName(role.name)}
                          </span>
                          {role.description && (
                            <span className="text-[10px] text-muted-foreground line-clamp-1">
                              {role.description}
                            </span>
                          )}
                        </div>
                      </div>
                      {role.is_protected ? (
                        <Badge variant="secondary" className="gap-1 text-[10px] h-5 font-normal">
                          <Lock className="size-2.5" />
                          System
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] h-5 font-normal">
                          Custom
                        </Badge>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <SheetFooter className="px-6 py-3 border-t border-border/80 bg-zinc-50/40 dark:bg-zinc-900/40 flex items-center justify-end gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={saving}
              className="h-8 text-xs font-medium"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving || values.roleIds.length === 0}
              className="h-8 text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {saving && <DotmSquare4 size={14} className="mr-1.5" />}
              {editingUserId ? "Save Changes" : "Create Member"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
