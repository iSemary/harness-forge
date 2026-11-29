"use client";

import * as React from "react";
import { ActivityLogsView } from "@/components/activity-logs/activity-logs-view";
import { useAuth } from "@/context/auth-context";
import { isLandlordHost } from "@/lib/tenant";

export default function ActivityLogsPage() {
  const { user, loading } = useAuth();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-900 border-t-transparent dark:border-zinc-100" />
      </div>
    );
  }

  const isLandlord = Boolean(
    user?.is_super_admin ||
    user?.is_landlord ||
    (typeof window !== "undefined" && isLandlordHost(window.location.host))
  );

  return <ActivityLogsView portal={isLandlord ? "landlord" : "tenant"} />;
}
