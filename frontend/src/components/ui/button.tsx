"use client";

import * as React from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-[loading=true]:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-[loading=true]:[&>svg]:hidden",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        primary: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        outline:
          "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        danger:
          "bg-destructive text-white hover:bg-destructive/90",
        dark: "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        md: "h-9 gap-1.5 px-3.5 text-sm",
        action:
          "h-9 gap-1 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem]",
        lg: "h-9 gap-1.5 px-2.5",
        icon: "size-8",
        "icon-xs": "size-6 rounded-[min(var(--radius-md),10px)] [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7 rounded-[min(var(--radius-md),12px)]",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends ButtonPrimitive.Props,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  loadingText?: React.ReactNode;
  autoLoading?: boolean;
  asChild?: boolean;
}

function Button({
  className,
  variant = "default",
  size = "default",
  loading = false,
  loadingText = "Processing...",
  autoLoading = true,
  asChild = false,
  disabled,
  onClick,
  children,
  ...props
}: ButtonProps) {
  const [asyncLoading, setAsyncLoading] = React.useState(false);
  const isMountedRef = React.useRef(true);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  if (asChild) {
    return (
      <Slot
        className={cn(buttonVariants({ variant, size, className }))}
        {...(props as React.ComponentPropsWithoutRef<typeof Slot>)}
      >
        {children}
      </Slot>
    );
  }

  const isLoading = Boolean(loading || asyncLoading);
  const isEffectivelyDisabled = Boolean(disabled || isLoading);

  const handleClick = (e: Parameters<NonNullable<ButtonPrimitive.Props["onClick"]>>[0]) => {
    if (isEffectivelyDisabled) {
      e.preventDefault?.();
      return;
    }

    if (onClick) {
      const result = (onClick as (event: unknown) => unknown)(e);
      if (autoLoading !== false && result && typeof (result as Promise<unknown>).then === "function") {
        setAsyncLoading(true);
        (result as Promise<unknown>)
          .catch(() => {})
          .finally(() => {
            if (isMountedRef.current) {
              setAsyncLoading(false);
            }
          });
      }
    }
  };

  const dotmSize =
    size === "xs" || size === "icon-xs"
      ? 12
      : size === "sm" || size === "icon-sm"
      ? 14
      : size === "lg" || size === "icon-lg"
      ? 18
      : 15;

  const dotDiameter =
    size === "xs" || size === "icon-xs"
      ? 2
      : size === "sm" || size === "icon-sm"
      ? 2.2
      : size === "lg" || size === "icon-lg"
      ? 2.8
      : 2.4;

  const isIconButton = size?.toString().startsWith("icon");

  return (
    <ButtonPrimitive
      data-slot="button"
      data-loading={isLoading ? "true" : undefined}
      aria-busy={isLoading ? "true" : undefined}
      disabled={isEffectivelyDisabled}
      nativeButton={props.nativeButton ?? (props.render ? false : true)}
      className={cn(buttonVariants({ variant, size, className }))}
      onClick={handleClick}
      {...props}
    >
      {isLoading ? (
        isIconButton ? (
          <DotmSquare4 size={dotmSize} dotSize={dotDiameter} speed={1.5} color="currentColor" />
        ) : (
          <span className="inline-flex items-center gap-2 leading-none">
            <DotmSquare4 size={dotmSize} dotSize={dotDiameter} speed={1.5} color="currentColor" />
            <span className="truncate">{loadingText}</span>
          </span>
        )
      ) : (
        children
      )}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
