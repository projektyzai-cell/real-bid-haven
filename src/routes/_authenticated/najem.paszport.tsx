import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { PassportApplicationForm } from "@/components/PassportApplicationForm";

export const Route = createFileRoute("/_authenticated/najem/paszport")({
  head: () => ({ meta: [{ title: "Wnioskuj o Paszport najemcy StaySafe" }] }),
  component: PassportPage,
});

function PassportPage() {
  const { user } = useAuth();
  return (
    <div className="container mx-auto max-w-3xl px-4 py-10">
      <Link
        to="/najem"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Powrót do Strefy najmu
      </Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Wnioskuj o Paszport najemcy StaySafe</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Paszport opiera się na Twoich deklaracjach i historii najmu w StaySafe. Nie prosimy o PESEL, numer dokumentu, wyciągi bankowe ani umowy o pracę.
      </p>
      {user && <PassportApplicationForm userId={user.id} />}
    </div>
  );
}
