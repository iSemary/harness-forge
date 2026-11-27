"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  Building2,
  Clock,
  FolderGit2,
  Hammer,
  LayoutDashboard,
  Lock,
  LogOut,
  PlaySquare,
  Plus,
  Search,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { AuthProvider, useAuth } from "@/context/auth-context";
import {
  DashboardCommandPalette,
  useCommandPaletteShortcut,
  type CommandPaletteItem,
} from "@/components/dashboard-command-palette";
import { LanguageSwitcher } from "@/components/language-switcher";
import { NotificationHeaderMenu } from "@/components/notification-header-menu";
import { ThemeToggleIcon } from "@/components/theme-toggle-icon";
import { UserNavMenu } from "@/components/user-nav-menu";
import { LogoIcon } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { readRecentPages, recordRecentPage, type RecentPage } from "@/lib/recent-pages";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: "Main",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Workspace",
    items: [
      { href: "/dashboard/projects", label: "Projects", icon: FolderGit2, permission: "projects:read" },
      { href: "/dashboard/agents", label: "Agents", icon: Bot, permission: "agents:read" },
      { href: "/dashboard/agent-builder", label: "Agent Builder", icon: Hammer, permission: "agents:read" },
      { href: "/dashboard/executions", label: "Executions", icon: PlaySquare, permission: "executions:read" },
    ],
  },
  {
    title: "Administration",
    items: [
      { href: "/dashboard/tenants", label: "Tenants", icon: Building2, permission: "tenants:read" },
      { href: "/dashboard/settings", label: "Settings", icon: Settings, permission: "settings:read" },
    ],
  },
];

function DashboardShellInner({
  tenantSlug,
  children,
}: {
  tenantSlug?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, isAuthenticated, hasPermission, logout } = useAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [recentPages, setRecentPages] = useState<RecentPage[]>([]);

  useCommandPaletteShortcut(() => setPaletteOpen((o) => !o));

  const visibleSections = useMemo(
    () =>
      NAV_SECTIONS.map((s) => ({
        ...s,
        items: s.items.filter((item) => hasPermission(item.permission)),
      })).filter((s) => s.items.length > 0),
    [hasPermission]
  );

  const commandItems = useMemo<CommandPaletteItem[]>(() => {
    const out: CommandPaletteItem[] = [];
    for (const section of visibleSections) {
      for (const item of section.items) {
        out.push({ href: item.href, label: item.label, icon: item.icon, group: section.title });
      }
    }
    return out;
  }, [visibleSections]);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      const next = encodeURIComponent(pathname || "/dashboard");
      router.replace(`/login?next=${next}`);
    }
  }, [loading, isAuthenticated, pathname, router]);

  useEffect(() => {
    if (!pathname) return;
    const match = commandItems.find((i) => i.href === pathname);
    if (match) {
      setRecentPages(recordRecentPage(match.href, match.label));
    } else {
      setRecentPages(readRecentPages());
    }
  }, [pathname, commandItems]);

  if (loading || !isAuthenticated) {
    return (
      <div className="flex min-h-svh bg-background">
        <aside className="hidden md:flex w-64 flex-col border-r border-sidebar-border bg-sidebar p-3 space-y-4">
          <div className="flex items-center gap-2 px-2 py-1.5">
            <Skeleton className="size-8 rounded-lg" />
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
          <div className="space-y-2 pt-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2.5 px-2 py-1.5">
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-3.5 flex-1" />
              </div>
            ))}
          </div>
        </aside>

        <div className="flex-1 flex flex-col">
          <header className="h-14 border-b border-border flex items-center justify-between px-6">
            <div className="flex items-center gap-3">
              <Skeleton className="size-7 rounded" />
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-44 rounded-md" />
              <Skeleton className="size-8 rounded-md" />
              <Skeleton className="size-8 rounded-md" />
            </div>
          </header>
          <main className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1.5">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-64" />
              </div>
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Skeleton className="h-28 rounded-xl" />
              <Skeleton className="h-28 rounded-xl" />
              <Skeleton className="h-28 rounded-xl" />
            </div>
            <Skeleton className="h-72 rounded-xl" />
          </main>
        </div>
      </div>
    );
  }

  const workspaceName = tenantSlug ? `${tenantSlug} Workspace` : "HarnessForge";
  const isPathActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname?.startsWith(href) ?? false;

  return (
    <TooltipProvider delay={200}>
      <DashboardCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={commandItems}
      />

      <SidebarProvider>
        <Sidebar collapsible="icon">
          <SidebarHeader className="h-14 justify-center border-b border-sidebar-border px-2 py-1.5">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  size="lg"
                  render={<Link href="/dashboard" />}
                  className="h-10 gap-2"
                >
                  <div className="flex size-8 shrink-0 items-center justify-center">
                    <LogoIcon size={28} />
                  </div>
                  <span className="min-w-0 flex-1 truncate text-start text-sm font-semibold leading-tight capitalize">
                    {workspaceName}
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>

          <SidebarContent>
            {recentPages.length > 0 && (
              <SidebarGroup>
                <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Recently Opened
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {recentPages.slice(0, 3).map((recent) => (
                      <SidebarMenuItem key={recent.href}>
                        <SidebarMenuButton
                          size="sm"
                          isActive={pathname === recent.href}
                          tooltip={recent.label}
                          render={<Link href={recent.href} />}
                        >
                          <Clock className="size-3.5 text-muted-foreground" />
                          <span>{recent.label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}

            {visibleSections.map((section) => (
              <SidebarGroup key={section.title}>
                <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {section.title}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <SidebarMenuItem key={item.href}>
                          <SidebarMenuButton
                            isActive={isPathActive(item.href)}
                            tooltip={item.label}
                            render={<Link href={item.href} />}
                          >
                            <Icon />
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </SidebarContent>

          <SidebarFooter className="border-t border-sidebar-border p-2 group-data-[collapsible=icon]:gap-1.5">
            <UserNavMenu
              displayName={user?.full_name}
              email={user?.email}
              role={user?.role}
              onLogout={() => void logout()}
              variant="sidebar"
            />
            <div className="flex min-w-0 gap-2 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="action"
                title="Logout"
                className="min-w-0 flex-1 gap-1.5 border-sidebar-border px-2 text-xs group-data-[collapsible=icon]:h-9 group-data-[collapsible=icon]:w-full group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
                onClick={() => void logout()}
              >
                <LogOut className="size-3.5 shrink-0" />
                <span className="truncate group-data-[collapsible=icon]:sr-only">Logout</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="action"
                title="Quick Command"
                className="min-w-0 flex-1 gap-1.5 border-sidebar-border px-2 text-xs group-data-[collapsible=icon]:h-9 group-data-[collapsible=icon]:w-full group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
                onClick={() => setPaletteOpen(true)}
              >
                <Lock className="size-3.5 shrink-0" />
                <span className="truncate group-data-[collapsible=icon]:sr-only">Commands</span>
              </Button>
            </div>
          </SidebarFooter>
          <SidebarRail />
        </Sidebar>

        <SidebarInset className="flex max-h-svh flex-col overflow-hidden">
          <header className="relative flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/80">
            <div className="flex min-w-0 items-center gap-3">
              <SidebarTrigger className="-ms-1 shrink-0" />
              <Button
                type="button"
                variant="outline"
                size="action"
                render={<Link href="/dashboard/projects" />}
                className="shrink-0 gap-1.5 border-border/70 px-2.5 text-xs sm:px-3 sm:text-sm"
              >
                <Plus className="size-4" />
                <span className="hidden 2xl:inline">New Project</span>
              </Button>
            </div>

            <div className="flex min-w-0 flex-1 items-center justify-start xl:hidden">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPaletteOpen(true)}
                className="h-9 w-full max-w-[27rem] justify-start gap-1.5 border-border/70 px-2.5 text-xs"
              >
                <Search className="size-4 shrink-0 opacity-70" />
                <span className="truncate text-muted-foreground">Search workspace...</span>
                <kbd className="pointer-events-none ms-auto hidden h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-foreground/80 sm:inline-flex">
                  ⌘K
                </kbd>
              </Button>
            </div>

            <div className="pointer-events-none absolute inset-y-0 start-0 end-0 z-10 hidden items-center justify-center px-4 xl:flex">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPaletteOpen(true)}
                className="pointer-events-auto h-9 w-full max-w-[26rem] justify-start gap-1.5 border-border/70 px-2.5 text-xs"
              >
                <Search className="size-4 shrink-0 opacity-70" />
                <span className="truncate text-muted-foreground">Search workspace...</span>
                <kbd className="pointer-events-none ms-auto inline-flex h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-foreground/80">
                  ⌘K
                </kbd>
              </Button>
            </div>

            <div className="flex min-w-0 shrink-0 items-center gap-2">
              <div className="hidden md:flex items-center gap-1">
                <LanguageSwitcher />
                <ThemeToggleIcon />
              </div>
              <NotificationHeaderMenu />
              <UserNavMenu
                displayName={user?.full_name}
                email={user?.email}
                role={user?.role}
                onLogout={() => void logout()}
                variant="header"
              />
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-muted/20">
            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
              <div className="flex-1 rounded-xl border border-border/80 bg-card p-4 shadow-sm md:p-6 flex flex-col">
                {children}
              </div>
            </div>
            <footer className="border-t border-border/60 bg-background px-6 pe-20 py-3 text-xs text-muted-foreground flex items-center justify-between">
              <span>HarnessForge Multi-Tenant Agent Platform</span>
              <span className="font-mono text-[11px]">@{tenantSlug || user?.tenant_slug || "demo"}</span>
            </footer>
          </div>

          {/* Floating Quick Action Button matching reference shell */}
          <Button
            type="button"
            size="icon-lg"
            onClick={() => setPaletteOpen(true)}
            aria-label="Quick Command"
            className="fixed bottom-5 end-5 z-40 size-11 rounded-full shadow-lg"
          >
            <Sparkles className="size-5" />
          </Button>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

export function DashboardShell({
  tenantSlug,
  children,
}: {
  tenantSlug?: string;
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <DashboardShellInner tenantSlug={tenantSlug}>{children}</DashboardShellInner>
    </AuthProvider>
  );
}
