import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { TenantPassportCard, type PassportData } from "@/components/TenantPassportCard";
import { refreshMyPassportScore } from "@/lib/passport-actions.functions";
import { passportFromView } from "@/lib/passport-presentation";

export const Route = createFileRoute("/_authenticated/najem/moj-paszport")({
  head: () => ({ meta: [{ title: "Mój Paszport najemcy StaySafe" }] }),
  component: MyPassportPage,
});

function MyPassportPage() {
  const { user } = useAuth();
  const refresh = useServerFn(refreshMyPassportScore);
  const [passport, setPassport] = useState<PassportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      // Bring the stored score up to date with the current history first.
      try { await refresh(); } catch (error) { console.warn("[passport] score refresh failed", error); }
      const { data } = await supabase.rpc("get_my_passport_view");
      if (cancelled) return;
      const view = data as { status?: string | null; serial?: string | null } | null;
      setPassport(view?.status === "approved" && view.serial ? passportFromView(data, { showIdentityName: true }) : null);
      setLoading(false);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <div className="container mx-auto max-w-3xl px-4 py-10">
      <Link to="/najem" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Powrót do Strefy najmu
      </Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Mój Paszport najemcy StaySafe</h1>

      {loading && (
        <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Ładuję paszport…
        </div>
      )}

      {!loading && !passport && (
        <div className="mt-8 rounded-2xl border border-border bg-card p-8 text-center shadow-card">
          <h2 className="text-xl font-semibold">Nie masz jeszcze Paszportu najemcy StaySafe</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Wypełnij krótki wniosek — paszport z numerem i kodem QR powstanie od razu.
          </p>
          <Button asChild className="mt-5 font-bold">
            <Link to="/najem/paszport">Wnioskuj o paszport</Link>
          </Button>
        </div>
      )}

      {!loading && passport && (
        <div className="mt-6">
          <p className="mb-3 text-xs text-muted-foreground">
            Paszport jest prywatny. Możesz wysłać pobrany PDF lub udostępnić go w rozmowie po dopasowaniu.
          </p>
          <TenantPassportCard data={passport} />
        </div>
      )}
    </div>
  );
}
