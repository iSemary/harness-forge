"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useI18n } from "@/context/i18n-context";
import { type AgentRow } from "@/lib/resources";
import { playgroundApi } from "./api";
import { ChatPane } from "./chat-pane";
import { ContextInspector } from "./context-inspector";
import { SessionSidebar } from "./session-sidebar";
import type {
  CitationItem,
  PlaygroundMessage,
  PlaygroundSession,
  PlaygroundSessionConfig,
  RAGDecisionMeta,
  SSEDoneEventData,
  SSEMetadataEventData,
} from "./types";

interface PlaygroundTabProps {
  agentId: string;
  agent: AgentRow;
  onAgentUpdated?: (updated: AgentRow) => void;
}

export function PlaygroundTab({ agentId, agent, onAgentUpdated }: PlaygroundTabProps) {
  const { t } = useI18n();

  // Sessions state
  const [sessions, setSessions] = useState<PlaygroundSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [loadingSessions, setLoadingSessions] = useState(true);

  // Active chat state
  const [messages, setMessages] = useState<PlaygroundMessage[]>([]);
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Live overrides state (initialized from active session config or agent defaults)
  const [model, setModel] = useState<string>(agent.model || "gpt-4o");
  const [temperature, setTemperature] = useState<number>(agent.temperature ?? 0.2);
  const [maxTokens, setMaxTokens] = useState<number>(1500);
  const [systemPrompt, setSystemPrompt] = useState<string>(agent.system_prompt || "");
  const [ragMode, setRagMode] = useState<"auto" | "always" | "off">("auto");
  const [topK, setTopK] = useState<number>(5);
  const [hybridAlpha, setHybridAlpha] = useState<number>(0.7);
  const [byokKey, setByokKey] = useState<string>("");
  const [savingOverrides, setSavingOverrides] = useState(false);

  // Telemetry & Inspector state
  const [providerMode, setProviderMode] = useState<"live" | "simulated">("simulated");
  const [latestRAGDecision, setLatestRAGDecision] = useState<RAGDecisionMeta | null>(null);
  const [latestCitations, setLatestCitations] = useState<CitationItem[]>([]);
  const [latestAssembledPrompt, setLatestAssembledPrompt] = useState<
    Array<{ role: string; content: string }> | null
  >(null);
  const [latestExecutionCode, setLatestExecutionCode] = useState<string | null>(null);
  const [highlightedCitationIndex, setHighlightedCitationIndex] = useState<number | null>(null);

  // 1. Fetch sessions on mount
  const loadSessions = useCallback(async () => {
    try {
      setLoadingSessions(true);
      const list = await playgroundApi.listSessions(agentId);
      setSessions(list);
      if (list.length > 0 && !activeSessionId) {
        setActiveSessionId(list[0].id);
      }
    } catch (err: any) {
      toast.error(err?.message || t("playground.load_sessions_failed", "Failed to load chat sessions"));
    } finally {
      setLoadingSessions(false);
    }
  }, [agentId, activeSessionId, t]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // 2. Load active session messages and config
  const loadActiveSession = useCallback(async (sessionId: string) => {
    try {
      const data = await playgroundApi.getSession(agentId, sessionId);
      const sessionMessages = data.messages || [];
      setMessages(sessionMessages);

      // Restore session overrides if present
      const cfg: PlaygroundSessionConfig = data.config_json || {};
      if (cfg.model_id) setModel(cfg.model_id);
      if (cfg.temperature !== undefined) setTemperature(cfg.temperature);
      if (cfg.max_tokens !== undefined) setMaxTokens(cfg.max_tokens);
      if (cfg.system_prompt !== undefined) setSystemPrompt(cfg.system_prompt);
      if (cfg.rag_mode) setRagMode(cfg.rag_mode);
      if (cfg.top_k !== undefined) setTopK(cfg.top_k);
      if (cfg.hybrid_alpha !== undefined) setHybridAlpha(cfg.hybrid_alpha);

      // Restore telemetry from latest assistant message
      const assistantMessages = sessionMessages.filter((m) => m.role === "assistant");
      if (assistantMessages.length > 0) {
        const last = assistantMessages[assistantMessages.length - 1];
        setLatestCitations(last.citations_json || []);
        setLatestRAGDecision(last.rag_meta_json || null);
        setLatestAssembledPrompt(last.assembled_prompt_json || null);
        setProviderMode(last.provider_mode || "simulated");
      } else {
        setLatestCitations([]);
        setLatestRAGDecision(null);
        setLatestAssembledPrompt(null);
      }
    } catch (err: any) {
      toast.error(err?.message || t("playground.load_chat_failed", "Failed to load chat history"));
    }
  }, [agentId, t]);

  useEffect(() => {
    if (activeSessionId) {
      loadActiveSession(activeSessionId);
    } else {
      setMessages([]);
    }
  }, [activeSessionId, loadActiveSession]);

  // 3. Create Session
  const handleCreateSession = async () => {
    try {
      const newSession = await playgroundApi.createSession(agentId, "New Chat", {
        model_id: model,
        temperature,
        max_tokens: maxTokens,
        system_prompt: systemPrompt,
        rag_mode: ragMode,
        top_k: topK,
        hybrid_alpha: hybridAlpha,
      });
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(newSession.id);
      setMessages([]);
      setStreamingText(null);
      toast.success(t("playground.new_chat_created", "New conversation started"));
    } catch (err: any) {
      toast.error(err?.message || t("playground.create_chat_failed", "Failed to create new chat"));
    }
  };

  // 4. Delete Session
  const handleDeleteSession = async (sessionId: string) => {
    try {
      await playgroundApi.deleteSession(agentId, sessionId);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        setActiveSessionId(remaining.length > 0 ? remaining[0].id : null);
      }
      toast.success(t("playground.chat_deleted", "Conversation deleted"));
    } catch (err: any) {
      toast.error(err?.message || t("playground.delete_failed", "Failed to delete chat"));
    }
  };

  // 5. Rename Session
  const handleRenameSession = async (sessionId: string, newTitle: string) => {
    try {
      const updated = await playgroundApi.updateSession(agentId, sessionId, { title: newTitle });
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, title: updated.title } : s)));
    } catch (err: any) {
      toast.error(err?.message || t("playground.rename_failed", "Failed to rename chat"));
    }
  };

  // 6. Clear Active Session Messages
  const handleClearChat = async () => {
    if (!activeSessionId) return;
    try {
      await playgroundApi.clearSession(agentId, activeSessionId);
      setMessages([]);
      setStreamingText(null);
      setLatestCitations([]);
      setLatestRAGDecision(null);
      setLatestAssembledPrompt(null);
      toast.success(t("playground.chat_cleared", "Conversation messages cleared"));
    } catch (err: any) {
      toast.error(err?.message || t("playground.clear_failed", "Failed to clear chat"));
    }
  };

  // 7. Send Turn & Stream Response
  const handleSendMessage = async (userPrompt: string) => {
    let targetSessionId = activeSessionId;

    // Auto-create session if none active
    if (!targetSessionId) {
      try {
        const autoSession = await playgroundApi.createSession(agentId, userPrompt.slice(0, 30), {
          model_id: model,
          temperature,
          max_tokens: maxTokens,
          system_prompt: systemPrompt,
          rag_mode: ragMode,
          top_k: topK,
          hybrid_alpha: hybridAlpha,
        });
        setSessions((prev) => [autoSession, ...prev]);
        setActiveSessionId(autoSession.id);
        targetSessionId = autoSession.id;
      } catch (err: any) {
        toast.error(err?.message || "Failed to initialize conversation session");
        return;
      }
    }

    // Append optimistic user message
    const tempUserMsg: PlaygroundMessage = {
      id: `temp-${Date.now()}`,
      session_id: targetSessionId,
      agent_id: agentId,
      role: "user",
      content: userPrompt,
      model_used: model,
      provider_mode: "simulated",
      tokens_prompt: 0,
      tokens_completion: 0,
      tokens_total: 0,
      latency_ms: 0,
      cost_usd: 0,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    // Prepare streaming
    setIsStreaming(true);
    setStreamingText("");
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      await playgroundApi.streamTurn(
        agentId,
        targetSessionId,
        {
          prompt: userPrompt,
          model_id: model,
          temperature,
          max_tokens: maxTokens,
          system_prompt: systemPrompt,
          rag_mode: ragMode,
          top_k: topK,
          hybrid_alpha: hybridAlpha,
        },
        {
          byokKey: byokKey || undefined,
          signal: abortController.signal,
          onMetadata: (data: SSEMetadataEventData) => {
            setProviderMode(data.provider_mode);
            setLatestRAGDecision(data.rag_decision);
            setLatestCitations(data.citations || []);
            setLatestAssembledPrompt(data.assembled_prompt || null);
          },
          onDelta: (textChunk: string) => {
            setStreamingText((prev) => (prev ?? "") + textChunk);
          },
          onDone: (data: SSEDoneEventData) => {
            const assistantMsg = data.message;
            setMessages((prev) => {
              // Replace optimistic user msg id if needed and append assistant msg
              return [...prev, assistantMsg];
            });
            setLatestExecutionCode(data.run_code);
            setStreamingText(null);
            setIsStreaming(false);
            // Refresh sessions list to update last_message_at and auto-generated title
            loadSessions();
          },
          onError: (err: Error) => {
            setIsStreaming(false);
            setStreamingText(null);
            toast.error(err.message || t("playground.stream_error", "Streaming failed"));
          },
        }
      );
    } catch (err: any) {
      if (err.name !== "AbortError") {
        toast.error(err?.message || t("playground.execution_error", "Failed to execute chat turn"));
      }
      setIsStreaming(false);
      setStreamingText(null);
    }
  };

  // 8. Stop streaming
  const handleStopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    toast.info(t("playground.stopped", "Generation stopped"));
  };

  // 9. Save overrides back to Agent
  const handleSaveToAgent = async () => {
    setSavingOverrides(true);
    try {
      const resp = await playgroundApi.saveOverrides(agentId, {
        model,
        temperature,
        system_prompt: systemPrompt,
      });
      toast.success(resp.message || t("playground.overrides_saved", "Agent configuration updated!"));
      onAgentUpdated?.({
        ...agent,
        model: resp.model,
        temperature: resp.temperature,
        system_prompt: resp.system_prompt,
      });
    } catch (err: any) {
      toast.error(err?.message || t("playground.save_overrides_failed", "Failed to save overrides"));
    } finally {
      setSavingOverrides(false);
    }
  };

  const latestAssistantMessage =
    messages.filter((m) => m.role === "assistant").slice(-1)[0] || null;

  return (
    <div className="h-[calc(100vh-14rem)] min-h-[580px] max-h-[820px] rounded-xl border border-border bg-card overflow-hidden flex flex-row shadow-xs">
      {/* 1. Left Session History Sidebar */}
      <SessionSidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={setActiveSessionId}
        onCreateSession={handleCreateSession}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        loading={loadingSessions}
      />

      {/* 2. Center Chat Stream Pane */}
      <ChatPane
        agentName={agent.name}
        agentRole={agent.role}
        messages={messages}
        streamingText={streamingText}
        isStreaming={isStreaming}
        activeModel={model}
        ragMode={ragMode}
        providerMode={providerMode}
        onSendMessage={handleSendMessage}
        onStopStreaming={handleStopStreaming}
        onClearChat={handleClearChat}
        onCitationClick={(idx) => {
          setHighlightedCitationIndex(idx);
          setTimeout(() => setHighlightedCitationIndex(null), 3000);
        }}
        disabled={loadingSessions}
      />

      {/* 3. Right Context & Controls Inspector */}
      <ContextInspector
        agentId={agentId}
        systemPrompt={systemPrompt}
        onSystemPromptChange={setSystemPrompt}
        model={model}
        onModelChange={setModel}
        temperature={temperature}
        onTemperatureChange={setTemperature}
        maxTokens={maxTokens}
        onMaxTokensChange={setMaxTokens}
        ragMode={ragMode}
        onRagModeChange={setRagMode}
        topK={topK}
        onTopKChange={setTopK}
        hybridAlpha={hybridAlpha}
        onHybridAlphaChange={setHybridAlpha}
        byokKey={byokKey}
        onByokKeyChange={setByokKey}
        latestRAGDecision={latestRAGDecision}
        latestCitations={latestCitations}
        latestAssembledPrompt={latestAssembledPrompt}
        latestMessage={latestAssistantMessage}
        latestExecutionCode={latestExecutionCode}
        onSaveToAgent={handleSaveToAgent}
        savingOverrides={savingOverrides}
        highlightedCitationIndex={highlightedCitationIndex}
      />
    </div>
  );
}
