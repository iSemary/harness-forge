"use client";

import Link from "next/link";
import { Hammer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default function AgentBuilderPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        icon={Hammer}
        title="Agent Builder"
        subtitle="Visual workflow studio for multi-agent orchestration"
        actions={
          <Button type="button" variant="outline" size="action" render={<Link href="/dashboard/agents" />}>
            View Agents
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Hammer className="size-6" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="text-base font-semibold text-foreground">Agent Builder Canvas</h2>
            <p className="text-xs text-muted-foreground">
              This route is ready as a clean shell. Configure individual agents and prompts in the Agents module while the visual graph editor is integrated.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
