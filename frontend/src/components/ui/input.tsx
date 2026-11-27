"use client";

import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";

function Input({
  className,
  type,
  size = "default",
  hidePasswordToggle = false,
  disabled,
  ...props
}: Omit<React.ComponentProps<"input">, "size"> & {
  size?: "default" | "action";
  hidePasswordToggle?: boolean;
}) {
  const [showPassword, setShowPassword] = React.useState(false);

  const baseClassName =
    "w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none data-[size=action]:h-9 data-[size=default]:h-8 file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40";

  if (type === "password" && !hidePasswordToggle) {
    return (
      <div className="relative w-full">
        <InputPrimitive
          type={showPassword ? "text" : "password"}
          data-slot="input"
          data-size={size}
          disabled={disabled}
          className={cn(baseClassName, "pe-9", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          disabled={disabled}
          aria-label={showPassword ? "Hide password" : "Show password"}
          aria-pressed={showPassword}
          tabIndex={-1}
          className="absolute end-1 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
        >
          {showPassword ? (
            <EyeOff className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <Eye className="size-4 shrink-0" aria-hidden="true" />
          )}
        </button>
      </div>
    );
  }

  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      data-size={size}
      disabled={disabled}
      className={cn(baseClassName, className)}
      {...props}
    />
  );
}

export { Input };
