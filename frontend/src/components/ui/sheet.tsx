"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type SheetWidthPreset = "default" | "sm" | "md" | "lg" | "xl" | "half" | "full";

function widthPresetClass(preset: SheetWidthPreset): string {
  switch (preset) {
    case "sm":
      return "sm:max-w-xl lg:max-w-[640px]";
    case "md":
      return "sm:max-w-2xl lg:max-w-[768px]";
    case "lg":
      return "sm:max-w-4xl lg:max-w-[1040px]";
    case "xl":
      return "sm:max-w-[85vw] lg:max-w-[1280px]";
    case "half":
      return "sm:max-w-[70vw] lg:max-w-[920px]";
    case "default":
      return "sm:max-w-[85vw] md:max-w-[820px] lg:max-w-[920px] xl:max-w-[980px]";
    case "full":
      return "sm:max-w-[96vw]";
  }
}

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs",
        className
      )}
      {...props}
    />
  );
}

export interface SheetContentProps extends SheetPrimitive.Popup.Props {
  side?: "top" | "right" | "bottom" | "left";
  showCloseButton?: boolean;
  widthPreset?: SheetWidthPreset;
  resizable?: boolean;
  minWidth?: number;
  maxWidth?: number;
  defaultWidth?: number;
  storageKey?: string;
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  widthPreset = "default",
  resizable = true,
  minWidth = 420,
  maxWidth = 1600,
  defaultWidth,
  storageKey,
  style,
  ...props
}: SheetContentProps) {
  const [width, setWidth] = React.useState<number | undefined>(() => {
    if (typeof window === "undefined") return defaultWidth;
    if (storageKey) {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= minWidth) return parsed;
      }
    }
    return defaultWidth;
  });

  const [isDragging, setIsDragging] = React.useState(false);
  const popupRef = React.useRef<HTMLDivElement>(null);
  const startPosRef = React.useRef<{ startX: number; startWidth: number }>({ startX: 0, startWidth: 0 });

  const isMobile = (props as Record<string, unknown>)["data-mobile"] === "true";
  const isHorizontal = side === "left" || side === "right";
  const canResize = resizable && isHorizontal && !isMobile;

  const handlePointerDown = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!canResize) return;
      e.preventDefault();
      e.stopPropagation();

      const currentWidth = popupRef.current?.getBoundingClientRect().width ?? 700;
      startPosRef.current = {
        startX: e.clientX,
        startWidth: currentWidth,
      };

      setIsDragging(true);
      document.body.style.userSelect = "none";
      document.body.style.cursor = "ew-resize";

      const onPointerMove = (moveEvent: PointerEvent) => {
        const delta =
          side === "right"
            ? startPosRef.current.startX - moveEvent.clientX
            : moveEvent.clientX - startPosRef.current.startX;

        const maxAllowed = Math.min(
          maxWidth,
          window.innerWidth - 32
        );
        const newWidth = Math.min(
          Math.max(startPosRef.current.startWidth + delta, minWidth),
          maxAllowed
        );

        setWidth(newWidth);
      };

      const onPointerUp = () => {
        setIsDragging(false);
        document.body.style.userSelect = "";
        document.body.style.cursor = "";
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);

        setWidth((finalWidth) => {
          if (finalWidth && storageKey && typeof window !== "undefined") {
            try {
              window.localStorage.setItem(storageKey, String(Math.round(finalWidth)));
            } catch {
              // ignore
            }
          }
          return finalWidth;
        });
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
    },
    [canResize, maxWidth, minWidth, side, storageKey]
  );

  const handleResetWidth = React.useCallback(() => {
    setWidth(undefined);
    if (storageKey && typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
    }
  }, [storageKey]);

  const sideClasses =
    side === "left"
      ? "inset-y-0 left-0 h-full w-full border-r data-starting-style:-translate-x-full data-ending-style:-translate-x-full"
      : side === "top"
      ? "inset-x-0 top-0 h-auto border-b data-starting-style:-translate-y-full data-ending-style:-translate-y-full"
      : side === "bottom"
      ? "inset-x-0 bottom-0 h-auto border-t data-starting-style:translate-y-full data-ending-style:translate-y-full"
      : "inset-y-0 right-0 h-full w-full border-l data-starting-style:translate-x-full data-ending-style:translate-x-full";

  const popupStyle: React.CSSProperties = {
    ...style,
    ...(width !== undefined && canResize
      ? {
          width: `${width}px`,
          maxWidth: "96vw",
        }
      : {}),
  };

  return (
    <SheetPrimitive.Portal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        ref={popupRef}
        data-slot="sheet-content"
        style={popupStyle}
        className={cn(
          "fixed z-50 flex flex-col bg-background text-foreground shadow-lg transition-transform duration-200 ease-out outline-none",
          sideClasses,
          (width === undefined || !canResize) && isHorizontal && widthPresetClass(widthPreset),
          isDragging && "!transition-none !duration-0",
          className
        )}
        {...props}
      >
        {canResize && side === "right" && (
          <div
            role="separator"
            aria-orientation="vertical"
            title="Drag to resize panel (double-click to reset)"
            onPointerDown={handlePointerDown}
            onDoubleClick={handleResetWidth}
            className={cn(
              "group/resizer absolute inset-y-0 -left-2 w-4 cursor-ew-resize select-none z-50 flex items-center justify-center touch-none",
              isDragging && "cursor-ew-resize"
            )}
          >
            {/* Full-height subtle line highlight on hover/drag */}
            <div
              className={cn(
                "absolute inset-y-0 left-2 w-0.5 bg-transparent transition-colors group-hover/resizer:bg-primary/50",
                isDragging && "bg-primary"
              )}
            />
            {/* Centered pill handle */}
            <div
              className={cn(
                "relative z-10 flex h-10 w-2 items-center justify-center rounded-full border border-border/80 bg-muted/90 shadow-xs transition-all group-hover/resizer:h-16 group-hover/resizer:w-2.5 group-hover/resizer:border-primary/60 group-hover/resizer:bg-primary/20",
                isDragging && "h-20 w-3 border-primary bg-primary/30 shadow-sm"
              )}
            >
              <div className="flex flex-col gap-0.5 items-center justify-center pointer-events-none">
                <span className="size-0.5 rounded-full bg-foreground/60" />
                <span className="size-0.5 rounded-full bg-foreground/60" />
                <span className="size-0.5 rounded-full bg-foreground/60" />
              </div>
            </div>
          </div>
        )}

        {canResize && side === "left" && (
          <div
            role="separator"
            aria-orientation="vertical"
            title="Drag to resize panel (double-click to reset)"
            onPointerDown={handlePointerDown}
            onDoubleClick={handleResetWidth}
            className={cn(
              "group/resizer absolute inset-y-0 -right-2 w-4 cursor-ew-resize select-none z-50 flex items-center justify-center touch-none",
              isDragging && "cursor-ew-resize"
            )}
          >
            <div
              className={cn(
                "absolute inset-y-0 right-2 w-0.5 bg-transparent transition-colors group-hover/resizer:bg-primary/50",
                isDragging && "bg-primary"
              )}
            />
            <div
              className={cn(
                "relative z-10 flex h-10 w-2 items-center justify-center rounded-full border border-border/80 bg-muted/90 shadow-xs transition-all group-hover/resizer:h-16 group-hover/resizer:w-2.5 group-hover/resizer:border-primary/60 group-hover/resizer:bg-primary/20",
                isDragging && "h-20 w-3 border-primary bg-primary/30 shadow-sm"
              )}
            >
              <div className="flex flex-col gap-0.5 items-center justify-center pointer-events-none">
                <span className="size-0.5 rounded-full bg-foreground/60" />
                <span className="size-0.5 rounded-full bg-foreground/60" />
                <span className="size-0.5 rounded-full bg-foreground/60" />
              </div>
            </div>
          </div>
        )}

        {children}
        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={<Button variant="ghost" size="icon-sm" className="absolute top-3 end-3" />}
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Popup>
    </SheetPrimitive.Portal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1.5 border-b border-border px-6 py-4", className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex items-center justify-end gap-2 border-t border-border bg-muted/40 px-6 py-4", className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("font-heading text-base font-semibold text-foreground", className)}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
};
