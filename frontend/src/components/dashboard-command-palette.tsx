"use client";

import * as React from "react";
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { Search, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { useI18n } from "@/context/i18n-context";

export interface CommandPaletteItem {
  href: string;
  label: string;
  icon: LucideIcon;
  group?: string;
  translationKey?: string;
}

export function useCommandPaletteShortcut(onToggle: () => void) {
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onToggle();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onToggle]);
}

export function DashboardCommandPalette({
  open,
  onOpenChange,
  items,
  placeholder,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CommandPaletteItem[];
  placeholder?: string;
}) {
  const router = useRouter();
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-lg" showCloseButton={false}>
        <DialogHeader className="sr-only">
          <DialogTitle>{t("common.commands", "Command Palette")}</DialogTitle>
        </DialogHeader>
        <Command className="flex flex-col bg-popover text-popover-foreground">
          <div className="flex items-center border-b border-border px-3">
            <Search className="me-2 size-4 shrink-0 text-muted-foreground" />
            <Command.Input
              placeholder={placeholder || t("common.search_pages", "Search pages and actions...")}
              className="flex h-11 w-full bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Command.List className="max-h-72 overflow-y-auto p-1.5">
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
              {t("common.no_matching_pages", "No matching pages found.")}
            </Command.Empty>
            <Command.Group heading={t("nav.section_navigation", "Navigation")} className="px-1 py-1 text-xs font-medium text-muted-foreground">
              {items.map((item) => {
                const Icon = item.icon;
                const displayLabel = item.translationKey ? t(item.translationKey, item.label) : item.label;
                return (
                  <Command.Item
                    key={item.href}
                    value={`${displayLabel} ${item.label} ${item.href}`}
                    onSelect={() => {
                      onOpenChange(false);
                      router.push(item.href);
                    }}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                  >
                    <Icon className="size-4 text-muted-foreground" />
                    <span>{displayLabel}</span>
                  </Command.Item>
                );
              })}
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
