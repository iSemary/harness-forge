"use client";

import Link from "next/link";
import { Hammer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useI18n } from "@/context/i18n-context";

export default function AgentBuilderPage() {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Hammer}
        title={t("nav.agent_builder", "Agent Builder")}
        subtitle={t("agents.builder_subtitle", "Visual workflow studio for multi-agent orchestration")}
        actions={
          <Button type="button" variant="outline" size="action" render={<Link href="/dashboard/agents" />}>
            {t("agents.view_agents", "View Agents")}
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Hammer className="size-6" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="text-base font-semibold text-foreground">
              {t("agents.builder_canvas", "Agent Builder Canvas")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t(
                "agents.builder_canvas_desc",
                "This route is ready as a clean shell. Configure individual agents and prompts in the Agents module while the visual graph editor is integrated."
              )}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
