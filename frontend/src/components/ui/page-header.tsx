"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ElementType, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ElementType<{ className?: string }>;
  breadcrumbs?: BreadcrumbItem[];
  actions?: ReactNode;
  tabs?: ReactNode;
  className?: string;
}

function humanizeSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function deriveBreadcrumbs(
  pathname: string | null,
  title: ReactNode,
  t: (key: string, fallback?: string) => string
): BreadcrumbItem[] {
  if (!pathname || pathname === "/dashboard" || pathname === "/dashboard/") {
    return [];
  }
  const segments = pathname.split("/").filter(Boolean);
  const nonDash = segments.filter((s) => s !== "dashboard");
  if (nonDash.length === 0) return [];

  const lastSegment = nonDash[nonDash.length - 1];
  const titleString = typeof title === "string" ? title : undefined;
  return [
    { label: t("nav.dashboard", "Dashboard"), href: "/dashboard" },
    { label: titleString || humanizeSlug(lastSegment) },
  ];
}

export function PageHeader({
  title,
  subtitle,
  icon: Icon,
  breadcrumbs,
  actions,
  tabs,
  className,
}: PageHeaderProps) {
  const pathname = usePathname();
  const { t } = useI18n();
  const crumbs = breadcrumbs ?? deriveBreadcrumbs(pathname, title, t);

  return (
    <div className={cn("space-y-4", className)}>
      {crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {crumbs.map((crumb, idx) => {
            const isLast = idx === crumbs.length - 1;
            return (
              <span key={`${crumb.label}-${idx}`} className="flex items-center gap-1.5">
                {idx > 0 && <ChevronRight className="size-3 text-muted-foreground/60 shrink-0 rtl:rotate-180" />}
                {crumb.href && !isLast ? (
                  <Link
                    href={crumb.href}
                    className="transition-colors hover:text-foreground hover:underline"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className={cn(isLast ? "font-medium text-foreground" : "")}
                  >
                    {crumb.label}
                  </span>
                )}
              </span>
            );
          })}
        </nav>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className={cn("flex", subtitle ? "gap-3 items-start" : "gap-2 items-center")}>
          {Icon && (
            <Icon className={cn("text-primary shrink-0", subtitle ? "size-7 mt-0.5" : "size-6")} />
          )}
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">{title}</h1>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
        </div>

        {actions && (
          <div className="ms-auto flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {actions}
          </div>
        )}
      </div>

      {tabs}
    </div>
  );
}
