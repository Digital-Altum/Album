import * as React from "react";
import { cn } from "@/shared/lib/utils";
export function Alert({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="alert"
      className={cn("rounded-lg border border-border bg-secondary p-4 text-sm", className)}
      {...props}
    />
  );
}
