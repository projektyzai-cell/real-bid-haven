import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { PassportData } from "@/lib/passport-presentation";

export function PassportDownloadButton({ data, label = "Pobierz paszport (PDF)", className, variant = "default", size = "default" }: {
  data: PassportData;
  label?: string;
  className?: string;
  variant?: "default" | "outline";
  size?: "default" | "sm";
}) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    generation.current++;
    setBlob(null);
    setBusy(false);
  }, [data]);

  async function handleClick() {
    if (!blob) {
      const current = generation.current;
      setBusy(true);
      try {
        // Loaded only on a user action: no renderer in the SSR import graph.
        const { createPassportPdfBlob } = await import("@/components/PassportPdf");
        const generated = await createPassportPdfBlob(data);
        if (current !== generation.current) return;
        setBlob(generated);
        toast.success("PDF gotowy. Kliknij „Zapisz paszport (PDF)”, aby go pobrać.");
      } catch (error) {
        console.error("[passport-pdf] Nie udało się przygotować PDF", error);
        toast.error("Nie udało się wygenerować PDF. Spróbuj ponownie.");
      } finally {
        if (current === generation.current) setBusy(false);
      }
      return;
    }
    // A separate synchronous user click preserves Safari's download activation.
    const filename = `paszport-${data.serial}.pdf`;
    const file = new File([blob], filename, { type: "application/pdf" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return;
      } catch (error) {
        if ((error as DOMException).name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  return <Button onClick={handleClick} disabled={busy} className={className} variant={variant} size={size}>
    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
    {busy ? "Przygotowuję PDF…" : blob ? "Zapisz paszport (PDF)" : label}
  </Button>;
}