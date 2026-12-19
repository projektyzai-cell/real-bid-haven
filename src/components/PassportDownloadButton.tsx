import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "@/lib/notify";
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
  const { t } = useTranslation();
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
        toast.success(t("notify.pdfReadyTitle"), {
          description: t("notify.pdfReadyBody"),
          duration: 12_000,
          // The click on the notification is its own user action, so the download is allowed.
          action: { label: t("notify.pdfReadyAction"), onClick: () => { void save(generated); } },
        });
      } catch (error) {
        console.error("[passport-pdf] Nie udało się przygotować PDF", error);
        toast.error(t("notify.pdfFailTitle"), {
          description: t("notify.pdfFailBody"),
          action: { label: t("notify.retry"), onClick: () => { void handleClick(); } },
        });
      } finally {
        if (current === generation.current) setBusy(false);
      }
      return;
    }
    // A separate synchronous user click preserves Safari's download activation.
    await save(blob);
  }

  async function save(blob: Blob) {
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