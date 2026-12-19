import type { ReactNode } from "react";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

/** Full-width notice shown above the page for temporary, site-wide messages. */
export function NoticeBanner({ icon, children, action, onClose, closeLabel, tone = "notice" }: {
  icon: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  tone?: "notice" | "sage";
}) {
  return (
    <div
      role="status"
      className={cn(
        "border-b text-sm text-foreground",
        tone === "sage" ? "border-emerald-border bg-emerald-tint" : "border-gold-border bg-notice",
      )}
    >
      <div className="container mx-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-4 py-2.5 sm:items-center">
        <span className={cn("mt-0.5 shrink-0 sm:mt-0", tone === "sage" ? "text-emerald" : "text-gold-text")}>{icon}</span>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-center sm:gap-4">
          <p className="min-w-0 leading-snug">{children}</p>
          {action && <div className="shrink-0">{action}</div>}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="shrink-0 rounded-full p-1.5 text-faint transition-colors hover:bg-background hover:text-charcoal focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

export const noticeBannerActionClass =
  "inline-flex items-center rounded-full border border-border bg-background px-3.5 py-1.5 text-[13px] font-semibold text-foreground shadow-card transition-colors hover:bg-surface";
