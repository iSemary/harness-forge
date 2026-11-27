import * as React from "react";
import { Container } from "@/components/shared/container";
import { Logo } from "@/components/shared/logo";
import { FOOTER_COLUMNS } from "@/lib/constants/landing";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/60 backdrop-blur-md pt-16 pb-12">
      <Container>
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5 lg:gap-12">
          {/* Brand & Tagline Column */}
          <div className="col-span-2 space-y-4">
            <Logo />
            <p className="max-w-sm text-sm text-muted-foreground leading-relaxed">
              From an idea to a production-ready AI agent — all in one place.
              Open-source runtime, visual studio, and multi-tenant harness infrastructure.
            </p>
            <div className="flex items-center gap-2 pt-2 text-xs text-muted-foreground">
              <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Runtime Engine: v0.1.0 Stable</span>
            </div>
          </div>

          {/* Navigation Link Columns */}
          {FOOTER_COLUMNS.slice(0, 3).map((col) => (
            <div key={col.title} className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                {col.title}
              </h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Bar: Copyright and Legal */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-8 sm:flex-row text-xs text-muted-foreground">
          <p>© 2026 HarnessForge. Built with Next.js, Tailwind CSS & shadcn/ui.</p>
          <div className="flex items-center gap-6">
            <a
              href="https://github.com/isemary/harness-forge/blob/master/LICENSE"
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground transition-colors"
            >
              Apache 2.0 License
            </a>
            <a
              href="https://github.com/isemary/harness-forge"
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      </Container>
    </footer>
  );
}
