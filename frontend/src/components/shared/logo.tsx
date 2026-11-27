import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showText?: boolean;
  href?: string;
  size?: number;
}

export function LogoIcon({
  className,
  size = 28,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <Image
      src="/logo.png"
      alt="HarnessForge Logo"
      width={size}
      height={size}
      className={cn("object-contain shrink-0", className)}
      priority
    />
  );
}

export function Logo({
  className,
  showText = true,
  href = "/",
  size = 28,
}: LogoProps) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 select-none group", className)}
      aria-label="HarnessForge Home"
    >
      {/* Brand Icon Mark without background effects */}
      <div className="relative flex items-center justify-center shrink-0">
        <LogoIcon size={size} />
      </div>

      {showText && (
        <span className="font-bold text-lg tracking-tight text-foreground">
          Harness<span className="text-primary" style={{ color: "var(--primary)" }}>Forge</span>
        </span>
      )}
    </Link>
  );
}
