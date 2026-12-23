import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, CreditCard, Loader2, Lock, Pencil, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { toast } from "@/lib/notify";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { createMolliePayment } from "@/lib/mollie.functions";
import { applyForPassport, requestNameChange, startPassportRenewal } from "@/lib/passport-actions.functions";
import {
  HOUSEHOLD_LABELS, INCOME_SOURCE_LABELS, SMOKING_LABELS, WORK_MODE_LABELS, PASSPORT_NAME,
  passportFromView, passportTrustLabel, type PassportDeclarations, type SocialStatus,
} from "@/lib/passport-presentation";
import { PASSPORT_RENEWAL_PRICE } from "@/lib/pricing";
import { computePassportScore } from "@/lib/trust-score";
import { cn, sanitizeFilename } from "@/lib/utils";

type FormState = {
  firstName: string;
  lastName: string;
  homeCity: string;
  linkedinUrl: string;
  facebookUrl: string;
  instagramUsername: string;
  instagramCreatedAt: string;
  linkedinConfirmed: boolean;
  facebookConfirmed: boolean;
  instagramConfirmed: boolean;
  occasionalLease: boolean;
  deposit: boolean;
  hasInsurance: boolean;
  willingInsurance: boolean;
  guarantor: boolean;
  petsKind: PassportDeclarations["petsKind"];
  petsDetails: string;
  smoking: PassportDeclarations["smoking"];
  household: PassportDeclarations["household"];
  workMode: PassportDeclarations["workMode"];
  student: boolean;
  incomeSource: PassportDeclarations["incomeSource"];
  avatarUrl: string | null;
  bio: string;
};

const EMPTY: FormState = {
  firstName: "", lastName: "", homeCity: "", linkedinUrl: "", facebookUrl: "", instagramUsername: "",
  instagramCreatedAt: "", linkedinConfirmed: false, facebookConfirmed: false, instagramConfirmed: false,
  occasionalLease: false, deposit: false, hasInsurance: false, willingInsurance: false, guarantor: false,
  petsKind: null, petsDetails: "", smoking: null, household: null, workMode: null, student: false,
  incomeSource: null, avatarUrl: null, bio: "",
};

type Saved = {
  nameLocked: boolean;
  status: string | null;
  serial: string | null;
  renewal: boolean;
  passportCount: number;
  lastPaidAt: string | null;
  linkedinUrl: string;
  facebookUrl: string;
  instagramUsername: string;
  social: { linkedin: SocialStatus; facebook: SocialStatus; instagram: SocialStatus };
};

type LeaseEntry = {
  id?: string;
  city: string;
  date_from: string;
  date_to: string | null;
  references_available: boolean;
  editing?: boolean;
};

const PROFILE_COLUMNS = "first_name,last_name,home_city,passport_city,linkedin_url,social_facebook_url,instagram_username,instagram_account_created_at,linkedin_verified_self,facebook_verified_self,instagram_verified_self,linkedin_review_status,facebook_review_status,instagram_review_status,accepts_notarial_lease,accepts_one_month_deposit,has_tenant_insurance,willing_tenant_insurance,has_guarantor,pets_kind,pets_details,smoking,household,work_mode,is_student,income_source,avatar_url,personal_bio_pl,passport_application_status,passport_serial,passport_renewal_requested,passport_count,passport_last_paid_at";

function pick<T extends string>(value: string | null, labels: Record<T, string>): T | null {
  return value !== null && value in labels ? (value as T) : null;
}
function status(value: string | null): SocialStatus {
  return value === "approved" || value === "pending" || value === "rejected" ? value : null;
}

export function PassportApplicationForm({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [view, setView] = useState<unknown>(null);
  const [history, setHistory] = useState<LeaseEntry[]>([]);
  const [pendingNameRequest, setPendingNameRequest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [payRedirecting, setPayRedirecting] = useState(false);
  const [nameDialog, setNameDialog] = useState(false);
  const apply = useServerFn(applyForPassport);
  const renew = useServerFn(startPassportRenewal);
  const pay = useServerFn(createMolliePayment);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setError("");
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function load() {
    setLoading(true);
    const [{ data: p }, { data: h }, { data: v }, { count }] = await Promise.all([
      supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle(),
      supabase.from("lease_history_entries").select("id,city,date_from,date_to,references_available")
        .eq("user_id", userId).order("date_from", { ascending: false }),
      supabase.rpc("get_my_passport_view"),
      supabase.from("name_change_requests").select("id", { count: "exact", head: true })
        .eq("user_id", userId).eq("status", "pending"),
    ]);
    if (p) {
      setForm({
        firstName: p.first_name ?? "",
        lastName: p.last_name ?? "",
        homeCity: p.home_city ?? p.passport_city ?? "",
        linkedinUrl: p.linkedin_url ?? "",
        facebookUrl: p.social_facebook_url ?? "",
        instagramUsername: p.instagram_username ?? "",
        instagramCreatedAt: p.instagram_account_created_at ?? "",
        linkedinConfirmed: !!p.linkedin_verified_self,
        facebookConfirmed: !!p.facebook_verified_self,
        instagramConfirmed: !!p.instagram_verified_self,
        occasionalLease: !!p.accepts_notarial_lease,
        deposit: !!p.accepts_one_month_deposit,
        hasInsurance: !!p.has_tenant_insurance,
        willingInsurance: !!p.willing_tenant_insurance,
        guarantor: !!p.has_guarantor,
        petsKind: p.pets_kind === "none" || p.pets_kind === "has" ? p.pets_kind : null,
        petsDetails: p.pets_details ?? "",
        smoking: pick(p.smoking, SMOKING_LABELS),
        household: pick(p.household, HOUSEHOLD_LABELS),
        workMode: pick(p.work_mode, WORK_MODE_LABELS),
        student: !!p.is_student,
        incomeSource: pick(p.income_source, INCOME_SOURCE_LABELS),
        avatarUrl: p.avatar_url,
        bio: p.personal_bio_pl ?? "",
      });
      setSaved({
        nameLocked: !!p.first_name?.trim() && !!p.last_name?.trim(),
        status: p.passport_application_status,
        serial: p.passport_serial,
        renewal: !!p.passport_renewal_requested,
        passportCount: p.passport_count ?? 0,
        lastPaidAt: p.passport_last_paid_at,
        linkedinUrl: p.linkedin_url ?? "",
        facebookUrl: p.social_facebook_url ?? "",
        instagramUsername: p.instagram_username ?? "",
        social: {
          linkedin: status(p.linkedin_review_status),
          facebook: status(p.facebook_review_status),
          instagram: status(p.instagram_review_status),
        },
      });
    }
    setHistory((h ?? []).map((entry) => ({ ...entry, city: entry.city ?? "" })));
    setView(v);
    setPendingNameRequest((count ?? 0) > 0);
    setLoading(false);
  }
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [userId]);

  // Live estimate: system history from the database, declarations from the form.
  const estimate = useMemo(() => {
    const system = passportFromView(view);
    const unchanged = (now: string, before: string, s: SocialStatus) => now.trim() === before && s === "approved";
    return computePassportScore({
      hasPhoto: !!form.avatarUrl,
      hasBio: !!form.bio.trim(),
      completedLeases: system.completedLeases,
      avgLeaseDays: system.avgLeaseDays,
      delayReports: system.delayReports,
      avgRating: system.avgRating,
      externalLeases: history.filter((entry) => entry.id).length,
      linkedinApproved: !!saved && unchanged(form.linkedinUrl, saved.linkedinUrl, saved.social.linkedin),
      facebookApproved: !!saved && unchanged(form.facebookUrl, saved.facebookUrl, saved.social.facebook),
      instagramApproved: !!saved && unchanged(form.instagramUsername, saved.instagramUsername, saved.social.instagram),
      occasionalLease: form.occasionalLease,
      deposit: form.deposit,
      insurance: form.hasInsurance || form.willingInsurance,
      guarantor: form.guarantor,
      smoking: form.smoking,
      student: form.student,
      incomeSource: form.incomeSource,
    }).total;
  }, [form, history, saved, view]);

  const issued = saved?.status === "approved" && !!saved.serial;
  const locked = issued && !saved?.renewal;
  const paid = (saved?.passportCount ?? 0) >= 1;
  const recentlyPaid = !!saved?.lastPaidAt && Date.now() - new Date(saved.lastPaidAt).getTime() < 7 * 86_400_000;

  async function uploadAvatar(file: File) {
    setUploading(true);
    try {
      const path = `${userId}/avatar-${Date.now()}-${sanitizeFilename(file.name)}`;
      const { error: uploadError } = await supabase.storage.from("passport-docs").upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: signed } = await supabase.storage.from("passport-docs").createSignedUrl(path, 60 * 60 * 24 * 365);
      if (!signed?.signedUrl) throw new Error("Nie udało się wgrać zdjęcia.");
      set("avatarUrl", signed.signedUrl);
      toast.success("Zdjęcie dodane.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    if (!saved?.nameLocked && (!form.firstName.trim() || !form.lastName.trim())) {
      setError("Podaj imię i nazwisko."); return;
    }
    if (form.homeCity.trim().length < 2) { setError("Podaj obecną lokalizację (miasto)."); return; }
    if ((form.linkedinUrl.trim() && !form.linkedinConfirmed) || (form.facebookUrl.trim() && !form.facebookConfirmed) || (form.instagramUsername.trim() && !form.instagramConfirmed)) {
      setError("Potwierdź przy każdym podanym profilu społecznościowym, że należy do Ciebie."); return;
    }
    if (form.petsKind === "has" && !form.petsDetails.trim()) { setError("Podaj gatunek i wielkość zwierzęcia."); return; }
    if (paid && !recentlyPaid) { setPaymentOpen(true); return; }
    setSaving(true);
    try {
      const result = await apply({ data: {
        ...form,
        instagramCreatedAt: form.instagramCreatedAt || null,
      } });
      toast.success(`${PASSPORT_NAME} ${result.serial} jest gotowy.`, {
        description: result.socialsInReview > 0
          ? "Profile społecznościowe trafiły do ręcznej weryfikacji — punkty doliczymy po ich sprawdzeniu."
          : "Znajdziesz go w zakładce „Mój Paszport”.",
      });
      await navigate({ to: "/najem/moj-paszport" });
    } catch (e) {
      setError((e as Error).message || "Nie udało się zapisać wniosku. Spróbuj ponownie.");
    } finally {
      setSaving(false);
    }
  }

  async function goToPayment() {
    try {
      setPayRedirecting(true);
      const { checkoutUrl } = await pay({ data: { kind: "passport_renewal" } });
      window.location.href = checkoutUrl;
    } catch (e) {
      setPayRedirecting(false);
      toast.error((e as Error).message ?? "Nie udało się rozpocząć płatności.");
    }
  }

  async function startRenewal() {
    try {
      await renew();
      toast.success("Formularz odblokowany. Zaktualizuj dane i wyślij wniosek ponownie.");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  // After issue, external leases change only within a paid renewal (enforced in the database too).
  const historyLocked = issued && !(saved?.renewal && recentlyPaid);

  // ---------- external lease history ----------
  function updateEntry(index: number, patch: Partial<LeaseEntry>) {
    setHistory((list) => list.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
  }
  async function saveEntry(index: number) {
    const entry = history[index];
    if (!entry) return;
    if (!entry.city.trim() || !entry.date_from) { toast.warning("Podaj miasto i datę rozpoczęcia najmu."); return; }
    const payload = {
      city: entry.city.trim(), date_from: entry.date_from, date_to: entry.date_to || null,
      references_available: entry.references_available,
    };
    if (entry.id) {
      const { error: saveError } = await supabase.from("lease_history_entries").update(payload).eq("id", entry.id);
      if (saveError) { toast.error(saveError.message); return; }
      updateEntry(index, { editing: false });
    } else {
      const { data, error: saveError } = await supabase.from("lease_history_entries")
        .insert({ ...payload, user_id: userId, property_kind: "mieszkanie" }).select("id").single();
      if (saveError) { toast.error(saveError.message); return; }
      updateEntry(index, { id: data.id, editing: false });
    }
    toast.success("Zapisano wpis historii najmu.");
  }
  async function deleteEntry(index: number) {
    const entry = history[index];
    if (entry?.id) {
      const { error: deleteError } = await supabase.from("lease_history_entries").delete().eq("id", entry.id);
      if (deleteError) { toast.error(deleteError.message); return; }
    }
    setHistory((list) => list.filter((_, i) => i !== index));
  }

  if (loading) {
    return (
      <div className="mt-6 flex items-center gap-2 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Ładuję formularz…
      </div>
    );
  }

  return (
    <section className="mt-6 space-y-6">
      {locked && (
        <div className="rounded-2xl border border-gold-border bg-gold-tint p-4 text-sm">
          <div className="font-semibold text-gold-text">Paszport wydany · {saved?.serial}</div>
          <p className="mt-1 text-xs text-muted-foreground">
            Dane wydanego paszportu są zablokowane. Aby je zaktualizować, złóż wniosek o nowy paszport — kolejny paszport jest płatny ({PASSPORT_RENEWAL_PRICE} zł).
          </p>
          <Button onClick={startRenewal} className="mt-3 font-bold">
            <RefreshCw className="mr-2 h-4 w-4" /> Złóż wniosek o nowy paszport
          </Button>
        </div>
      )}
      {issued && saved?.renewal && (
        <div className="rounded-2xl border border-gold-border bg-gold-tint p-4 text-sm">
          <div className="font-semibold text-gold-text">Tryb edycji nowego wniosku</div>
          <p className="mt-1 text-xs text-muted-foreground">
            Zaktualizuj dane i kliknij przycisk na dole strony. Kolejny paszport jest płatny — przed wysłaniem przekierujemy Cię do płatności.
          </p>
        </div>
      )}

      {/* Live credibility bar */}
      <div className="rounded-2xl border border-emerald-border bg-card p-5 shadow-card" aria-live="polite">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold">Szacowana wiarygodność: <span className="text-emerald-hover">{passportTrustLabel(estimate)}</span></span>
          <span className="font-mono text-xs font-bold text-foreground">{estimate} / 100</span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={estimate} aria-label="Szacowana wiarygodność">
          <div className="h-full rounded-full bg-emerald transition-all duration-500" style={{ width: `${estimate}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Punkty za historię w StaySafe naliczają się automatycznie, a za profile społecznościowe — po ich ręcznym sprawdzeniu przez zespół.
        </p>
      </div>

      {/* 1. Basic data — outside the lock so a name change can always be requested */}
      <Card title="1. Dane podstawowe i lokalizacja">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="pp-first">Imię</Label>
            <Input id="pp-first" value={form.firstName} readOnly={saved?.nameLocked} disabled={locked && !saved?.nameLocked}
              onChange={(e) => set("firstName", e.target.value)} maxLength={100} className={cn("mt-1.5", saved?.nameLocked && "bg-muted")} />
          </div>
          <div>
            <Label htmlFor="pp-last">Nazwisko</Label>
            <Input id="pp-last" value={form.lastName} readOnly={saved?.nameLocked} disabled={locked && !saved?.nameLocked}
              onChange={(e) => set("lastName", e.target.value)} maxLength={100} className={cn("mt-1.5", saved?.nameLocked && "bg-muted")} />
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Nie są weryfikowane urzędowo — zostaną zweryfikowane przez wynajmującego przy umowie. Po zapisie dane zostaną zablokowane.
        </p>
        {saved?.nameLocked && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Lock className="h-3.5 w-3.5" aria-hidden /> Dane zablokowane
            </span>
            {pendingNameRequest ? (
              <span className="rounded-full border border-gold-border bg-gold-tint px-3 py-1 text-xs font-semibold text-gold-text">Wniosek o zmianę czeka na rozpatrzenie</span>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={() => setNameDialog(true)}>Wyślij wniosek do admina</Button>
            )}
          </div>
        )}
        <div className="mt-4 sm:max-w-sm">
          <Label htmlFor="pp-city">Obecna lokalizacja</Label>
          <Input id="pp-city" value={form.homeCity} disabled={locked} onChange={(e) => set("homeCity", e.target.value)}
            placeholder="np. Warszawa" maxLength={80} className="mt-1.5" />
          <p className="mt-1 text-xs text-muted-foreground">Podaj tylko miasto — bez ulicy i numeru.</p>
        </div>
      </Card>

      <fieldset disabled={locked} className={cn("space-y-6", locked && "opacity-70")}>
        {/* 2. External lease history */}
        <Card title="2. Historia lokatorska (poza portalem)" action={
          <Button type="button" size="sm" variant="outline" disabled={historyLocked} onClick={() => setHistory((list) => [{ city: "", date_from: "", date_to: null, references_available: false, editing: true }, ...list])}>
            <Plus className="mr-1 h-4 w-4" /> Dodaj wpis
          </Button>
        }>
          <p className="text-sm text-muted-foreground">
            Najmy zawarte w StaySafe pobieramy automatycznie. Tutaj dodaj najmy spoza portalu.
          </p>
          {historyLocked && !locked && (
            <p className="mt-2 text-xs font-semibold text-gold-text">Wpisy zmienisz po opłaceniu wniosku o nowy paszport.</p>
          )}
          <div className="mt-4 space-y-3">
            {history.length === 0 && <p className="text-sm text-muted-foreground">Brak wpisów.</p>}
            {history.map((entry, index) => entry.editing || !entry.id ? (
              <div key={entry.id ?? `new-${index}`} className="rounded-xl border border-border bg-surface p-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <Label htmlFor={`he-city-${index}`}>Miasto</Label>
                    <Input id={`he-city-${index}`} value={entry.city} onChange={(e) => updateEntry(index, { city: e.target.value })} maxLength={80} className="mt-1.5" />
                  </div>
                  <div>
                    <Label htmlFor={`he-from-${index}`}>Od</Label>
                    <Input id={`he-from-${index}`} type="date" value={entry.date_from} onChange={(e) => updateEntry(index, { date_from: e.target.value })} className="mt-1.5" />
                  </div>
                  <div>
                    <Label htmlFor={`he-to-${index}`}>Do (opcjonalnie)</Label>
                    <Input id={`he-to-${index}`} type="date" value={entry.date_to ?? ""} onChange={(e) => updateEntry(index, { date_to: e.target.value || null })} className="mt-1.5" />
                  </div>
                </div>
                <label className="mt-3 flex items-start gap-2 text-sm">
                  <Checkbox checked={entry.references_available} onCheckedChange={(v) => updateEntry(index, { references_available: !!v })} className="mt-0.5" />
                  <span>Deklaruję gotowość udostępnienia kontaktu do byłego wynajmującego w celu uzyskania referencji.</span>
                </label>
                <div className="mt-3 flex justify-end gap-2">
                  <Button type="button" size="sm" variant="ghost" onClick={() => deleteEntry(index)} aria-label="Usuń wpis"><Trash2 className="h-4 w-4" /></Button>
                  <Button type="button" size="sm" onClick={() => saveEntry(index)}>Zapisz wpis</Button>
                </div>
              </div>
            ) : (
              <div key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{entry.city || "Miasto nie podane"}</div>
                  <div className="text-xs text-muted-foreground">
                    {entry.date_from} → {entry.date_to ?? "obecnie"}{entry.references_available ? " · kontakt do referencji" : ""}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button type="button" size="sm" variant="ghost" disabled={historyLocked} onClick={() => updateEntry(index, { editing: true })} aria-label="Edytuj wpis"><Pencil className="h-4 w-4" /></Button>
                  <Button type="button" size="sm" variant="ghost" disabled={historyLocked} onClick={() => deleteEntry(index)} aria-label="Usuń wpis"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* 3. Social profiles */}
        <Card title="3. Profile społecznościowe (do ręcznej weryfikacji)">
          <p className="text-sm text-muted-foreground">
            Linki widzi wyłącznie zespół StaySafe. Na paszporcie pojawia się tylko informacja „sprawdzony”.
          </p>
          <div className="mt-4 space-y-4">
            <SocialField id="pp-li" label="LinkedIn URL" placeholder="https://linkedin.com/in/…" value={form.linkedinUrl}
              onChange={(v) => set("linkedinUrl", v)} confirmed={form.linkedinConfirmed} onConfirm={(v) => set("linkedinConfirmed", v)}
              confirmLabel="Potwierdzam, że to mój profil LinkedIn."
              status={saved && form.linkedinUrl.trim() === saved.linkedinUrl ? saved.social.linkedin : null} />
            <SocialField id="pp-fb" label="Facebook URL" placeholder="https://facebook.com/…" value={form.facebookUrl}
              onChange={(v) => set("facebookUrl", v)} confirmed={form.facebookConfirmed} onConfirm={(v) => set("facebookConfirmed", v)}
              confirmLabel="Potwierdzam, że to mój profil Facebook."
              status={saved && form.facebookUrl.trim() === saved.facebookUrl ? saved.social.facebook : null} />
            <SocialField id="pp-ig" label="Instagram — nazwa użytkownika" placeholder="np. jan.kowalski" value={form.instagramUsername}
              onChange={(v) => set("instagramUsername", v)} confirmed={form.instagramConfirmed} onConfirm={(v) => set("instagramConfirmed", v)}
              confirmLabel="Oświadczam, że to mój profil Instagram i może zostać sprawdzony."
              status={saved && form.instagramUsername.trim() === saved.instagramUsername ? saved.social.instagram : null}>
              <div className="mt-3 sm:max-w-xs">
                <Label htmlFor="pp-ig-date">Data utworzenia konta IG (deklaracja)</Label>
                <Input id="pp-ig-date" type="date" value={form.instagramCreatedAt} onChange={(e) => set("instagramCreatedAt", e.target.value)} className="mt-1.5" />
              </div>
            </SocialField>
          </div>
        </Card>

        {/* 4. Declarations */}
        <Card title="4. Deklaracje najmu i warunki (Smart Match)">
          <div className="space-y-2.5 text-sm">
            <Check checked={form.occasionalLease} onChange={(v) => set("occasionalLease", v)}>Zgoda na najem okazjonalny (notarialne poddanie się egzekucji)</Check>
            <Check checked={form.deposit} onChange={(v) => set("deposit", v)}>Akceptacja wpłaty kaucji (co najmniej 1-miesięcznej)</Check>
            <Check checked={form.hasInsurance} onChange={(v) => set("hasInsurance", v)}>Posiadam OC najemcy</Check>
            <Check checked={form.willingInsurance} onChange={(v) => set("willingInsurance", v)}>Gotowość do wykupienia OC najemcy</Check>
            <Check checked={form.guarantor} onChange={(v) => set("guarantor", v)}>Deklaracja poręczyciela (mogę wskazać osobę trzecią)</Check>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Choice label="Zwierzęta" value={form.petsKind} onChange={(v) => set("petsKind", v)} options={{ none: "Brak", has: "Mam zwierzę" }} />
            {form.petsKind === "has" && (
              <div>
                <Label htmlFor="pp-pets">Gatunek i wielkość</Label>
                <Input id="pp-pets" value={form.petsDetails} onChange={(e) => set("petsDetails", e.target.value)} placeholder="np. kot, mały pies do 10 kg" maxLength={120} className="mt-1.5" />
              </div>
            )}
            <Choice label="Palenie" value={form.smoking} onChange={(v) => set("smoking", v)} options={{ non_smoker: "Niepalący", outside_only: "Na zewnątrz" }} />
            <Choice label="Skład gospodarstwa" value={form.household} onChange={(v) => set("household", v)} options={HOUSEHOLD_LABELS} />
            <Choice label="Tryb pracy" value={form.workMode} onChange={(v) => set("workMode", v)} options={WORK_MODE_LABELS} />
          </div>
          <div className="mt-5 text-sm">
            <Check checked={form.student} onChange={(v) => set("student", v)}>Posiadam status studenta</Check>
          </div>
          <div className="mt-5">
            <Choice label="Posiadam dochód z tytułu" value={form.incomeSource} onChange={(v) => set("incomeSource", v)} options={INCOME_SOURCE_LABELS} />
            {form.student && form.incomeSource === "rodzina" && (
              <p className="mt-2 text-xs text-muted-foreground">Student ze wsparciem rodziny nie traci punktów za brak dochodu z pracy.</p>
            )}
          </div>
        </Card>

        {/* 5. Photo and bio */}
        <Card title="5. Zdjęcie profilowe i kilka słów o mnie">
          <div className="grid gap-5 sm:grid-cols-[120px_minmax(0,1fr)]">
            <div>
              <Label className="text-xs">Zdjęcie profilowe (opcjonalnie)</Label>
              <div className="mt-1.5">
                {form.avatarUrl ? (
                  <div className="space-y-2">
                    <img src={form.avatarUrl} alt="Twoje zdjęcie profilowe" className="h-28 w-28 rounded-full border border-border object-cover" />
                    <Button type="button" size="sm" variant="ghost" className="w-28 text-xs" onClick={() => set("avatarUrl", null)}>
                      <Trash2 className="mr-1 h-3 w-3" /> Usuń
                    </Button>
                  </div>
                ) : (
                  <label className="flex h-28 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-full border border-dashed border-border text-[11px] text-muted-foreground hover:bg-accent">
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    Wgraj zdjęcie
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadAvatar(f); }} />
                  </label>
                )}
              </div>
            </div>
            <div className="min-w-0">
              <Label htmlFor="pp-bio">Kilka słów o mnie (po polsku)</Label>
              <Textarea id="pp-bio" rows={6} maxLength={1500} value={form.bio} onChange={(e) => set("bio", e.target.value)}
                placeholder="Np. czym się zajmujesz, co lubisz robić w wolnym czasie…" className="mt-1.5" />
              <p className="mt-1 text-xs text-muted-foreground">{form.bio.length}/1500 znaków</p>
            </div>
          </div>
        </Card>

        {/* 6. CTA */}
        <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-card">
          <FormError className="mb-4 text-left">{error}</FormError>
          <Button onClick={submit} disabled={saving} size="lg" className="h-auto min-h-12 whitespace-normal px-6 py-3 font-bold uppercase tracking-wide">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Aplikuj o Paszport najemcy StaySafe
          </Button>
          <p className="mt-3 text-xs text-muted-foreground">
            Paszport z numerem i kodem QR pojawi się od razu w zakładce „Mój Paszport”. Profile społecznościowe trafią do ręcznej weryfikacji.
            {paid && <span className="mt-1 block font-semibold text-gold-text">Kolejny paszport jest płatny — {PASSPORT_RENEWAL_PRICE} zł.</span>}
          </p>
        </div>
      </fieldset>

      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Opłata za kolejny paszport</DialogTitle>
            <DialogDescription>
              Pierwszy {PASSPORT_NAME} jest darmowy. Każdy kolejny wniosek wymaga opłaty serwisowej w wysokości <strong>{PASSPORT_RENEWAL_PRICE} zł</strong>.
              Po opłaceniu wrócisz tutaj i wyślesz wniosek.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPaymentOpen(false)}>Anuluj</Button>
            <Button onClick={goToPayment} disabled={payRedirecting}>
              {payRedirecting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}
              Zapłać {PASSPORT_RENEWAL_PRICE} zł
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <NameChangeDialog userId={userId} open={nameDialog} onOpenChange={setNameDialog} onSent={() => setPendingNameRequest(true)} />
    </section>
  );
}

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (value: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-3">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(!!v)} className="mt-0.5" />
      <span>{children}</span>
    </label>
  );
}

function Choice<T extends string>({ label, value, onChange, options }: {
  label: string;
  value: T | null;
  onChange: (value: T | null) => void;
  options: Record<T, string>;
}) {
  return (
    <div role="radiogroup" aria-label={label}>
      <div className="text-sm font-medium">{label}</div>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {(Object.entries(options) as [T, string][]).map(([key, text]) => (
          <button key={key} type="button" role="radio" aria-checked={value === key}
            // A second click clears the answer: every declaration is optional.
            onClick={() => onChange(value === key ? null : key)}
            className={cn(
              "min-h-10 rounded-xl border px-3 py-2 text-sm transition-colors disabled:cursor-not-allowed",
              value === key ? "border-emerald bg-emerald-tint font-semibold text-emerald-hover" : "border-border bg-card text-foreground hover:bg-accent",
            )}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const STATUS_TEXT: Record<Exclude<SocialStatus, null>, { text: string; className: string }> = {
  approved: { text: "Sprawdzony", className: "border-emerald-border bg-emerald-tint text-emerald-hover" },
  pending: { text: "Czeka na sprawdzenie", className: "border-gold-border bg-gold-tint text-gold-text" },
  rejected: { text: "Odrzucony", className: "border-destructive-border bg-destructive-soft text-destructive" },
};

function SocialField({ id, label, placeholder, value, onChange, confirmed, onConfirm, confirmLabel, status: reviewStatus, children }: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  confirmed: boolean;
  onConfirm: (value: boolean) => void;
  confirmLabel: string;
  status: SocialStatus;
  children?: React.ReactNode;
}) {
  const badge = reviewStatus && value.trim() ? STATUS_TEXT[reviewStatus] : null;
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {badge && (
          <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold", badge.className)}>
            {reviewStatus === "approved" && <CheckCircle2 className="h-3 w-3" aria-hidden />} {badge.text}
          </span>
        )}
      </div>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={300} className="mt-1.5" />
      {children}
      <label className="mt-3 flex items-start gap-2 text-sm">
        <Checkbox checked={confirmed} disabled={!value.trim()} onCheckedChange={(v) => onConfirm(!!v)} className="mt-0.5" />
        <span>{confirmLabel}</span>
      </label>
    </div>
  );
}

function NameChangeDialog({ userId, open, onOpenChange, onSent }: {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSent: () => void;
}) {
  const send = useServerFn(requestNameChange);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!firstName.trim() || !lastName.trim()) { setError("Podaj nowe imię i nazwisko."); return; }
    if (!file) { setError("Załącz dokument potwierdzający zmianę."); return; }
    setBusy(true);
    setError("");
    try {
      const documentPath = `${userId}/name-change-${Date.now()}-${sanitizeFilename(file.name)}`;
      const { error: uploadError } = await supabase.storage.from("passport-docs").upload(documentPath, file);
      if (uploadError) throw new Error("Nie udało się wgrać dokumentu. Spróbuj ponownie.");
      await send({ data: { firstName, lastName, reason, documentPath } });
      toast.success("Wniosek został wysłany do administratora.");
      onSent();
      onOpenChange(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Wniosek o zmianę imienia i nazwiska</DialogTitle>
          <DialogDescription>
            Podaj nowe dane i załącz dokument, który potwierdza zmianę (np. odpis aktu małżeństwa). Dokument zobaczy wyłącznie administrator.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="nc-first">Nowe imię</Label>
            <Input id="nc-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={100} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="nc-last">Nowe nazwisko</Label>
            <Input id="nc-last" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={100} className="mt-1.5" />
          </div>
        </div>
        <div>
          <Label htmlFor="nc-reason">Powód zmiany (opcjonalnie)</Label>
          <Textarea id="nc-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="nc-file">Dokument (PDF lub zdjęcie)</Label>
          <Input id="nc-file" type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="mt-1.5" />
        </div>
        <FormError>{error}</FormError>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Anuluj</Button>
          <Button onClick={submit} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Wyślij wniosek
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
