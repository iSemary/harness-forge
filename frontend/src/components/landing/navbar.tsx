"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Logo } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";
import { NAV_LINKS } from "@/lib/constants/landing";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [hoveredLink, setHoveredLink] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 25);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const closeMobile = () => setMobileMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 w-full transition-all duration-300 px-4 sm:px-6 pt-3 pb-2">
      <div
        className={cn(
          "mx-auto flex items-center justify-between transition-all duration-300",
          isScrolled
            ? "max-w-5xl rounded-full border border-border/80 bg-background/85 px-6 py-2.5 shadow-lg backdrop-blur-md"
            : "max-w-7xl px-2 py-2 border-transparent bg-transparent"
        )}
      >
        {/* Brand */}
        <Logo />

        {/* Centered Navigation Links with Sliding Indicator */}
        <nav
          className="hidden items-center gap-1 md:flex"
          aria-label="Main Navigation"
          onMouseLeave={() => setHoveredLink(null)}
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              onMouseEnter={() => setHoveredLink(link.label)}
              className="relative rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {hoveredLink === link.label && (
                <motion.span
                  layoutId="navbar-indicator"
                  className="absolute inset-0 rounded-full bg-surface-elevated border border-border/60"
                  transition={{ type: "spring", stiffness: 350, damping: 30 }}
                />
              )}
              <span className="relative z-10">{link.label}</span>
            </a>
          ))}
        </nav>

        {/* Right Action Icons & Auth CTAs */}
        <div className="hidden items-center gap-2.5 sm:flex">
          {/* GitHub Icon Button */}
          <Button
            variant="outline"
            size="icon"
            asChild
            className="h-9 w-9 rounded-full border-border/70 bg-card/60 text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors"
          >
            <a
              href="https://github.com/isemary/harness-forge"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub Repository"
            >
              <svg className="size-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                />
              </svg>
            </a>
          </Button>

          {/* Language Switcher */}
          <LanguageSwitcher />

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Log in Ghost Link */}
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="rounded-full text-muted-foreground hover:text-foreground"
          >
            <Link href="/login">Log in</Link>
          </Button>

          {/* Sign up Primary Button */}
          <Button
            variant="primary"
            size="sm"
            asChild
            className="rounded-full font-semibold shadow-glow-sm"
          >
            <Link href="/register">Sign up</Link>
          </Button>
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex items-center gap-2 sm:hidden">
          <LanguageSwitcher />
          <ThemeToggle />
          <Button
            variant="outline"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="size-9 rounded-full border-border/70"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </Button>
        </div>
      </div>

      {/* Mobile Animated Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.25 }}
            className="mt-2 rounded-2xl border border-border/80 bg-card/95 p-5 shadow-xl backdrop-blur-xl sm:hidden"
          >
            <nav className="flex flex-col space-y-3" aria-label="Mobile Navigation">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={closeMobile}
                  className="rounded-lg px-3 py-2 text-base font-medium text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground"
                >
                  {link.label}
                </a>
              ))}
              <div className="pt-4 border-t border-border/60 flex flex-col gap-2.5">
                <Button variant="outline" asChild className="w-full justify-center rounded-xl">
                  <a href="https://github.com/isemary/harness-forge" target="_blank" rel="noreferrer">
                    GitHub Repository
                  </a>
                </Button>
                <Button variant="ghost" asChild className="w-full justify-center rounded-xl">
                  <Link href="/login" onClick={closeMobile}>Log in</Link>
                </Button>
                <Button variant="primary" asChild className="w-full justify-center rounded-xl">
                  <Link href="/register" onClick={closeMobile}>
                    Sign up <ArrowRight className="ml-1.5 size-4" />
                  </Link>
                </Button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
