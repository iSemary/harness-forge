"use client";

import * as React from "react";
import { Check, Globe, Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/context/i18n-context";

export function LanguageSwitcher() {
  const { locale, setLocale, languages, t } = useI18n();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
            aria-label={t("languages.switch_language", "Switch language")}
          />
        }
      >
        <Languages className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Globe className="size-3.5" />
          <span>{t("languages.title", "Languages")}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {languages.map((lang) => {
          const isSelected = locale === lang.code;
          return (
            <DropdownMenuItem
              key={lang.code}
              onClick={() => void setLocale(lang.code)}
              className="flex items-center justify-between text-xs cursor-pointer py-1.5"
            >
              <div className="flex flex-col">
                <span className={isSelected ? "font-semibold text-primary" : "font-normal"}>
                  {lang.native_name}
                </span>
                <span className="text-[10px] text-muted-foreground">{lang.name}</span>
              </div>
              {isSelected && <Check className="size-3.5 text-primary ms-2 shrink-0" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
