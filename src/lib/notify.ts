import { toast as sonner, type ExternalToast } from "sonner";

import i18n from "@/lib/i18n";
import { classifyError } from "@/lib/friendly-error";

/**
 * The app's notifications. Same API as sonner's `toast`, except that `error`
 * never shows a bare technical message: it is replaced by a plain one with a next step.
 */
function error(message: unknown, options?: ExternalToast) {
  const kind = classifyError(message);
  if (!kind) return sonner.error(message as string, options);
  if (typeof message === "string" && message.trim()) console.error("[notify]", message);
  return sonner.error(i18n.t(`notify.${kind}Title`), {
    description: i18n.t(`notify.${kind}Body`),
    ...options,
  });
}

export const toast = Object.assign(
  (message: string, options?: ExternalToast) => sonner(message, options),
  {
    success: sonner.success,
    info: sonner.info,
    warning: sonner.warning,
    loading: sonner.loading,
    dismiss: sonner.dismiss,
    error,
  },
);
