# Localization, RTL & Shared Utilities Templates

## 1. Client Component Translation Pattern (`useI18n`)

```tsx
"use client";

import * as React from "react";
import { useI18n } from "@/context/i18n-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function StatusIndicator({ status }: { status: "active" | "draft" | "inactive" }) {
  const { t, locale, isRTL } = useI18n();

  return (
    <div className="flex items-center gap-2">
      <Badge
        variant={status === "active" ? "success" : "secondary"}
        size="sm"
        className="h-5 text-[10px] capitalize"
      >
        {t(`common.${status}`, status)}
      </Badge>

      <span className="text-xs text-muted-foreground">
        {t("dashboard.current_locale", "Language: {locale}", { locale: locale.toUpperCase() })}
      </span>
    </div>
  );
}
```

---

## 2. Backend Catalog Registration (`backend/app/modules/localization/catalog.py`)

```python
DEFAULT_TRANSLATIONS: dict[str, dict[str, dict[str, str]]] = {
    "feature_group": {
        "title": {
            "en": "Feature Title",
            "ar": "عنوان الميزة",
            "fr": "Titre de la fonctionnalité",
        },
        "description": {
            "en": "Feature Description and summary",
            "ar": "وصف وملخص الميزة",
            "fr": "Description et résumé de la fonctionnalité",
        },
        "action_submit": {
            "en": "Submit Action",
            "ar": "إرسال الإجراء",
            "fr": "Soumettre l'action",
        },
    },
}
```

Seed to database and bump catalog version:
```bash
docker exec harnessforge_backend python scripts/utilities_seed.py
```

---

## 3. Server-Side SSR Hydration Layout (`frontend/src/app/layout.tsx`)

```tsx
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Inter } from "next/font/google";
import { cn } from "@/lib/utils";
import { I18nProvider } from "@/context/i18n-context";
import type { LocaleCode } from "@/lib/i18n-cache";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("hf_locale")?.value || "en";
  const locale = (["en", "ar", "fr"].includes(localeCookie) ? localeCookie : "en") as LocaleCode;
  const isRTL = locale === "ar";
  const dir = isRTL ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir} className={cn(inter.variable, isRTL && "rtl")} suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased text-foreground">
        <I18nProvider initialLocale={locale}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
```

---

## 4. RTL Navigation & Directional Chevron Rotation

```tsx
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/context/i18n-context";

export function NavigationLink({ label, href }: { label: string; href: string }) {
  const { isRTL } = useI18n();

  return (
    <Button
      variant="ghost"
      className="w-full justify-between ps-3 pe-2 text-start"
      asChild
    >
      <a href={href}>
        <span>{label}</span>
        {/* Logical icon rotation in RTL */}
        <ChevronRight className="size-4 rtl:rotate-180 text-muted-foreground" />
      </a>
    </Button>
  );
}
```

---

## 5. Recently Opened Sidebar Tabs Registration

```tsx
import { recordRecentPage } from "@/lib/recent-pages";

// When navigating or mounting a page:
recordRecentPage({
  title: "AI Models",
  href: "/dashboard/models",
  translationKey: "nav.models",
  icon: "Cpu",
});
```
