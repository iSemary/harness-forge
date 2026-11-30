"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Activity,
  Bot,
  Building2,
  ChevronRight,
  FolderGit2,
  Hammer,
  LayoutDashboard,
  PlaySquare,
  Plug,
  Search,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { LogoIcon } from "@/components/shared/logo";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  hasSubmenu?: boolean;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: "Platform",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    group: "Workspace",
    items: [
      {
        label: "Projects",
        href: "/dashboard/projects",
        icon: FolderGit2,
        hasSubmenu: true,
      },
      {
        label: "Agents",
        href: "/dashboard/agents",
        icon: Bot,
        hasSubmenu: true,
      },
      {
        label: "Agent Builder",
        href: "/dashboard/agent-builder",
        icon: Hammer,
        badge: "New",
      },
      {
        label: "Executions",
        href: "/dashboard/executions",
        icon: PlaySquare,
      },
      {
        label: "Cloud Connectors",
        href: "/dashboard/cloud-connectors",
        icon: Plug,
      },
    ],
  },
  {
    group: "Administration",
    items: [
      {
        label: "Team Members",
        href: "/dashboard/users",
        icon: Users,
      },
      {
        label: "Roles & Permissions",
        href: "/dashboard/roles",
        icon: Shield,
      },
      {
        label: "Activity Logs",
        href: "/dashboard/activity-logs",
        icon: Activity,
      },
      {
        label: "Settings",
        href: "/dashboard/settings",
        icon: Settings,
      },
    ],
  },
];

interface SidebarProps {
  tenantSlug?: string;
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  tenantSlug,
  isCollapsed,
  isMobileOpen,
}: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentView = searchParams.get("view");

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex flex-col bg-card border-r border-border transition-all duration-200 lg:static",
        isCollapsed ? "w-[68px]" : "w-[252px]",
        isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}
    >
      {/* Brand Header */}
      <div className="h-14 flex items-center px-4 border-b border-border/80 gap-2.5">
        <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0 group">
          <div className="size-8 flex items-center justify-center shrink-0">
            <LogoIcon size={28} />
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1 flex items-center justify-between">
              <div className="truncate">
                <span className="text-sm font-semibold text-foreground tracking-tight block">
                  Harness<span className="text-primary" style={{ color: "var(--primary)" }}>Forge</span>
                </span>
              </div>
              {tenantSlug && (
                <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0 ml-2">
                  @{tenantSlug}
                </Badge>
              )}
            </div>
          )}
        </Link>
      </div>

      {/* Quick Command Trigger */}
      {!isCollapsed && (
        <div className="px-3 pt-3 pb-1">
          <button
            type="button"
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-border bg-zinc-50/60 dark:bg-zinc-900/60 text-xs text-muted-foreground hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors shadow-2xs"
          >
            <div className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span>Search...</span>
            </div>
            <kbd className="inline-flex items-center px-1.5 py-0.5 rounded border border-border bg-white dark:bg-zinc-800 text-[10px] font-mono text-muted-foreground shadow-2xs">
              ⌘K
            </kbd>
          </button>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 px-3 py-3 space-y-5 overflow-y-auto overflow-x-hidden">
        {NAV_GROUPS.map((group) => (
          <div key={group.group} className="space-y-1">
            {!isCollapsed && (
              <div className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">
                {group.group}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const isBaseDashboard = item.href === "/dashboard" && pathname === "/dashboard" && !currentView;
              const isViewMatch = currentView && item.href.includes(`view=${currentView}`);
              const isPathMatch = item.href !== "/dashboard" && pathname.startsWith(item.href);
              const isActive = isBaseDashboard || isViewMatch || isPathMatch;

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  title={isCollapsed ? item.label : undefined}
                  className={cn(
                    "flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all group",
                    isActive
                      ? "bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50 font-semibold shadow-2xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive
                        ? "text-zinc-950 dark:text-zinc-50"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  {!isCollapsed && (
                    <div className="flex-1 flex items-center justify-between min-w-0">
                      <span className="truncate">{item.label}</span>
                      <div className="flex items-center gap-1.5">
                        {item.badge && (
                          <Badge variant="new" className="text-[9px] uppercase tracking-wider">
                            {item.badge}
                          </Badge>
                        )}
                        {item.hasSubmenu && (
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
                        )}
                      </div>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer Info */}
      {!isCollapsed && (
        <div className="p-3 border-t border-border/80 text-[11px] text-muted-foreground flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Workspace Online</span>
          </span>
          <span className="font-mono text-[10px] text-zinc-400">v0.1.0</span>
        </div>
      )}
    </aside>
  );
}
