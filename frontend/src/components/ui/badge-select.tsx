"use client";

import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface BadgeOption {
  value: string;
  label: string;
  description?: string;
}

export interface BadgeSelectProps {
  value?: string[] | string | null;
  onChange?: (value: string[]) => void;
  options?: BadgeOption[];
  suggestions?: string[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  allowCustom?: boolean;
}

export const DEFAULT_CAPABILITY_OPTIONS: BadgeOption[] = [
  { value: "reasoning", label: "Reasoning", description: "Deep reasoning, step-by-step thinking & logic" },
  { value: "coding", label: "Coding", description: "Code generation, refactoring & debugging" },
  { value: "tools", label: "Tools", description: "Function calling, API execution & MCP tools" },
  { value: "vision", label: "Vision", description: "Image understanding, OCR & multimodal visual inputs" },
  { value: "multimodal", label: "Multimodal", description: "Images, documents, audio & mixed modalities" },
  { value: "analysis", label: "Analysis", description: "Complex data analysis, document parsing & synthesis" },
  { value: "agentic", label: "Agentic", description: "Autonomous task execution and multi-step planning" },
  { value: "math", label: "Math", description: "Advanced mathematics, symbolic computation & STEM" },
  { value: "audio", label: "Audio", description: "Audio understanding, speech processing & synthesis" },
  { value: "speech-text", label: "Speech-to-Text", description: "Voice transcription & conversational speech" },
  { value: "fast-inference", label: "Fast Inference", description: "Low-latency optimized for realtime applications" },
  { value: "long-context", label: "Long Context", description: "Large context window (>= 128k to 2M tokens)" },
  { value: "search", label: "Search", description: "Web search grounding & citation generation" },
  { value: "rag", label: "RAG", description: "Retrieval-augmented generation & semantic search" },
  { value: "cost-effective", label: "Cost Effective", description: "High token economy & throughput" },
  { value: "enterprise", label: "Enterprise", description: "SOC2, zero-retention & enterprise compliance" },
  { value: "classification", label: "Classification", description: "Text classification, routing & labeling" },
  { value: "fill-in-the-middle", label: "Fill-in-the-Middle", description: "IDE code completion and inline infill" },
  { value: "bilingual", label: "Bilingual", description: "High proficiency bilingual / multilingual translation" },
];

export const COMMON_CAPABILITY_SUGGESTIONS: string[] = [
  "reasoning",
  "coding",
  "tools",
  "vision",
  "multimodal",
  "analysis",
  "agentic",
  "fast-inference",
  "long-context",
];

function normalizeArray(val: string[] | string | null | undefined): string[] {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof val === "string") {
    return val.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export function BadgeSelect({
  value,
  onChange,
  options = DEFAULT_CAPABILITY_OPTIONS,
  suggestions = COMMON_CAPABILITY_SUGGESTIONS,
  placeholder = "Select capabilities...",
  searchPlaceholder = "Search or type capability...",
  disabled = false,
  className,
  allowCustom = true,
}: BadgeSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const selectedList = React.useMemo(() => normalizeArray(value), [value]);

  const toggleValue = (itemVal: string) => {
    const clean = itemVal.trim().toLowerCase();
    if (!clean) return;
    const exists = selectedList.includes(clean);
    const next = exists ? selectedList.filter((s) => s !== clean) : [...selectedList, clean];
    onChange?.(next);
  };

  const removeValue = (itemVal: string) => {
    const next = selectedList.filter((s) => s !== itemVal);
    onChange?.(next);
  };

  const filteredOptions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.value.toLowerCase().includes(q) ||
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    );
  }, [options, search]);

  const canAddCustom =
    allowCustom &&
    search.trim().length > 0 &&
    !options.some((o) => o.value.toLowerCase() === search.trim().toLowerCase()) &&
    !selectedList.includes(search.trim().toLowerCase());

  return (
    <div className={cn("space-y-2", className)}>
      {/* Selected Badges Container */}
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background p-2 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
        {selectedList.length === 0 ? (
          <span className="text-xs text-muted-foreground select-none">
            {placeholder}
          </span>
        ) : (
          selectedList.map((item) => (
            <Badge
              key={item}
              variant="secondary"
              className="group inline-flex items-center gap-1 border border-border/80 bg-muted/80 pl-2 pr-1 py-0.5 text-xs font-medium text-foreground transition-all hover:bg-muted"
            >
              <span className="capitalize">{item.replace(/-/g, " ")}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeValue(item);
                  }}
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors"
                  aria-label={`Remove ${item}`}
                >
                  <X className="size-3" />
                </button>
              )}
            </Badge>
          ))
        )}

        {/* Add Capability Popover Button */}
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger
            type="button"
            disabled={disabled}
            className="ms-auto inline-flex items-center gap-1 rounded-md border border-dashed border-border px-2 py-0.5 text-xs font-medium text-muted-foreground hover:border-foreground/30 hover:text-foreground transition-colors"
          >
            <Plus className="size-3.5" />
            <span>Add Capability</span>
            <ChevronDown className="size-3 opacity-60" />
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Positioner
              side="bottom"
              align="end"
              sideOffset={4}
              className="isolate z-[100] outline-none"
            >
              <Popover.Popup className="w-72 sm:w-80 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
                {/* Search Header */}
                <div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-1.5">
                  <Search className="size-4 shrink-0 text-muted-foreground" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (canAddCustom) {
                          toggleValue(search.trim());
                          setSearch("");
                        } else if (filteredOptions.length > 0) {
                          toggleValue(filteredOptions[0].value);
                          setSearch("");
                        }
                      }
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full bg-transparent text-xs placeholder:text-muted-foreground outline-none"
                    autoFocus
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="text-muted-foreground hover:text-foreground rounded p-0.5"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                {/* Option List */}
                <div className="max-h-56 min-h-[120px] overflow-y-auto p-1 space-y-0.5 text-xs">
                  {canAddCustom && (
                    <button
                      type="button"
                      onClick={() => {
                        toggleValue(search.trim());
                        setSearch("");
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-primary font-medium hover:bg-primary/10 transition-colors"
                    >
                      <Plus className="size-3.5" />
                      <span>Add &quot;{search.trim().toLowerCase()}&quot;</span>
                    </button>
                  )}

                  {filteredOptions.length === 0 && !canAddCustom ? (
                    <div className="py-4 text-center text-xs text-muted-foreground">
                      No matching capabilities found.
                    </div>
                  ) : (
                    filteredOptions.map((opt) => {
                      const isSelected = selectedList.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleValue(opt.value)}
                          className={cn(
                            "flex w-full items-start justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/80 focus-visible:bg-muted/80 outline-none cursor-pointer",
                            isSelected && "bg-muted font-medium text-foreground"
                          )}
                        >
                          <div className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate font-medium text-foreground capitalize">
                              {opt.label}
                            </span>
                            {opt.description && (
                              <span className="truncate text-[11px] text-muted-foreground">
                                {opt.description}
                              </span>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center pt-0.5">
                            {isSelected && <Check className="size-3.5 text-primary" />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Footer status & clear */}
                <div className="flex items-center justify-between border-t border-border/80 px-2.5 py-1 text-[11px] text-muted-foreground bg-muted/20 rounded-b-md">
                  <span>{selectedList.length} selected</span>
                  {selectedList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onChange?.([])}
                      className="hover:text-foreground font-medium transition-colors"
                    >
                      Clear all
                    </button>
                  )}
                </div>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>

      {/* Quick Selection Chips */}
      {suggestions.length > 0 && !disabled && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[11px] font-medium text-muted-foreground">Quick pick:</span>
          {suggestions.map((sug) => {
            const isSelected = selectedList.includes(sug);
            return (
              <button
                key={sug}
                type="button"
                onClick={() => toggleValue(sug)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer border",
                  isSelected
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-muted/50 text-muted-foreground border-border hover:bg-muted hover:text-foreground"
                )}
              >
                {isSelected && <Check className="size-3 shrink-0" />}
                <span className="capitalize">{sug.replace(/-/g, " ")}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
