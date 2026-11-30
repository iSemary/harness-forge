"use client";

import React, { Suspense } from "react";
import { Hammer } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/context/i18n-context";
import { AgentBuilderWorkspace } from "@/features/agent-builder";

export default function AgentBuilderPage() {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Hammer}
        title={t("nav.agent_builder", "Agent Builder")}
        subtitle={t("agents.builder_subtitle", "Visual workflow studio for multi-agent orchestration")}
      />

      <Suspense
        fallback={
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-4 min-h-[580px]">
            <Skeleton className="h-[580px] w-full rounded-xl" />
            <Skeleton className="h-[580px] w-full rounded-xl" />
          </div>
        }
      >
        <AgentBuilderWorkspace />
      </Suspense>
    </div>
  );
}
