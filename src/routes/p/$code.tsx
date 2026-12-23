import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AlertCircle, Loader2 } from "lucide-react";
import { PassportDownloadButton } from "@/components/PassportDownloadButton";
import { TenantPassportCard } from "@/components/TenantPassportCard";
import { passportFromView } from "@/lib/passport-presentation";

export const Route = createFileRoute("/p/$code")({
  head: () => ({ meta: [{ title: "Paszport najemcy StaySafe" }] }),
  component: PublicPassportPage,
});

function PublicPassportPage() {
  const { code } = Route.useParams();

  const { data: passportPayload, isLoading, error } = useQuery({
    queryKey: ["public-passport", code],
    queryFn: async () => {
      // Returns the passport only to its owner or an administrator.
      const { data, error: viewError } = await supabase.rpc("get_passport_view_by_serial", { _serial: code });
      if (viewError || !data) throw viewError || new Error("Nie znaleziono paszportu");
      return passportFromView(data);
    },
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <Loader2 className="h-8 w-8 animate-spin text-gold" />
      </div>
    );
  }

  if (error || !passportPayload) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4">
        <div className="mx-auto max-w-md rounded-3xl border border-gold-border bg-card p-8 text-center shadow-xl">
          <AlertCircle className="mx-auto h-12 w-12 text-destructive" />
          <h1 className="mt-4 text-xl font-bold text-foreground">Paszport jest prywatny</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Paszport może otworzyć jego właściciel lub administrator. Udostępniony paszport znajdziesz w rozmowie po dopasowaniu.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface text-foreground py-10 px-4">
      {/* AUTOMATYCZNE PROPORCJONALNE POMNIEJSZENIE DO DRUKU PIONOWEGO A4 */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
          html, body {
            background-color: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            height: auto !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          /* Ukrywamy wszystko poza właściwą kartą paszportu */
          body * {
            visibility: hidden !important;
          }
          .print-card-wrapper, .print-card-wrapper * {
            visibility: visible !important;
          }
          /* Precyzyjne pozycjonowanie i proporcjonalne zmniejszenie (zoom) */
          .print-card-wrapper {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            zoom: 52% !important; /* Automatycznie skaluje w dół, aby cały dół się zmieścił */
          }
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>

      <div className="container mx-auto max-w-3xl">
        
        {/* Górny pasek akcji (ukrywany przy wydruku) */}
        <div className="mb-6 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-bold tracking-tight text-foreground">Paszport najemcy StaySafe</span>
          </div>
          <div className="flex items-center gap-2">
            <PassportDownloadButton data={passportPayload} label="Pobierz PDF" variant="outline" size="sm" className="gap-1.5 rounded-full border-gold-border bg-card text-foreground hover:bg-gold-tint" />
          </div>
        </div>

        {/* KARTA PASZPORTU */}
        <div className="print-card-wrapper">
          <TenantPassportCard data={passportPayload} />
        </div>

      </div>
    </div>
  );
}
