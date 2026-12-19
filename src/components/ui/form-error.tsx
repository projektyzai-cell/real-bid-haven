import { AlertCircle } from "lucide-react";

import { cn } from "@/lib/utils";

/** Inline validation message shown under a form field. Renders nothing without a message. */
export function FormError({ id, children, className }: {
  id?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      id={id}
      role="alert"
      className={cn(
        "mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-xl border border-destructive-border bg-destructive-soft p-3 text-[13px] leading-snug text-foreground",
        className,
      )}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
