"use client";

import { useI18n } from "@/context/i18n-context";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CONFIRM_DIALOGS, type ConfirmDialogId } from "../config";

interface ConnectionConfirmDialogsProps {
  disconnectOpen: boolean;
  onDisconnectOpenChange: (open: boolean) => void;
  deleteOpen: boolean;
  onDeleteOpenChange: (open: boolean) => void;
  isDisconnecting: boolean;
  isDeleting: boolean;
  onDisconnect: () => void;
  onDelete: () => void;
}

/** Both confirmation dialogs rendered from CONFIRM_DIALOGS — no per-dialog JSX. */
export function ConnectionConfirmDialogs({
  disconnectOpen,
  onDisconnectOpenChange,
  deleteOpen,
  onDeleteOpenChange,
  isDisconnecting,
  isDeleting,
  onDisconnect,
  onDelete,
}: ConnectionConfirmDialogsProps) {
  const { t } = useI18n();

  const runtime: Record<
    ConfirmDialogId,
    { open: boolean; onOpenChange: (open: boolean) => void; loading: boolean; onConfirm: () => void }
  > = {
    disconnect: {
      open: disconnectOpen,
      onOpenChange: onDisconnectOpenChange,
      loading: isDisconnecting,
      onConfirm: onDisconnect,
    },
    delete: {
      open: deleteOpen,
      onOpenChange: onDeleteOpenChange,
      loading: isDeleting,
      onConfirm: onDelete,
    },
  };

  return (
    <>
      {CONFIRM_DIALOGS.map((def) => {
        const rt = runtime[def.id];
        return (
          <ConfirmDialog
            key={def.id}
            open={rt.open}
            onOpenChange={rt.onOpenChange}
            title={def.title}
            description={t(def.descriptionKey, def.descriptionFallback)}
            confirmText={def.confirmText}
            loading={rt.loading}
            onConfirm={rt.onConfirm}
          />
        );
      })}
    </>
  );
}
