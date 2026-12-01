"use client";

import { ACTION_MESSAGE_STYLE, type ActionMessageType } from "../config";

export interface ActionMessage {
  type: ActionMessageType;
  text: string;
}

export function ActionMessageBanner({ message }: { message: ActionMessage | null }) {
  if (!message) return null;

  const style = ACTION_MESSAGE_STYLE[message.type];
  const Icon = style.icon;

  return (
    <div
      className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${style.className}`}
    >
      <Icon className="size-4 shrink-0 mt-0.5" />
      <span className="font-medium">{message.text}</span>
    </div>
  );
}
