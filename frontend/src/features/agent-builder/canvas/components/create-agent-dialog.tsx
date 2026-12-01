"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/context/i18n-context";
import type { AIModelItem } from "../../types";

interface CreateAgentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  models: AIModelItem[];
  onCreateAgent: (payload: { name: string; role: string; model: string }) => Promise<void>;
}

/**
 * Quick-create agent dialog. Owns its form state and submit logic
 * (trim name, default role, reset name and close on success) exactly as
 * the old inline dialog in workflow-canvas.tsx did.
 */
export function CreateAgentDialog({
  open,
  onOpenChange,
  models,
  onCreateAgent,
}: CreateAgentDialogProps) {
  const { t } = useI18n();
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("Autonomous Workflow Agent");
  const [newModel, setNewModel] = useState(models[0]?.model_id || "gpt-4o");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setIsCreating(true);
    try {
      await onCreateAgent({
        name: newName.trim(),
        role: newRole.trim() || "Workflow Agent",
        model: newModel || "gpt-4o",
      });
      onOpenChange(false);
      setNewName("");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("agent_builder.new_agent", "New Agent")}</DialogTitle>
          <DialogDescription>
            Create a new agent to persist and test this visual workflow.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCreateSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="builder-agent-name">Name</Label>
            <Input
              id="builder-agent-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Support Triage Agent"
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="builder-agent-role">Role</Label>
            <Input
              id="builder-agent-role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder="e.g. Customer Support"
            />
          </div>
          <div className="space-y-1">
            <Label>Default Model</Label>
            <Select value={newModel} onValueChange={(v) => v && setNewModel(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {models.map((m) => (
                  <SelectItem key={m.model_id} value={m.model_id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("common.cancel", "Cancel")}
            </Button>
            <Button type="submit" disabled={isCreating || !newName.trim()} className="gap-1.5">
              {isCreating && <DotmSquare4 className="size-3.5" />}
              <span>{t("common.create", "Create")}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
