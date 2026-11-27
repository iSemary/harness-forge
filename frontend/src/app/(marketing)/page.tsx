import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Bot, Shield, Zap, Terminal } from "lucide-react";

export default function MarketingPage() {
  return (
    <div className="max-w-6xl mx-auto px-6 py-16 space-y-16">
      {/* Hero Section */}
      <div className="text-center space-y-6 max-w-3xl mx-auto">
        <Badge variant="default" className="text-xs uppercase tracking-wider py-1 px-3">
          Multi-Tenant Architecture
        </Badge>
        <h1 className="text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
          Next-Gen Autonomous Agent Orchestration
        </h1>
        <p className="text-lg text-slate-600 leading-relaxed">
          Isolated workspaces, strict subdomain routing, and high-performance execution harnesses for autonomous AI agents.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <a href="http://demo.harness-forge.test">
            <Button size="lg" className="gap-2 text-base">
              Enter Demo Workspace <ArrowRight className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </div>

      {/* Feature Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <Card className="p-6 space-y-3">
          <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Shield className="h-5 w-5" />
          </div>
          <CardTitle className="text-lg">Strict Multi-Tenancy</CardTitle>
          <CardContent className="p-0 text-sm text-slate-600">
            Row-level isolation backed by PostgreSQL and strict Host-header subdomain resolution via Nginx.
          </CardContent>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Bot className="h-5 w-5" />
          </div>
          <CardTitle className="text-lg">Autonomous Agents</CardTitle>
          <CardContent className="p-0 text-sm text-slate-600">
            Define, test, and deploy tool-augmented agents powered by state-of-the-art LLMs.
          </CardContent>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Zap className="h-5 w-5" />
          </div>
          <CardTitle className="text-lg">Async Runtime</CardTitle>
          <CardContent className="p-0 text-sm text-slate-600">
            Ultra-fast FastAPI backend with SQLAlchemy 2.0 async connection pooling and task execution tracking.
          </CardContent>
        </Card>
      </div>

      {/* Local Subdomain Architecture Quick Guide */}
      <Card className="bg-slate-900 text-slate-100 p-8 border-slate-800">
        <div className="flex items-center gap-2 text-indigo-400 mb-4">
          <Terminal className="h-5 w-5" />
          <h3 className="text-sm font-semibold uppercase tracking-wider">Local Multi-Tenant Routing</h3>
        </div>
        <p className="text-sm text-slate-300 mb-4">
          HarnessForge routes subdomains locally through Nginx:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
            <span className="text-slate-400"># Public Root Domain</span>
            <div className="text-emerald-400">http://harness-forge.test/</div>
          </div>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
            <span className="text-slate-400"># Demo Tenant Workspace</span>
            <div className="text-indigo-400">http://demo.harness-forge.test/</div>
          </div>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
            <span className="text-slate-400"># Tenant-Scoped Health API</span>
            <div className="text-amber-400">http://demo.harness-forge.test/api/v1/health</div>
          </div>
        </div>
      </Card>
    </div>
  );
}
