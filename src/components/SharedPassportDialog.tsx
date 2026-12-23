import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { TenantPassportCard, type PassportData } from "@/components/TenantPassportCard";
import { toast } from "@/lib/notify";
import { passportFromView } from "@/lib/passport-presentation";

export function SharedPassportDialog({
  transactionId,
  chatId,
  open,
  onClose,
}: {
  transactionId?: string;
  chatId?: string;
  open: boolean;
  onClose: () => void;
}) {
  const [data, setData] = useState<PassportData | null>(null);
  const [loading, setLoading] = useState(false);
  // Keep the latest onClose in a ref so it does not retrigger the fetch effect
  // (parent components pass an inline arrow, causing an infinite refetch loop
  // that manifested as the dialog "flickering").
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const { data: view, error } = await supabase.rpc("get_shared_passport_view", chatId
        ? { _chat_id: chatId }
        : { _transaction_id: transactionId as string });
      if (cancelled) return;
      setLoading(false);
      if (error) {
        toast.error(error.message);
        onCloseRef.current();
        return;
      }
      if (!view) {
        toast.error("Brak paszportu do wyświetlenia");
        onCloseRef.current();
        return;
      }
      setData(passportFromView(view));
    })();
    return () => { cancelled = true; };
  }, [open, transactionId, chatId]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Paszport najemcy StaySafe udostępniony w tej transakcji
          </DialogTitle>
        </DialogHeader>
        {loading || !data ? (
          <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Ładuję paszport…
          </div>
        ) : (
          <TenantPassportCard data={data} />
        )}
      </DialogContent>
    </Dialog>
  );
}
