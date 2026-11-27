import React from "react";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="h-16 border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm">
              HF
            </div>
            <span className="font-bold text-lg text-slate-900 tracking-tight">HarnessForge</span>
          </div>
          <div className="flex items-center gap-4 text-sm font-medium">
            <a
              href="http://demo.harness-forge.test"
              className="text-indigo-600 hover:text-indigo-700 font-medium"
            >
              Demo Workspace &rarr;
            </a>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
        &copy; 2026 HarnessForge. Multi-Tenant Agent Platform.
      </footer>
    </div>
  );
}
