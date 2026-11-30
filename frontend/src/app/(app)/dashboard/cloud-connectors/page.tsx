import React from "react";
import { CloudConnectorsView } from "@/features/cloud-connectors/cloud-connectors-view";

export const metadata = {
  title: "Cloud Connectors – HarnessForge",
  description: "Connect external cloud services, developer platforms, and messaging integrations to your workspace.",
};

export default function CloudConnectorsPage() {
  return <CloudConnectorsView />;
}
