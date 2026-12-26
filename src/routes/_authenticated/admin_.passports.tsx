import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, ExternalLink, FileText, Loader2 } from "lucide-react";
import { toast } from "@/lib/notify";
import { supabase } from "@/integrations/supabase/client";
import {
  listPassportApplications, getPassportAudit, saveAdminNotes, listSocialQueue, decideSocialProfile,
  listNameChangeRequests, decideNameChange, getScoreConfig, updateScoreConfig,
} from "@/lib/admin-passport.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  SCORE_GROUPS, SCORE_ITEMS, SCORE_TOTAL, DEFAULT_SCORE_WEIGHTS, DEFAULT_SCORE_PARAMS,
  scoreGroupTotals, scoreWeightsTotal, scoreConfigErrors, type ScoreParams, type ScoreWeights,
} from "@/lib/trust-score";
import { cn } from "@/lib/utils";

const searchSchema = z.object({ u: z.string().optional() });

export const Route = createFileRoute("/_authenticated/admin_/passports")({
  head: () => ({ meta: [
    { title: "Silnik punktacji paszportu | StaySafe" },
    { name: "description", content: "Ustawienia wag i progów punktacji Paszportu najemcy StaySafe." },
    { property: "og:title", content: "Silnik punktacji paszportu | StaySafe" },
    { property: "og:description", content: "Panel administratora punktacji paszportów." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  validateSearch: searchSchema,
  beforeLoad: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });
    const { data } = await supabase.from("user_roles")
      .select("role").eq("user_id", user.id)
      .in("role", ["admin", "passport_verifier"]);
    if (!data || data.length === 0) throw redirect({ to: "/" });
  },
  component: AdminPassportsPage,
  errorComponent: ({ error }) => <div className="p-6 text-destructive">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-6">404</div>,
});

function AdminPassportsPage() {
  const { u } = Route.useSearch();
  const list = useServerFn(listPassportApplications);
  const q = useQuery({ queryKey: ["admin-passport-apps"], queryFn: () => list() });
  const issued = (q.data ?? []).filter((row) => row.passport_application_status === "approved");

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8">
      <div className="flex items-center justify-between">
        <Link to="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Panel administratora
        </Link>
        <Link to="/admin/passport-stats" className="text-xs font-semibold uppercase tracking-wider text-gold hover:opacity-80">
          Statystyki paszportów →
        </Link>
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Paszport najemcy StaySafe</h1>

      <WeightsManager />
      <SocialQueue />
      <NameChangeQueue />

      <h2 className="mt-10 text-xl font-semibold">Audyt paszportów</h2>
      <div className="mt-4 grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="self-start overflow-hidden rounded-2xl">
          <div className="border-b bg-muted/40 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Wydane paszporty ({issued.length})
          </div>
          {q.isLoading && <div className="p-6 text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin" /> Ładuję…</div>}
          <ul className="max-h-[640px] divide-y overflow-y-auto">
            {issued.map((row) => (
              <li key={row.id}>
                <Link to="/admin/passports" search={{ u: row.id }}
                  className={cn("block px-4 py-3 text-sm hover:bg-muted/50", row.id === u && "bg-muted/60")}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <span className="truncate font-medium">{row.display_name ?? "—"}</span>
                    <span className="font-mono text-xs font-bold">{row.passport_score ?? 0}/100</span>
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {row.passport_serial} · {row.home_city ?? row.passport_city ?? "—"}
                  </div>
                </Link>
              </li>
            ))}
            {q.data && issued.length === 0 && <li className="px-4 py-6 text-sm text-muted-foreground">Brak wydanych paszportów.</li>}
          </ul>
        </Card>
        {u ? <AuditView userId={u} /> : (
          <Card className="flex items-center justify-center rounded-2xl p-12 text-sm text-muted-foreground">
            Wybierz paszport z listy, aby zobaczyć rozbicie punktów.
          </Card>
        )}
      </div>
    </div>
  );
}

// ---------------- 1. Scoring weights ----------------

const PARAM_FIELDS: { key: keyof ScoreParams; label: string; step: string }[] = [
  { key: "firstLeasePoints", label: "B1-01: punkty za pierwszą umowę (od 2 umów — pełna waga)", step: "1" },
  { key: "minAvgLeaseDays", label: "B1-02: minimalna średnia długość umów (dni)", step: "1" },
  { key: "ratingThreshold", label: "B1-04: średnia ocen musi być wyższa niż (skala 1–10)", step: "0.1" },
  { key: "externalSinglePoints", label: "B1-05: punkty za jeden najem poza portalem (więcej niż 1 — pełna waga)", step: "1" },
];

function WeightsManager() {
  const get = useServerFn(getScoreConfig);
  const update = useServerFn(updateScoreConfig);
  const qc = useQueryClient();
  const [weights, setWeights] = useState<ScoreWeights>(DEFAULT_SCORE_WEIGHTS);
  const [params, setParams] = useState<ScoreParams>(DEFAULT_SCORE_PARAMS);
  const [dirty, setDirty] = useState(false);
  const q = useQuery({ queryKey: ["passport-score-config"], queryFn: () => get() });

  useEffect(() => {
    if (!q.data) return;
    setWeights(q.data.weights);
    setParams(q.data.params);
    setDirty(false);
  }, [q.data]);

  const totals = scoreGroupTotals(weights);
  const sum = scoreWeightsTotal(weights);
  const errors = scoreConfigErrors(weights, params);
  const valid = errors.length === 0;
  const canEdit = q.data?.canEdit === true;

  const save = useMutation({
    mutationFn: () => update({ data: { items: weights, params } }),
    onSuccess: (result) => {
      if (result.failed) toast.warning(`Wagi zapisano. Przeliczono: ${result.recalculated}, nie przeliczono: ${result.failed}. Zapisz ponownie, aby ponowić przeliczenie.`);
      else toast.success(`Wagi zapisane. Przeliczono paszporty: ${result.recalculated}.`);
      void qc.invalidateQueries({ queryKey: ["passport-score-config"] });
      void qc.invalidateQueries({ queryKey: ["admin-passport-apps"] });
      void qc.invalidateQueries({ queryKey: ["admin-passport-audit"] });
      void qc.invalidateQueries({ queryKey: ["my-passport"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isPending) return <Card className="mt-6 rounded-2xl p-5"><p role="status">Wczytuję ustawienia punktacji…</p></Card>;
  if (q.isError) return <Card className="mt-6 rounded-2xl p-5"><p role="alert" className="text-destructive">Nie udało się wczytać wag. Zmiany są zablokowane.</p><Button variant="outline" className="mt-3" onClick={() => void q.refetch()}>Spróbuj ponownie</Button></Card>;

  return (
    <Card className="mt-6 rounded-2xl p-5" data-testid="score-engine">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Silnik punktacji paszportu</h2>
        <div className={cn("rounded-full border px-3 py-1 text-sm font-bold", valid ? "border-emerald-border bg-emerald-tint text-emerald-hover" : "border-destructive-border bg-destructive-soft text-destructive")}
          role="status" data-testid="weights-sum">
          Suma: {sum} / {SCORE_TOTAL} pkt
        </div>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Ustal, ile punktów najemca otrzyma za każde kryterium. Wagi to maksymalne punkty, a progi określają warunki ich przyznania. Wynik paszportu wynosi od 0 do 100 pkt.</p>
      {!canEdit && <p className="mt-2 text-sm text-muted-foreground">Masz dostęp tylko do odczytu. Wagi może zmieniać administrator.</p>}
      {!!errors.length && <ul role="alert" className="mt-3 space-y-1 text-sm text-destructive">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
      <fieldset disabled={!canEdit || save.isPending} className="min-w-0">
      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        {SCORE_GROUPS.map((group) => (
          <section key={group.id} className="rounded-xl border border-border p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">{group.label}</h3>
              <span className="text-sm font-semibold text-muted-foreground">{totals[group.id]} pkt</span>
            </div>
            <div className="space-y-2">
              {SCORE_ITEMS.filter((item) => item.group === group.id).map((item) => (
                <div key={item.code} className="grid grid-cols-[auto_minmax(0,1fr)_5rem] items-center gap-3">
                  <span className="w-12 font-mono text-xs font-bold text-muted-foreground">{item.code}</span>
                  <Label htmlFor={`w-${item.code}`} className="min-w-0 text-sm font-normal">{item.label}</Label>
                  <Input id={`w-${item.code}`} type="number" min={0} max={100} step="1" value={weights[item.code]} disabled={item.points === 0}
                    onChange={(e) => { setWeights((w) => ({ ...w, [item.code]: Math.max(0, Number(e.target.value) || 0) })); setDirty(true); }}
                    className="h-9 text-right" />
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Zapisana waga sekcji: {q.data ? scoreGroupTotals(q.data.weights)[group.id] : 0} pkt. Pola informacyjne pozostają bez punktów.</p>
          </section>
        ))}
      </div>
      <section className="mt-5 rounded-xl border border-border p-4">
        <h3 className="mb-3 text-sm font-bold">Progi przyznawania punktów</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {PARAM_FIELDS.map((field) => (
            <div key={field.key} className="grid grid-cols-[minmax(0,1fr)_5rem] items-center gap-3">
              <Label htmlFor={`p-${field.key}`} className="min-w-0 text-sm font-normal">{field.label}</Label>
              <Input id={`p-${field.key}`} type="number" min={0} step={field.step} value={params[field.key]}
                onChange={(e) => { setParams((p) => ({ ...p, [field.key]: Math.max(0, Number(e.target.value) || 0) })); setDirty(true); }}
                className="h-9 text-right" />
            </div>
          ))}
        </div>
      </section>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={!dirty || !valid || !canEdit || save.isPending} onClick={() => save.mutate()}>
          {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {save.isPending ? "Zapisuję i przeliczam…" : "Zapisz wagi i przelicz paszporty"}
        </Button>
        <Button variant="ghost" onClick={() => { setWeights(DEFAULT_SCORE_WEIGHTS); setParams(DEFAULT_SCORE_PARAMS); setDirty(true); }}>
          Przywróć wartości domyślne
        </Button>
        <Button variant="outline" disabled={!dirty} onClick={() => { if (q.data) { setWeights(q.data.weights); setParams(q.data.params); setDirty(false); } }}>Cofnij niezapisane zmiany</Button>
      </div>
      </fieldset>
      <p className="mt-2 text-xs text-muted-foreground">Po zapisaniu wszystkie wydane paszporty są przeliczane według nowych wag.</p>
    </Card>
  );
}

// ---------------- 2. Social media verification queue ----------------

type Channel = "linkedin" | "instagram" | "facebook";

function SocialQueue() {
  const getConfig = useServerFn(getScoreConfig);
  const config = useQuery({ queryKey: ["passport-score-config"], queryFn: () => getConfig() });
  const list = useServerFn(listSocialQueue);
  const decide = useServerFn(decideSocialProfile);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-social-queue"], queryFn: () => list() });
  const mutation = useMutation({
    mutationFn: (input: { userId: string; channel: Channel; approve: boolean }) => decide({ data: input }),
    onSuccess: (_result, input) => {
      toast.success(input.approve ? "Profil zatwierdzony — punkty doliczone." : "Profil odrzucony.");
      void qc.invalidateQueries({ queryKey: ["admin-social-queue"] });
      void qc.invalidateQueries({ queryKey: ["admin-passport-apps"] });
      void qc.invalidateQueries({ queryKey: ["admin-passport-audit"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const items = (q.data ?? []).flatMap((row) => {
    const name = row.first_name && row.last_name ? `${row.first_name} ${row.last_name}` : (row.display_name ?? "—");
    const channels: { channel: Channel; label: string; points: number; handle: string | null; url: string | null; status: string | null; note?: string }[] = [
      { channel: "linkedin", label: "LinkedIn", points: config.data?.weights["B2-01"] ?? 8, handle: row.linkedin_url, url: row.linkedin_url, status: row.linkedin_review_status },
      {
        channel: "instagram", label: "Instagram", points: config.data?.weights["B2-02"] ?? 4, handle: row.instagram_username ? `@${row.instagram_username}` : null,
        url: row.instagram_username ? `https://instagram.com/${encodeURIComponent(row.instagram_username)}` : null,
        status: row.instagram_review_status,
        ...(row.instagram_account_created_at ? { note: `Konto utworzone (deklaracja): ${new Date(row.instagram_account_created_at).toLocaleDateString("pl-PL")}` } : {}),
      },
      { channel: "facebook", label: "Facebook", points: config.data?.weights["B2-03"] ?? 4, handle: row.social_facebook_url, url: row.social_facebook_url, status: row.facebook_review_status },
    ];
    return channels.filter((c) => c.status === "pending" && c.handle).map((c) => ({ ...c, userId: row.id, name, serial: row.passport_serial }));
  });

  return (
    <Card className="mt-6 rounded-2xl p-5">
      <h2 className="text-xl font-semibold">Kolejka weryfikacji profili społecznościowych ({items.length})</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Porównaj profil z imieniem i nazwiskiem z paszportu. Inna nazwa profilu nie wyklucza zatwierdzenia.
      </p>
      {q.isLoading && <div className="mt-4 text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin" /> Ładuję…</div>}
      {q.data && items.length === 0 && <p className="mt-4 text-sm text-muted-foreground">Brak profili do sprawdzenia.</p>}
      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li key={`${item.userId}-${item.channel}`} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
              <div className="text-sm font-bold">{item.name} <span className="font-mono text-xs font-normal text-muted-foreground">{item.serial}</span></div>
              <div className="mt-1 text-sm">
                <span className="font-semibold">{item.label} (+{item.points} pkt): </span>
                {item.url && /^https:\/\//.test(item.url) ? (
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 break-all text-emerald-hover underline">
                    {item.handle} <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                  </a>
                ) : <span className="break-all">{item.handle}</span>}
              </div>
              {item.note && <div className="mt-0.5 text-xs text-muted-foreground">{item.note}</div>}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate({ userId: item.userId, channel: item.channel, approve: true })}>Zatwierdź</Button>
              <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ userId: item.userId, channel: item.channel, approve: false })}>Odrzuć</Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ---------------- 3. Name change requests ----------------

function NameChangeQueue() {
  const list = useServerFn(listNameChangeRequests);
  const decide = useServerFn(decideNameChange);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-name-changes"], queryFn: () => list() });
  const mutation = useMutation({
    mutationFn: (input: { id: string; approve: boolean }) => decide({ data: input }),
    onSuccess: (_result, input) => {
      toast.success(input.approve ? "Imię i nazwisko zostały zmienione." : "Wniosek odrzucony.");
      void qc.invalidateQueries({ queryKey: ["admin-name-changes"] });
      void qc.invalidateQueries({ queryKey: ["admin-passport-audit"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const rows = q.data ?? [];

  return (
    <Card className="mt-6 rounded-2xl p-5">
      <h2 className="text-xl font-semibold">Wnioski o zmianę imienia i nazwiska ({rows.length})</h2>
      {q.isLoading && <div className="mt-4 text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin" /> Ładuję…</div>}
      {q.data && rows.length === 0 && <p className="mt-4 text-sm text-muted-foreground">Brak wniosków do rozpatrzenia.</p>}
      <ul className="mt-4 space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0 text-sm">
              <div>
                <span className="text-muted-foreground">Obecnie: </span>
                <span className="font-semibold">{row.currentFirstName} {row.currentLastName}</span>
                <span className="mx-2 text-muted-foreground">→</span>
                <span className="font-bold">{row.requestedFirstName} {row.requestedLastName}</span>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {row.serial ?? "bez paszportu"} · złożono {new Date(row.createdAt).toLocaleDateString("pl-PL")}
              </div>
              {row.reason && <p className="mt-1 break-words text-sm text-body">{row.reason}</p>}
              {row.documentUrl ? (
                <a href={row.documentUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-emerald-hover underline">
                  <FileText className="h-4 w-4" aria-hidden /> Otwórz załączony dokument
                </a>
              ) : <p className="mt-2 text-xs text-destructive">Nie udało się wczytać dokumentu.</p>}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: row.id, approve: true })}>Zatwierdź zmianę</Button>
              <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: row.id, approve: false })}>Odrzuć</Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ---------------- 4. Passport audit ----------------

const STATUS_LABEL: Record<string, string> = { approved: "zatwierdzony", pending: "czeka na sprawdzenie", rejected: "odrzucony" };

function AuditView({ userId }: { userId: string }) {
  const get = useServerFn(getPassportAudit);
  const saveNotes = useServerFn(saveAdminNotes);
  const q = useQuery({ queryKey: ["admin-passport-audit", userId], queryFn: () => get({ data: { userId } }) });
  const [notes, setNotes] = useState("");
  useEffect(() => { setNotes(q.data?.profile?.passport_admin_notes ?? ""); }, [q.data?.profile?.passport_admin_notes]);
  const notesMutation = useMutation({
    mutationFn: () => saveNotes({ data: { userId, notes } }),
    onSuccess: () => toast.success("Notatki zapisane."),
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading || !q.data) {
    return <Card className="flex items-center justify-center rounded-2xl p-12">
      {q.error ? <span className="text-sm text-destructive">{(q.error as Error).message}</span> : <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
    </Card>;
  }
  const { profile, view, result, params, history } = q.data;
  const name = profile?.first_name && profile.last_name ? `${profile.first_name} ${profile.last_name}` : (profile?.display_name ?? "—");

  return (
    <Card className="min-w-0 space-y-6 rounded-2xl p-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Najemca</div>
          <h3 className="break-words text-2xl font-semibold">{name}</h3>
          <div className="mt-1 text-xs text-muted-foreground">
            {view["serial"] ?? "bez numeru"} · ważny do {view["expires_at"] ? new Date(view["expires_at"]).toLocaleDateString("pl-PL") : "—"} · {(view["cities"] as string[] | undefined)?.join(", ") || "brak lokalizacji"}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-border bg-emerald-tint px-4 py-2 text-center" data-testid="audit-total">
          <div className="text-2xl font-extrabold text-emerald-hover">{result.total}</div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">/ 100 pkt</div>
        </div>
      </header>

      <section>
        <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Dane do punktacji</h4>
        <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <Fact label="Umowy zawarte w StaySafe" value={String(view["completed_leases"] ?? 0)} />
          <Fact label="Średnia długość umów" value={view["avg_lease_days"] != null ? `${view["avg_lease_days"]} dni (próg ${params.minAvgLeaseDays})` : "brak danych"} />
          <Fact label="Zgłoszenia nieterminowości" value={String(view["delay_reports"] ?? 0)} />
          <Fact label="Średnia ocen" value={view["avg_rating"] != null ? `${view["avg_rating"]} / 10 z ${view["rating_count"]} ocen (próg: powyżej ${params.ratingThreshold})` : "brak ocen"} />
          <Fact label="Najmy poza portalem" value={`${history.length} (1 = ${params.externalSinglePoints} pkt, więcej = pełna waga)`} />
          <Fact label="Student / źródło dochodu" value={`${view["declarations"]?.["student"] ? "tak" : "nie"} / ${view["declarations"]?.["income_source"] ?? "nie podano"}`} />
          <Fact label="LinkedIn" value={profile?.linkedin_url ? `${profile.linkedin_url} — ${STATUS_LABEL[profile.linkedin_review_status ?? "pending"]}` : "nie podano"} />
          <Fact label="Instagram" value={profile?.instagram_username ? `@${profile.instagram_username} — ${STATUS_LABEL[profile.instagram_review_status ?? "pending"]}` : "nie podano"} />
          <Fact label="Facebook" value={profile?.social_facebook_url ? `${profile.social_facebook_url} — ${STATUS_LABEL[profile.facebook_review_status ?? "pending"]}` : "nie podano"} />
        </dl>
      </section>

      {SCORE_GROUPS.map((group) => (
        <section key={group.id}>
          <div className="flex items-center justify-between gap-2 border-b border-border pb-1">
            <h4 className="text-sm font-bold">{group.label}</h4>
            <span className="text-sm font-bold">{result.groups[group.id].earned} / {result.groups[group.id].max} pkt</span>
          </div>
          <ul className="mt-1 divide-y divide-divider">
            {result.lines.filter((line) => line.group === group.id).map((line) => (
              <li key={line.code} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-start gap-3 py-2 text-sm" data-testid={`audit-${line.code}`}>
                <span className="font-mono text-xs font-bold text-muted-foreground">{line.code}</span>
                <div className="min-w-0">
                  <div className="font-medium">{line.label}</div>
                  <div className="break-words text-xs text-muted-foreground">{line.reason}</div>
                </div>
                <span className={cn("inline-flex items-center gap-1 font-mono text-sm font-bold", line.earned > 0 ? "text-emerald-hover" : "text-muted-foreground")}>
                  {line.earned > 0 && line.earned === line.max && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
                  {line.earned} / {line.max}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section>
        <Label htmlFor="audit-notes" className="text-sm font-bold">Notatki administratora</Label>
        <Textarea id="audit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} className="mt-1.5" />
        <Button variant="secondary" size="sm" className="mt-2" disabled={notesMutation.isPending} onClick={() => notesMutation.mutate()}>Zapisz notatki</Button>
      </section>
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="inline text-muted-foreground">{label}: </dt>
      <dd className="inline break-words font-medium">{value}</dd>
    </div>
  );
}
