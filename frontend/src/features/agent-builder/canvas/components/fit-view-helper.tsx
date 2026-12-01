"use client";

import React from "react";
import { useReactFlow } from "@xyflow/react";

export function FitViewHelper({ triggerCount }: { triggerCount: number }) {
  const { fitView } = useReactFlow();
  React.useEffect(() => {
    if (triggerCount > 0) {
      const id = window.setTimeout(() => fitView({ padding: 0.2, duration: 250 }), 60);
      return () => window.clearTimeout(id);
    }
  }, [fitView, triggerCount]);
  return null;
}
