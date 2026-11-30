"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  Copy,
  CornerDownLeft,
  FileText,
  RotateCcw,
  Sparkles,
  Square,
  Terminal,
  User,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";
import type { CitationItem, PlaygroundMessage, RAGDecisionMeta } from "./types";

interface ChatPaneProps {
  agentName: string;
  agentRole: string;
  messages: PlaygroundMessage[];
  streamingText: string | null;
  isStreaming: boolean;
  activeModel: string;
  ragMode: "auto" | "always" | "off";
  providerMode: "live" | "simulated";
  onSendMessage: (prompt: string) => void;
  onStopStreaming: () => void;
  onClearChat: () => void;
  onCitationClick?: (citationIndex: number) => void;
  disabled?: boolean;
}

export function ChatPane({
  agentName,
  agentRole,
  messages,
  streamingText,
  isStreaming,
  activeModel,
  ragMode,
  providerMode,
  onSendMessage,
  onStopStreaming,
  onClearChat,
  onCitationClick,
  disabled = false,
}: ChatPaneProps) {
  const { t } = useI18n();
  const [prompt, setPrompt] = useState("");
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto scroll to bottom on new messages or stream chunks
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!prompt.trim() || isStreaming || disabled) return;
    const textToSend = prompt.trim();
    setPrompt("");
    onSendMessage(textToSend);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success(t("common.copied", "Copied to clipboard"));
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Helper to render text with clickable citation tags [1], [2], etc.
  const renderFormattedText = (content: string) => {
    const parts = content.split(/(\[\d+\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[(\d+)\]$/);
      if (match) {
        const citationNum = parseInt(match[1], 10);
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onCitationClick?.(citationNum)}
            title={t("playground.view_citation", "Inspect citation details")}
            className="inline-flex items-center mx-0.5 px-1 py-0.5 text-[10px] font-mono font-semibold rounded bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors align-baseline"
          >
            [{citationNum}]
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const starterPrompts = [
    t("playground.starter_1", "What can you help me with in this workspace?"),
    t("playground.starter_2", "Summarize the key procedures in your knowledge base."),
    t("playground.starter_3", "Explain how authentication and RBAC permissions work."),
  ];

  return (
    <div className="flex-1 flex flex-col h-full bg-background relative overflow-hidden">
      {/* 1. Header Toolbar */}
      <div className="h-13 border-b border-border px-4 flex items-center justify-between gap-3 bg-card/60 backdrop-blur-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-7 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 border border-border">
            <Bot className="size-4 text-foreground" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground truncate">{agentName}</span>
              <span className="text-[10px] font-medium text-muted-foreground truncate">
                ({agentRole})
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[10px] font-mono text-muted-foreground/80">{activeModel}</span>
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <Badge
                variant={providerMode === "live" ? "success" : "secondary"}
                size="sm"
                className="text-[9px] h-4 px-1.5 font-normal tracking-wide uppercase"
              >
                {providerMode === "live" ? t("playground.live_api", "Live API") : t("playground.simulated", "Simulated")}
              </Badge>
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <Badge
                variant="outline"
                size="sm"
                className={cn(
                  "text-[9px] h-4 px-1.5 font-normal uppercase",
                  ragMode === "off"
                    ? "text-muted-foreground"
                    : "text-primary border-primary/30 bg-primary/5"
                )}
              >
                RAG: {ragMode}
              </Badge>
            </div>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2">
          {isStreaming ? (
            <Button
              onClick={onStopStreaming}
              variant="destructive"
              size="action"
              className="h-7 text-xs font-medium px-2.5 gap-1.5"
            >
              <Square className="size-3 fill-current" />
              <span>{t("playground.stop", "Stop")}</span>
            </Button>
          ) : (
            messages.length > 0 && (
              <Button
                onClick={() => setConfirmClearOpen(true)}
                variant="outline"
                size="action"
                className="h-7 text-xs font-medium px-2.5 gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="size-3" />
                <span>{t("playground.clear", "Clear")}</span>
              </Button>
            )
          )}
        </div>
      </div>

      {/* 2. Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && !streamingText ? (
          <div className="flex flex-col items-center justify-center h-full max-w-md mx-auto text-center px-4">
            <div className="size-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800/80 border border-border flex items-center justify-center mb-3 text-primary shadow-xs">
              <Sparkles className="size-6" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">
              {t("playground.ready_title", "Agent Playground Ready")}
            </h3>
            <p className="text-xs text-muted-foreground mt-1 mb-5 leading-relaxed">
              {t(
                "playground.ready_desc",
                "Chat in real-time with your agent. Inspect grounded RAG citations, test prompt modifications, and monitor token telemetry."
              )}
            </p>

            {/* Starter Prompt Chips */}
            <div className="w-full space-y-2">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground/80">
                {t("playground.try_prompts", "Suggested Test Prompts")}
              </span>
              <div className="flex flex-col gap-1.5">
                {starterPrompts.map((st, i) => (
                  <button
                    key={i}
                    onClick={() => onSendMessage(st)}
                    className="w-full text-left p-2.5 rounded-lg border border-border bg-card/60 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors text-xs text-foreground flex items-center justify-between group shadow-2xs"
                  >
                    <span className="truncate">{st}</span>
                    <CornerDownLeft className="size-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0 ms-2" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            const citations = msg.citations_json || [];
            const ragMeta = msg.rag_meta_json;

            return (
              <div
                key={msg.id}
                className={cn(
                  "flex items-start gap-3 text-xs leading-relaxed max-w-3xl",
                  isUser ? "ms-auto flex-row-reverse" : "me-auto"
                )}
              >
                {/* Avatar Icon */}
                <div
                  className={cn(
                    "size-7 rounded-lg flex items-center justify-center shrink-0 border mt-0.5",
                    isUser
                      ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900"
                      : "bg-white dark:bg-zinc-900 text-foreground border-border"
                  )}
                >
                  {isUser ? <User className="size-3.5" /> : <Bot className="size-3.5" />}
                </div>

                {/* Bubble Container */}
                <div
                  className={cn(
                    "flex flex-col rounded-xl px-3.5 py-2.5 shadow-2xs max-w-2xl border",
                    isUser
                      ? "bg-zinc-900 text-zinc-50 border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100"
                      : "bg-card text-foreground border-border"
                  )}
                >
                  {/* Content Body */}
                  <div className="whitespace-pre-wrap select-text break-words font-sans text-xs">
                    {renderFormattedText(msg.content)}
                  </div>

                  {/* Assistant Footer Telemetry and Actions */}
                  {!isUser && (
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2 border-t border-border/60 text-[10px] text-muted-foreground tabular-nums select-none">
                      <div className="flex items-center gap-2">
                        <span>{msg.tokens_total} tokens</span>
                        <span>•</span>
                        <span>{Math.round(msg.latency_ms)}ms</span>
                        {msg.cost_usd > 0 && (
                          <>
                            <span>•</span>
                            <span>${msg.cost_usd.toFixed(5)}</span>
                          </>
                        )}
                        {ragMeta && (
                          <>
                            <span>•</span>
                            <span
                              className={cn(
                                "font-medium",
                                ragMeta.triggered
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-muted-foreground"
                              )}
                            >
                              {ragMeta.triggered
                                ? `RAG (${ragMeta.chunks_used} chunks)`
                                : "RAG skipped"}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => copyToClipboard(msg.content, msg.id)}
                          title={t("common.copy", "Copy response")}
                          className="p-1 hover:text-foreground transition-colors rounded"
                        >
                          {copiedId === msg.id ? (
                            <Check className="size-3 text-emerald-600" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Live Streaming Chunk Bubble */}
        {isStreaming && (
          <div className="flex items-start gap-3 text-xs leading-relaxed max-w-3xl me-auto animate-in fade-in duration-200">
            <div className="size-7 rounded-lg bg-card text-foreground border border-border flex items-center justify-center shrink-0 mt-0.5">
              <Bot className="size-3.5" />
            </div>
            <div className="flex flex-col rounded-xl px-3.5 py-2.5 shadow-2xs max-w-2xl border bg-card text-foreground border-border">
              <div className="whitespace-pre-wrap select-text break-words font-sans text-xs">
                {streamingText ? renderFormattedText(streamingText) : ""}
                <span className="inline-block w-1.5 h-3.5 bg-primary ms-1 align-middle animate-pulse" />
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[10px] text-muted-foreground">
                <DotmSquare4 size={10} color="#71717A" />
                <span>{t("playground.generating", "Generating response...")}</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 3. Composer Textarea */}
      <div className="p-3 border-t border-border bg-card/60 backdrop-blur-xs">
        <form onSubmit={handleSubmit} className="relative flex items-end gap-2">
          <div className="relative flex-1">
            <Textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t(
                "playground.placeholder",
                "Ask a question or test a prompt... (Shift+Enter for newline)"
              )}
              disabled={isStreaming || disabled}
              rows={1}
              className="min-h-11 max-h-36 resize-none pe-12 py-3 text-xs font-sans rounded-xl border-border bg-background focus-visible:ring-1 focus-visible:ring-primary shadow-2xs"
            />
          </div>

          <Button
            type="submit"
            disabled={!prompt.trim() || isStreaming || disabled}
            size="action"
            className="h-11 px-4 text-xs font-medium rounded-xl gap-1.5 shrink-0 shadow-xs"
          >
            {isStreaming ? (
              <DotmSquare4 size={14} color="#FFFFFF" />
            ) : (
              <>
                <span>{t("playground.send", "Send")}</span>
                <CornerDownLeft className="size-3.5" />
              </>
            )}
          </Button>
        </form>
      </div>

      {/* Clear Thread Confirmation Dialog */}
      <ConfirmDialog
        open={confirmClearOpen}
        onOpenChange={setConfirmClearOpen}
        title={t("playground.clear_title", "Clear Conversation History?")}
        description={t(
          "playground.clear_desc",
          "Are you sure you want to clear all messages from this session? The thread settings and configuration will remain intact."
        )}
        confirmText={t("playground.clear_confirm", "Clear Chat")}
        onConfirm={() => {
          onClearChat();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
