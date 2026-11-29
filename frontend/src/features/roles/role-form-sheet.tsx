"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Shield } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import PermissionMatrix from "@/components/permission-matrix";
import { createRole, getRole, updateRole } from "./api";
import type { Role } from "./types";
import { useI18n } from "@/context/i18n-context";

interface RoleFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roleId?: string | null;
  onSuccess: () => void;
}

export function RoleFormSheet({
  open,
  onOpenChange,
  roleId,
  onSuccess,
}: RoleFormSheetProps) {
  const { t } = useI18n();
  const isEditing = Boolean(roleId);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isProtected, setIsProtected] = useState(false);

  useEffect(() => {
    if (!open) {
      setName("");
      setDescription("");
      setSelectedPermissions([]);
      setIsProtected(false);
      return;
    }

    if (roleId) {
      setLoading(true);
      getRole(roleId)
        .then((role: Role) => {
          setName(role.name);
          setDescription(role.description || "");
          setSelectedPermissions(role.permissions?.map((p) => p.id) || []);
          setIsProtected(role.is_protected);
        })
        .catch(() => {
          toast.error("Failed to load role details.");
          onOpenChange(false);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [open, roleId, onOpenChange]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Role name is required.");
      return;
    }

    setSaving(true);
    try {
      if (isEditing && roleId) {
        await updateRole(roleId, {
          name: name.trim(),
          description: description.trim() || undefined,
          permissions: selectedPermissions,
        });
        toast.success("Role updated successfully.");
      } else {
        await createRole({
          name: name.trim(),
          description: description.trim() || undefined,
          permissions: selectedPermissions,
        });
        toast.success("Role created successfully.");
      }
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string; message?: string } } })?.response
          ?.data?.detail ||
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to save role.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent widthPreset="lg" className="flex flex-col gap-0 p-0 sm:max-w-3xl">
        <SheetHeader className="px-6 py-4 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 text-foreground">
              <Shield className="size-4" />
            </div>
            <div>
              <SheetTitle className="text-sm font-semibold tracking-tight text-foreground">
                {isEditing
                  ? t("roles.edit_title", "Edit Role")
                  : t("roles.create_title", "New Role")}
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                {isEditing
                  ? t("roles.edit_desc", "Configure role details and fine-tune permission grants.")
                  : t("roles.create_desc", "Define a new workspace role and assign module permissions.")}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 gap-2 text-muted-foreground">
            <DotmSquare4 size={28} />
            <span className="text-xs">Loading role details...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Basic Fields */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-1">
                  <Label htmlFor="role-name" className="text-xs font-medium text-foreground">
                    Role Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="role-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={saving || isProtected}
                    placeholder="e.g. Content Editor"
                    className="h-9 text-xs"
                    required
                  />
                  {isProtected && (
                    <p className="text-[10px] text-muted-foreground">
                      This system role is protected and its name cannot be renamed.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="role-description" className="text-xs font-medium text-foreground">
                    Description
                  </Label>
                  <Textarea
                    id="role-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={saving || isProtected}
                    placeholder="Brief description of the responsibilities associated with this role"
                    rows={2}
                    className="text-xs resize-none"
                  />
                </div>
              </div>

              {/* Permission Matrix */}
              <div className="space-y-2 pt-2 border-t border-border/80">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium text-foreground">
                    Permissions & Access Matrix
                  </Label>
                  <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                    {selectedPermissions.length} selected
                  </span>
                </div>
                <div className="border border-border/80 rounded-lg p-3 bg-zinc-50/50 dark:bg-zinc-900/30">
                  <PermissionMatrix
                    selectedIds={selectedPermissions}
                    onChange={setSelectedPermissions}
                    disabled={saving || isProtected}
                  />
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
              {!isProtected && (
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving}
                  className="h-8 text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {saving && <DotmSquare4 size={14} className="mr-1.5" />}
                  {isEditing ? "Save Changes" : "Create Role"}
                </Button>
              )}
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
