"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AuditLogsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dashboard/activity-logs");
  }, [router]);

  return null;
}
