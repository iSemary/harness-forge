import * as React from "react";
import { Container } from "@/components/shared/container";
import { Logo } from "@/components/shared/logo";
import { FOOTER_COLUMNS } from "@/lib/constants/landing";

export function Footer() {
  return (
    <footer className="relative border-t border-border/80 bg-card/70 backdrop-blur-xl pt-20 pb-14 overflow-hidden">
      {/* Subtle Top Glow Line */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent shadow-[0_0_15px_rgba(59,130,246,0.5)]"
        aria-hidden="true"
      />

      <Container size="wide">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5 lg:gap-14">
          {/* Brand & Tagline Column */}
          <div className="col-span-2 space-y-4">
            <Logo />
            <p className="max-w-sm text-sm text-muted-foreground leading-relaxed">
              From an idea to a production-ready AI agent - all in one place.
              Open-source runtime, visual studio, and multi-tenant harness infrastructure.
            </p>
          </div>

          {/* Navigation Link Columns with Hover Underline Animation */}
          {FOOTER_COLUMNS.slice(0, 3).map((col) => (
            <div key={col.title} className="space-y-3.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {col.title}
              </h4>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="group relative inline-block transition-colors hover:text-foreground"
                    >
                      <span>{link.label}</span>
                      <span className="absolute bottom-0 left-0 h-[1.5px] w-0 bg-primary transition-all duration-300 group-hover:w-full" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Bar: Copyright and Legal */}
        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-8 sm:flex-row text-xs text-muted-foreground">
          <p>© 2026 HarnessForge. Built with Next.js, Tailwind CSS, motion & shadcn/ui.</p>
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
