"use client";

import React, { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { MessageSquare, Plus, Trash2, Edit2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";
import type { PlaygroundSession } from "./types";

interface SessionSidebarProps {
  sessions: PlaygroundSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onCreateSession: () => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
  loading?: boolean;
}

export function SessionSidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  onRenameSession,
  loading = false,
}: SessionSidebarProps) {
  const { t, isRTL } = useI18n();
  const [sessionToDelete, setSessionToDelete] = useState<PlaygroundSession | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const handleStartRename = (s: PlaygroundSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(s.id);
    setEditingTitle(s.title);
  };

  const handleSaveRename = (s: PlaygroundSession, e: React.MouseEvent) => {
    e.stopPropagation();
    if (editingTitle.trim() && editingTitle.trim() !== s.title) {
      onRenameSession(s.id, editingTitle.trim());
    }
    setEditingId(null);
  };

  const handleCancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  return (
    <div className="w-64 border-e border-border flex flex-col h-full bg-card/60 select-none">
      {/* Header with New Chat CTA */}
      <div className="p-3 border-b border-border flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground tracking-tight">
          {t("playground.chats", "Conversations")}
        </span>
        <Button
          onClick={onCreateSession}
          size="action"
          className="h-8 px-2.5 text-xs font-medium gap-1.5 shadow-2xs"
          disabled={loading}
        >
          <Plus className="size-3.5" />
          <span>{t("playground.new_chat", "New Chat")}</span>
        </Button>
      </div>

      {/* Session List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 px-3 text-center text-muted-foreground">
            <MessageSquare className="size-8 text-zinc-300 dark:text-zinc-700 mb-2 stroke-[1.5]" />
            <p className="text-xs font-medium text-foreground">
              {t("playground.no_sessions", "No conversations yet")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {t("playground.start_chat_desc", "Start a chat to test agent responses and context.")}
            </p>
          </div>
        ) : (
          sessions.map((s) => {
            const isActive = s.id === activeSessionId;
            const isEditing = editingId === s.id;

            return (
              <div
                key={s.id}
                onClick={() => !isEditing && onSelectSession(s.id)}
                className={cn(
                  "group relative flex flex-col p-2.5 rounded-lg text-left transition-colors cursor-pointer border",
                  isActive
                    ? "bg-zinc-100/90 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-foreground shadow-2xs"
                    : "border-transparent hover:bg-zinc-50 dark:hover:bg-zinc-900/50 text-muted-foreground hover:text-foreground"
                )}
              >
                {/* Title & Actions */}
                <div className="flex items-center justify-between gap-1">
                  {isEditing ? (
                    <div className="flex items-center gap-1 w-full" onClick={(e) => e.stopPropagation()}>
                      <Input
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        className="h-6 text-xs px-1.5 py-0"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveRename(s, e as any);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                      />
                      <button
                        onClick={(e) => handleSaveRename(s, e)}
                        className="p-1 hover:text-emerald-600 rounded text-muted-foreground"
                      >
                        <Check className="size-3.5" />
                      </button>
                      <button
                        onClick={handleCancelRename}
                        className="p-1 hover:text-rose-600 rounded text-muted-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <MessageSquare
                          className={cn(
                            "size-3.5 shrink-0",
                            isActive ? "text-primary" : "text-muted-foreground/70"
                          )}
                        />
                        <span className="text-xs font-medium truncate leading-tight">
                          {s.title || t("playground.untitled", "Untitled Chat")}
                        </span>
                      </div>

                      {/* Hover action buttons */}
                      <div className="hidden group-hover:flex items-center gap-0.5 ms-1">
                        <button
                          onClick={(e) => handleStartRename(s, e)}
                          title={t("common.edit", "Rename")}
                          className="p-1 text-muted-foreground hover:text-foreground hover:bg-background/80 rounded"
                        >
                          <Edit2 className="size-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSessionToDelete(s);
                          }}
                          title={t("common.delete", "Delete")}
                          className="p-1 text-muted-foreground hover:text-destructive hover:bg-background/80 rounded"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Subtitle with Message Count and Date */}
                {!isEditing && (
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground/80 mt-1 tabular-nums">
                    <span>
                      {s.message_count ?? 0}{" "}
                      {t("playground.msgs", "msgs")}
                    </span>
                    <span>
                      {s.last_message_at
                        ? formatDistanceToNow(new Date(s.last_message_at), { addSuffix: true })
                        : formatDistanceToNow(new Date(s.created_at), { addSuffix: true })}
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={!!sessionToDelete}
        onOpenChange={(open) => !open && setSessionToDelete(null)}
        title={t("playground.delete_title", "Delete Conversation?")}
        description={t(
          "playground.delete_desc",
          "Are you sure you want to delete this chat thread and all its messages? This action cannot be undone."
        )}
        confirmText={t("common.delete", "Delete")}
        onConfirm={() => {
          if (sessionToDelete) {
            onDeleteSession(sessionToDelete.id);
            setSessionToDelete(null);
          }
        }}
      />
    </div>
  );
}
