import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/shared/theme-provider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "HarnessForge — Autonomous AI Agent Infrastructure & Runtime",
  description:
    "From an idea to a production-ready AI agent — all in one place. The open-source platform to build, customize, deploy, and manage autonomous AI agents.",
  keywords: [
    "AI agents",
    "autonomous agents",
    "agent runtime",
    "LLM orchestration",
    "agent studio",
    "open source AI",
    "multi-tenant agents",
  ],
  authors: [{ name: "HarnessForge Team" }],
  openGraph: {
    title: "HarnessForge — Autonomous AI Agent Infrastructure & Runtime",
    description:
      "From an idea to a production-ready AI agent — all in one place. Build, customize, deploy, and manage AI agents with visual tools, prompts, or custom code.",
    url: "https://harness-forge.test",
    siteName: "HarnessForge",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "HarnessForge — Autonomous AI Agent Infrastructure & Runtime",
    description: "From an idea to a production-ready AI agent — all in one place.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
