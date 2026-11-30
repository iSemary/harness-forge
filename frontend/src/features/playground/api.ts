import api from "@/lib/api";
import { getTenantSlug } from "@/lib/tenant";
import type {
  PlaygroundMessage,
  PlaygroundSession,
  PlaygroundSessionConfig,
  PlaygroundTurnPayload,
  SaveOverridesPayload,
  SSEDoneEventData,
  SSEMetadataEventData,
} from "./types";

export const playgroundApi = {
  async listSessions(agentId: string): Promise<PlaygroundSession[]> {
    const res = await api.get(`/agents/${agentId}/playground/sessions`);
    return (res.data?.data ?? res.data) as PlaygroundSession[];
  },

  async createSession(
    agentId: string,
    title: string = "New Chat",
    configJson: PlaygroundSessionConfig = {}
  ): Promise<PlaygroundSession> {
    const res = await api.post(`/agents/${agentId}/playground/sessions`, {
      title,
      config_json: configJson,
    });
    return (res.data?.data ?? res.data) as PlaygroundSession;
  },

  async getSession(agentId: string, sessionId: string): Promise<PlaygroundSession> {
    const res = await api.get(`/agents/${agentId}/playground/sessions/${sessionId}`);
    return (res.data?.data ?? res.data) as PlaygroundSession;
  },

  async updateSession(
    agentId: string,
    sessionId: string,
    payload: { title?: string; config_json?: PlaygroundSessionConfig }
  ): Promise<PlaygroundSession> {
    const res = await api.patch(
      `/agents/${agentId}/playground/sessions/${sessionId}`,
      payload
    );
    return (res.data?.data ?? res.data) as PlaygroundSession;
  },

  async deleteSession(agentId: string, sessionId: string): Promise<void> {
    await api.delete(`/agents/${agentId}/playground/sessions/${sessionId}`);
  },

  async clearSession(agentId: string, sessionId: string): Promise<number> {
    const res = await api.post(`/agents/${agentId}/playground/sessions/${sessionId}/clear`);
    return (res.data?.data?.cleared_count ?? 0) as number;
  },

  async saveOverrides(
    agentId: string,
    payload: SaveOverridesPayload
  ): Promise<{
    success: boolean;
    message: string;
    model: string;
    temperature: number;
    system_prompt: string;
  }> {
    const res = await api.post(`/agents/${agentId}/playground/save-overrides`, payload);
    return res.data?.data ?? res.data;
  },

  async streamTurn(
    agentId: string,
    sessionId: string,
    payload: PlaygroundTurnPayload,
    options: {
      byokKey?: string;
      onMetadata?: (data: SSEMetadataEventData) => void;
      onDelta?: (text: string) => void;
      onDone?: (data: SSEDoneEventData) => void;
      onError?: (err: Error) => void;
      signal?: AbortSignal;
    } = {}
  ): Promise<void> {
    const tenantSlug = getTenantSlug();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    };

    if (tenantSlug) {
      headers["X-Tenant-Slug"] = tenantSlug;
    }

    if (options.byokKey?.trim()) {
      headers["X-LLM-API-Key"] = options.byokKey.trim();
    }

    // Determine target URL for backend reverse proxy
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "/apis/v1";
    const endpoint = `${baseUrl}/agents/${agentId}/playground/sessions/${sessionId}/turns/stream`;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify(payload),
        signal: options.signal,
      });

      if (!response.ok) {
        let errMessage = `HTTP ${response.status} ${response.statusText}`;
        try {
          const errData = await response.json();
          errMessage = errData?.message || errMessage;
        } catch {
          // ignore parsing error
        }
        throw new Error(errMessage);
      }

      if (!response.body) {
        throw new Error("ReadableStream not supported by browser body");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data:")) continue;

          const jsonStr = trimmed.slice(5).trim();
          if (jsonStr === "[DONE]") continue;

          try {
            const parsed = JSON.parse(jsonStr);
            const eventType = parsed.event;
            const eventData = parsed.data;

            if (eventType === "metadata") {
              options.onMetadata?.(eventData as SSEMetadataEventData);
            } else if (eventType === "delta") {
              options.onDelta?.(eventData?.text || "");
            } else if (eventType === "done") {
              options.onDone?.(eventData as SSEDoneEventData);
            } else if (eventType === "error") {
              options.onError?.(new Error(eventData?.message || "Execution error"));
            }
          } catch {
            // Ignore malformed SSE chunk lines
          }
        }
      }
    } catch (err: any) {
      if (err.name === "AbortError") {
        // Stream aborted by user
        return;
      }
      options.onError?.(err instanceof Error ? err : new Error(String(err)));
      throw err;
    }
  },
};
