"use client";

import React from "react";
import { Plug } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProviderIconProps {
  provider: string;
  className?: string;
  size?: number;
}

export function ProviderIcon({ provider, className, size = 28 }: ProviderIconProps) {
  const p = provider.toLowerCase();

  switch (p) {
    case "google_calendar":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={cn("shrink-0", className)}
        >
          <rect x="3" y="4" width="18" height="18" rx="3" fill="#FFFFFF" stroke="#4285F4" strokeWidth="1.8" />
          <path d="M3 9h18" stroke="#4285F4" strokeWidth="1.8" />
          <path d="M8 2v4M16 2v4" stroke="#EA4335" strokeWidth="1.8" strokeLinecap="round" />
          <text x="12" y="17.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#1A73E8">
            31
          </text>
        </svg>
      );

    case "github":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn("text-zinc-900 dark:text-zinc-100", className)}
        >
          <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
          <path d="M9 18c-4.51 2-5-2-7-2" />
        </svg>
      );

    case "gitlab":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={cn("shrink-0", className)}
        >
          <path
            d="m22.65 14.39-2.07-6.37a.64.64 0 0 0-1.22 0l-2.07 6.37H6.71L4.64 8.02a.64.64 0 0 0-1.22 0L1.35 14.39a1.59 1.59 0 0 0 .58 1.78l10.07 7.33 10.07-7.33a1.59 1.59 0 0 0 .58-1.78Z"
            fill="#E24329"
          />
          <path
            d="m12 23.5 8.58-6.24L17.29 8l-5.29 15.5Z"
            fill="#FC6D26"
          />
          <path
            d="M12 23.5 3.42 17.26 6.71 8 12 23.5Z"
            fill="#FC6D26"
          />
          <path
            d="M1.35 14.39 3.42 17.26 6.71 8 1.35 14.39Z"
            fill="#FCA326"
          />
          <path
            d="m22.65 14.39-2.07 2.87-3.29-9.26 5.36 6.39Z"
            fill="#FCA326"
          />
        </svg>
      );

    case "bitbucket":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={cn("shrink-0", className)}
        >
          <path
            d="M2.57 3h18.86a.86.86 0 0 1 .85.99l-2.73 16.38a1.71 1.71 0 0 1-1.69 1.43H6.14a1.71 1.71 0 0 1-1.69-1.43L1.72 3.99A.86.86 0 0 1 2.57 3Zm11.8 11.14H9.63l-.7 4.29h6.14l-1.07-4.29Z"
            fill="#0052CC"
          />
        </svg>
      );

    case "aws":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={cn("shrink-0", className)}
        >
          <path
            d="M7.83 11.23c0-.79.52-1.35 1.5-1.35 1.13 0 1.58.62 1.58 1.63v4.46h1.72V11.5c0-1.92-1.12-2.92-2.96-2.92-1.78 0-2.82 1.05-3 2.15l1.16.5ZM17.9 8.78h-1.68l-1.75 6.13-1.69-6.13h-1.67l2.42 7.72h1.83l2.54-7.72Z"
            fill="#232F3E"
          />
          <path
            d="M19.95 18.06c-2.3 1.7-5.4 2.6-8.52 2.6-4.38 0-8.32-1.67-11.3-4.45-.23-.22-.05-.52.23-.35 3.19 1.88 7.07 3 11.07 3 2.76 0 5.8-.62 8.3-1.95.4-.21.73.3.22.65v-1.5Z"
            fill="#FF9900"
          />
          <path
            d="M21.2 16.63c-.35-.46-2.3-.22-3.18-.11-.27.03-.31-.19-.07-.36 1.56-1.1 4.12-.78 4.43-.39.3.39-.78 2.94-2.25 4.16-.23.19-.44.09-.34-.16.32-.82 1.76-2.68 1.41-3.14Z"
            fill="#FF9900"
          />
        </svg>
      );

    case "gcp":
    case "google":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={cn("shrink-0", className)}
        >
          <path
            d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96Z"
            fill="#4285F4"
          />
          <path
            d="M19 14h-7v4h7c1.66 0 3-1.34 3-3s-1.34-3-3-3l-.1.01A5.002 5.002 0 0 0 14 8.08V12h5v2Z"
            fill="#34A853"
          />
          <path
            d="M12 4c2.03 0 3.84.86 5.12 2.23L14.88 8.5A4.98 4.98 0 0 0 12 7c-2.3 0-4.24 1.55-4.8 3.66L4.85 8.84A8.01 8.01 0 0 1 12 4Z"
            fill="#EA4335"
          />
          <path
            d="M7.2 10.66A4.97 4.97 0 0 0 7 12c0 .48.07.94.2 1.37L4.76 15.3A7.95 7.95 0 0 1 4 12c0-1.14.24-2.23.68-3.21l2.52 1.87Z"
            fill="#FBBC05"
          />
        </svg>
      );

    case "azure":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={cn("shrink-0", className)}
        >
          <path
            d="M13.43 2.5 5.8 15.74h6.07L4.5 22.5l14.2-12.87h-5.96L19.5 2.5h-6.07Z"
            fill="#0078D4"
          />
        </svg>
      );

    case "slack":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={cn("shrink-0", className)}
        >
          <path
            d="M5.04 14.5a2.5 2.5 0 1 1-2.5-2.5h2.5v2.5ZM6.29 14.5a2.5 2.5 0 0 1 5 0v6.25a2.5 2.5 0 1 1-5 0v-6.25Z"
            fill="#E01E5A"
          />
          <path
            d="M9.5 5.04a2.5 2.5 0 1 1-2.5-2.5v2.5h2.5ZM9.5 6.29a2.5 2.5 0 0 1 0 5H3.25a2.5 2.5 0 0 1 0-5H9.5Z"
            fill="#36C5F0"
          />
          <path
            d="M18.96 9.5a2.5 2.5 0 1 1 2.5 2.5h-2.5V9.5ZM17.71 9.5a2.5 2.5 0 0 1-5 0V3.25a2.5 2.5 0 1 1 5 0V9.5Z"
            fill="#2EB67D"
          />
          <path
            d="M14.5 18.96a2.5 2.5 0 1 1 2.5 2.5v-2.5h-2.5ZM14.5 17.71a2.5 2.5 0 0 1 0-5h6.25a2.5 2.5 0 0 1 0 5H14.5Z"
            fill="#ECB22E"
          />
        </svg>
      );

    case "discord":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          className={cn("shrink-0", className)}
        >
          <path
            d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.893.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z"
            fill="#5865F2"
          />
        </svg>
      );

    default:
      return <Plug className={cn("text-zinc-500", className)} style={{ width: size, height: size }} />;
  }
}
