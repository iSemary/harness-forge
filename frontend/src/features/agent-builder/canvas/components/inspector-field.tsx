"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { InspectorFieldDef } from "../config";
import type { AIModelItem } from "../../types";

interface DynamicInspectorFieldProps {
  field: InspectorFieldDef;
  /** Current raw value from node data (string | number | undefined). */
  value: unknown;
  onChange: (patch: Record<string, unknown>) => void;
  /** Model list for fields with `modelOptions` (llm.model). */
  models?: AIModelItem[];
}

/**
 * One generic renderer for every inspector field. The field definition
 * (config.ts) decides the control; this component only maps kind -> UI and
 * does the same value parsing the old per-type JSX did:
 * number fields parseFloat/parseInt with the field's fallback, selects and
 * textareas pass strings through unchanged.
 */
export function DynamicInspectorField({
  field,
  value,
  onChange,
  models,
}: DynamicInspectorFieldProps) {
  const patch = (next: unknown) => onChange({ [field.key]: next });

  if (field.kind === "select") {
    const options = field.modelOptions
      ? (models ?? []).map((m) => ({
          value: m.model_id,
          label: `${m.name} (${m.model_id})`,
        }))
      : field.options ?? [];
    return (
      <div className="space-y-1">
        <Label className="text-[11px]">{field.label}</Label>
        <Select
          value={String(value ?? field.defaultValue ?? "")}
          onValueChange={(v) => patch(v)}
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem
                key={opt.value}
                value={opt.value}
                className={field.selectItemClassName}
              >
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  if (field.kind === "number") {
    return (
      <div className="space-y-1">
        <Label className="text-[11px]">{field.label}</Label>
        <Input
          type="number"
          step={field.step}
          min={field.min}
          max={field.max}
          value={Number(value ?? field.defaultValue ?? 0)}
          onChange={(e) => {
            const parsed = field.integer
              ? Number.parseInt(e.target.value, 10)
              : Number.parseFloat(e.target.value);
            patch(parsed || field.numberFallback || 0);
          }}
          className="h-8 text-xs tabular-nums"
        />
      </div>
    );
  }

  if (field.kind === "textarea") {
    return (
      <div className="space-y-1">
        <Label className="text-[11px]">{field.label}</Label>
        <Textarea
          rows={field.rows ?? 4}
          value={String(value ?? "")}
          onChange={(e) => patch(e.target.value)}
          className="text-xs resize-none"
        />
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <Label className="text-[11px]">{field.label}</Label>
      <Input
        value={String(value ?? "")}
        onChange={(e) => patch(e.target.value)}
        className={cn("h-8 text-xs", field.mono && "font-mono")}
      />
    </div>
  );
}
