"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import {
  Brain,
  Cpu,
  GitBranch,
  Terminal,
  CheckCircle2,
  Sparkles,
  Zap,
} from "lucide-react";
import { LogoIcon } from "@/components/shared/logo";

interface AuthVisualHeroProps {
  title?: string;
  tagline?: string;
}

const EXECUTION_LOGS = [
  "[AGENT-KERNEL] Autonomous graph workflow initialized",
  "[SANDBOX] Isolated execution container ready (0.12s)",
  "[REASONING] Multi-model consensus resolved (342 t/s)",
  "[ROUTER] Subdomain context validated: *.harness-forge.test",
  "[SECURITY] Granular RBAC permissions verified (admin)",
];

export function AuthVisualHero({
  title = "HarnessForge",
  tagline = "From an idea to a production-ready AI agent — all in one place.",
}: AuthVisualHeroProps) {
  const [logIndex, setLogIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setLogIndex((prev) => (prev + 1) % EXECUTION_LOGS.length);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-zinc-950 via-zinc-900 to-[#0B132B] p-8 lg:p-10 text-white select-none">
      {/* Background Dot Grid */}
      <div
        className="pointer-events-none absolute inset-0 bg-dot-grid opacity-30 [mask-image:radial-gradient(ellipse_at_center,white_30%,transparent_80%)]"
        aria-hidden="true"
      />

      {/* Ambient Blue Radial Glows */}
      <div
        className="pointer-events-none absolute -top-24 -start-24 size-96 rounded-full bg-primary/20 blur-[100px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -end-24 size-96 rounded-full bg-blue-500/15 blur-[100px]"
        aria-hidden="true"
      />

      {/* Top Header: Branding & Tagline */}
      <div className="relative z-10 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/20 border border-primary/30 shadow-lg shadow-primary/20 backdrop-blur-sm">
            <LogoIcon size={32} />
          </div>
          <span className="text-xl font-bold tracking-tight text-white">
            {title}
          </span>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-primary uppercase">
            Runtime v1
          </span>
        </div>
        <p className="max-w-md text-sm text-zinc-300 leading-relaxed font-normal">
          {tagline}
        </p>
      </div>

      {/* Centerpiece: Interactive Animated Agent Architecture Canvas */}
      <div className="relative z-10 my-6 flex flex-col items-center justify-center">
        <div className="relative w-full max-w-sm h-64 flex items-center justify-center">
          {/* SVG Animated Connection Curves with Glowing Pulses */}
          <svg className="absolute inset-0 size-full pointer-events-none" viewBox="0 0 380 260">
            <defs>
              <linearGradient id="curveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.2" />
              </linearGradient>
            </defs>

            {/* Bezier connection lines from satellites to central hub (190, 130) */}
            <path
              d="M 60 45 Q 120 70 190 130"
              fill="none"
              stroke="url(#curveGrad)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              className="animate-pulse opacity-70"
            />
            <path
              d="M 320 45 Q 260 70 190 130"
              fill="none"
              stroke="url(#curveGrad)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              className="animate-pulse opacity-70"
            />
            <path
              d="M 60 215 Q 120 180 190 130"
              fill="none"
              stroke="url(#curveGrad)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              className="animate-pulse opacity-70"
            />
            <path
              d="M 320 215 Q 260 180 190 130"
              fill="none"
              stroke="url(#curveGrad)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              className="animate-pulse opacity-70"
            />

            {/* Flowing particle pulses */}
            <circle r="3" fill="#60A5FA">
              <animateMotion
                path="M 60 45 Q 120 70 190 130"
                dur="3s"
                repeatCount="indefinite"
              />
            </circle>
            <circle r="3" fill="#60A5FA">
              <animateMotion
                path="M 320 45 Q 260 70 190 130"
                dur="3.2s"
                repeatCount="indefinite"
              />
            </circle>
            <circle r="3" fill="#60A5FA">
              <animateMotion
                path="M 60 215 Q 120 180 190 130"
                dur="2.8s"
                repeatCount="indefinite"
              />
            </circle>
            <circle r="3" fill="#60A5FA">
              <animateMotion
                path="M 320 215 Q 260 180 190 130"
                dur="3.4s"
                repeatCount="indefinite"
              />
            </circle>
          </svg>

          {/* Central Hub: Autonomous Agent Kernel */}
          <div className="relative z-20 flex flex-col items-center justify-center">
            <div className="relative flex size-20 items-center justify-center rounded-2xl bg-zinc-900/90 border border-primary/50 shadow-2xl shadow-primary/30 backdrop-blur-md">
              <div className="absolute inset-0 rounded-2xl animate-ping opacity-20 bg-primary" />
              <Zap className="size-8 text-primary animate-pulse" />
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-400 animate-ping" />
              Active Agent Hub
            </div>
          </div>

          {/* Satellite Node 1: Top Left - Reasoning Engine */}
          <div className="absolute top-2 start-2 z-20 flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 shadow-md backdrop-blur-sm">
            <div className="flex size-6 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400">
              <Brain className="size-3.5" />
            </div>
            <div>
              <div className="text-[11px] font-medium text-zinc-200">Reasoning</div>
              <div className="text-[9px] text-zinc-400">LLM Graph</div>
            </div>
          </div>

          {/* Satellite Node 2: Top Right - Sandbox Runtime */}
          <div className="absolute top-2 end-2 z-20 flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 shadow-md backdrop-blur-sm">
            <div className="flex size-6 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
              <Terminal className="size-3.5" />
            </div>
            <div>
              <div className="text-[11px] font-medium text-zinc-200">Sandbox</div>
              <div className="text-[9px] text-zinc-400">MicroVM</div>
            </div>
          </div>

          {/* Satellite Node 3: Bottom Left - Semantic Memory */}
          <div className="absolute bottom-2 start-2 z-20 flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 shadow-md backdrop-blur-sm">
            <div className="flex size-6 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400">
              <Cpu className="size-3.5" />
            </div>
            <div>
              <div className="text-[11px] font-medium text-zinc-200">Memory</div>
              <div className="text-[9px] text-zinc-400">Vector Index</div>
            </div>
          </div>

          {/* Satellite Node 4: Bottom Right - Subdomain Router */}
          <div className="absolute bottom-2 end-2 z-20 flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 shadow-md backdrop-blur-sm">
            <div className="flex size-6 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
              <GitBranch className="size-3.5" />
            </div>
            <div>
              <div className="text-[11px] font-medium text-zinc-200">Subdomains</div>
              <div className="text-[9px] text-zinc-400">Multi-Tenant</div>
            </div>
          </div>
        </div>

        {/* Real-Time Live Execution Log Terminal Ticker */}
        <div className="mt-4 w-full max-w-sm rounded-xl border border-zinc-800/90 bg-zinc-950/80 p-2.5 shadow-inner backdrop-blur-md">
          <div className="flex items-center gap-1.5 pb-1.5 border-b border-zinc-800/80 text-[10px] text-zinc-500 font-mono">
            <span className="size-2 rounded-full bg-rose-500/60" />
            <span className="size-2 rounded-full bg-amber-500/60" />
            <span className="size-2 rounded-full bg-emerald-500/60" />
            <span className="ms-1.5 text-zinc-400">agent-kernel.log</span>
            <span className="ms-auto flex items-center gap-1 text-emerald-400 text-[9px]">
              <Sparkles className="size-2.5" /> LIVE
            </span>
          </div>
          <div className="pt-1.5 font-mono text-[10px] text-emerald-400/90 truncate transition-all duration-300">
            {EXECUTION_LOGS[logIndex]}
          </div>
        </div>
      </div>

      {/* Bottom Footer: Security & Trust Pillars */}
      <div className="relative z-10 pt-2 border-t border-zinc-800/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="size-3.5 text-primary" />
          <span>Multi-Tenant RBAC</span>
        </div>
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="size-3.5 text-primary" />
          <span>Subdomain Isolation</span>
        </div>
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="size-3.5 text-primary" />
          <span>99.98% Sandbox SLA</span>
        </div>
      </div>
    </div>
  );
}
