import { useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { refreshLeasePassportScore } from "@/lib/passport-actions.functions";

/**
 * Recalculates the tenant's passport score after a lease event (contract
 * concluded, late payment reported or withdrawn, rating added). Best effort:
 * the score is also recalculated whenever the passport is opened.
 */
export function usePassportRefresh() {
  const refresh = useServerFn(refreshLeasePassportScore);
  return useCallback((transactionId: string) => {
    refresh({ data: { transactionId } }).catch((error) => console.warn("[passport] score refresh failed", error));
  }, [refresh]);
}
