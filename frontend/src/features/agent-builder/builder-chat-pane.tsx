"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  Hammer,
  KeyRound,
  Play,
  RotateCcw,
  Sparkles,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";
import type { BuilderChatMessage } from "./types";

interface BuilderChatPaneProps {
  mode: "build" | "test";
  onModeChange: (mode: "build" | "test") => void;
  messages: BuilderChatMessage[];
  isRunning: boolean;
  onSendMessage: (prompt: string) => Promise<void>;
  onClearChat: () => void;
  byokKey: string;
  onByokKeyChange: (key: string) => void;
}

const BUILD_SUGGESTIONS = [
  "Build a customer support agent with RAG knowledge base and escalate billing issues to a webhook",
  "Create a lead qualification agent with an LLM classifier and CRM HTTP tool",
  "Add a Knowledge Base (RAG) node to the current workflow",
];

const TEST_SUGGESTIONS = [
  "I have a billing invoice question",
  "How do I configure SSO in my workspace?",
];

export function BuilderChatPane({
  mode,
  onModeChange,
  messages,
  isRunning,
  onSendMessage,
  onClearChat,
  byokKey,
  onByokKeyChange,
}: BuilderChatPaneProps) {
  const { t } = useI18n();
  const [input, setInput] = useState("");
  const [byokOpen, setByokOpen] = useState(false);
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const bottomRef = useRef<HTMLDivElement>(null);

  const CONTEXT_LIMIT = 128000;
  const historyTokens = messages.reduce((acc, m) => {
    if (m.tokensUsed && m.tokensUsed > 0) return acc + m.tokensUsed;
    return acc + Math.max(1, Math.ceil(m.content.length / 4));
  }, 0);
  const draftTokens = input.trim() ? Math.ceil(input.trim().length / 4) : 0;
  const usedTokens = historyTokens + draftTokens;
  const contextPct = Math.min(100, Math.round((usedTokens / CONTEXT_LIMIT) * 100));
  const contextPctLabel =
    usedTokens > 0 && contextPct === 0 ? "<1%" : `${contextPct}%`;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isRunning]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isRunning) return;
    setInput("");
    await onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const suggestions = mode === "build" ? BUILD_SUGGESTIONS : TEST_SUGGESTIONS;

  return (
    <div className="flex flex-col h-full min-h-[560px] rounded-xl border border-border/80 bg-card shadow-sm overflow-hidden">
      {/* Chat Header + Segmented Mode Toggle */}
      <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/30 px-3 py-2">
        <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5">
          <button
            type="button"
            onClick={() => onModeChange("build")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
              mode === "build"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Hammer className="size-3.5" />
            <span>{t("agent_builder.mode_build", "Build (Copilot)")}</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange("test")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
              mode === "test"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Play className="size-3.5" />
            <span>{t("agent_builder.mode_test", "Test (Runner)")}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            title="Optional BYOK LLM API Key"
            onClick={() => setByokOpen(true)}
            className={cn(byokKey && "text-primary")}
          >
            <KeyRound className="size-3.5" />
          </Button>

          <Dialog open={byokOpen} onOpenChange={setByokOpen}>
            <DialogContent className="sm:max-w-sm">
              <DialogHeader>
                <DialogTitle className="text-sm">BYOK API Key (Session Only)</DialogTitle>
                <DialogDescription className="text-xs">
                  Optional OpenAI, Gemini, or Anthropic key sent via X-LLM-API-Key. Never saved to database.
                </DialogDescription>
              </DialogHeader>
              <Input
                type="password"
                value={byokKey}
                onChange={(e) => onByokKeyChange(e.target.value)}
                placeholder="sk-... or AIza..."
                className="h-8 text-xs font-mono"
              />
            </DialogContent>
          </Dialog>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClearChat}
            disabled={messages.length === 0 || isRunning}
            title="Clear chat"
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Context Usage Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-background/60 px-3 py-1.5 text-[11px] text-muted-foreground">
        <span>Context Usage</span>
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                contextPct > 80 ? "bg-destructive" : contextPct > 50 ? "bg-amber-500" : "bg-primary"
              )}
              style={{ width: `${Math.max(contextPct, usedTokens > 0 ? 4 : 0)}%` }}
            />
          </div>
          <span className="tabular-nums font-medium text-foreground">
            {usedTokens.toLocaleString()} / 128k ({contextPctLabel})
          </span>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-3 py-8 gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {mode === "build" ? <Sparkles className="size-5" /> : <Play className="size-5" />}
            </div>
            <div className="space-y-1 max-w-xs">
              <p className="text-sm font-semibold text-foreground">
                {mode === "build" ? "AI Workflow Copilot" : "Workflow Test Runner"}
              </p>
              <p className="text-xs text-muted-foreground">
                {mode === "build"
                  ? "Describe what your agent should do and I will generate or update the React Flow graph on the left."
                  : "Send a message to execute the current workflow step-by-step and inspect node traces."}
              </p>
            </div>
            <div className="w-full space-y-1.5 pt-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void onSendMessage(s)}
                  disabled={isRunning}
                  className="w-full text-start rounded-lg border border-border/70 bg-muted/30 hover:bg-muted/60 px-3 py-2 text-xs text-foreground transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            const traceOpen = expandedTraces[msg.id] ?? true;

            return (
              <div
                key={msg.id}
                className={cn("flex gap-2.5", isUser ? "flex-row-reverse" : "flex-row")}
              >
                <div
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg border",
                    isUser
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted text-foreground border-border"
                  )}
                >
                  {isUser ? <User className="size-3.5" /> : <Bot className="size-3.5" />}
                </div>

                <div
                  className={cn(
                    "max-w-[85%] rounded-xl px-3 py-2 text-xs space-y-2",
                    isUser
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/50 border border-border/70 text-foreground"
                  )}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

                  {msg.changesSummary && msg.changesSummary.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {msg.changesSummary.map((change, idx) => (
                        <Badge
                          key={idx}
                          variant="secondary"
                          className="text-[10px] font-normal bg-background/80"
                        >
                          {change}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {msg.traces && msg.traces.length > 0 && (
                    <div className="rounded-lg border border-border/70 bg-background/80 overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTraces((prev) => ({
                            ...prev,
                            [msg.id]: !traceOpen,
                          }))
                        }
                        className="flex w-full items-center justify-between px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                      >
                        <span className="flex items-center gap-1.5">
                          <span>{t("agent_builder.execution_trace", "Execution Trace")}</span>
                          <Badge variant="outline" className="h-4 px-1 text-[9px] tabular-nums">
                            {msg.traces.length} steps · {msg.totalDurationMs ?? 0}ms
                          </Badge>
                        </span>
                        {traceOpen ? (
                          <ChevronUp className="size-3.5" />
                        ) : (
                          <ChevronDown className="size-3.5" />
                        )}
                      </button>

                      {traceOpen && (
                        <div className="border-t border-border/60 divide-y divide-border/50">
                          {msg.traces.map((tr) => (
                            <div key={tr.node_id} className="px-2.5 py-1.5 text-[11px] space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-foreground truncate">
                                  {tr.label}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-[10px] text-muted-foreground tabular-nums">
                                    {tr.duration_ms}ms
                                  </span>
                                  <Badge
                                    variant={
                                      tr.status === "completed"
                                        ? "secondary"
                                        : tr.status === "error"
                                        ? "destructive"
                                        : "outline"
                                    }
                                    className="h-4 px-1 text-[9px] capitalize"
                                  >
                                    {tr.status}
                                  </Badge>
                                </div>
                              </div>
                              {tr.output_preview && (
                                <p className="text-[10px] text-muted-foreground line-clamp-2">
                                  {tr.output_preview}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {msg.providerMode && !isUser && (
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5">
                      <span className="capitalize">{msg.providerMode} mode</span>
                      {msg.tokensUsed ? (
                        <span className="tabular-nums">{msg.tokensUsed} tokens</span>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {isRunning && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground px-2">
            <DotmSquare4 className="size-3.5 text-primary" />
            <span>
              {mode === "build" ? "Designing workflow..." : "Executing workflow steps..."}
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Prompt Input */}
      <form onSubmit={handleSubmit} className="border-t border-border/70 bg-muted/20 p-3">
        <div className="relative">
          <Textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              mode === "build"
                ? t(
                    "agent_builder.copilot_placeholder",
                    "Describe the agent workflow you want to build or modify..."
                  )
                : t(
                    "agent_builder.test_placeholder",
                    "Send a test message to run through the workflow..."
                  )
            }
            className="pe-11 text-xs resize-none bg-background"
            disabled={isRunning}
          />
          <Button
            type="submit"
            size="icon-sm"
            disabled={isRunning || !input.trim()}
            className="absolute bottom-2 end-2"
          >
            {isRunning ? <DotmSquare4 className="size-3.5" /> : <CornerDownLeft className="size-3.5" />}
          </Button>
        </div>
      </form>
    </div>
  );
}
