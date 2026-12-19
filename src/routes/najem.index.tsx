import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ShieldCheck, ArrowRight, Search, Sparkles, CheckCircle2, Magnet, FileSignature, Wrench, Award, Key, Home, Star } from "lucide-react";
import passportLogo from "@/assets/staysafe-passport-logo.png.asset.json";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { formatPLN } from "@/lib/format";
import { ListingReviewedBadge } from "@/components/ReviewBadges";
import { CityConnector } from "@/components/CityConnector";
import { toast } from "@/lib/notify";

export const Route = createFileRoute("/najem/")({
  head: () => ({
    meta: [
      { title: "StaySafe — bezpieczny najem droższy od pieniędzy" },
      { name: "description", content: "Bezpieczny najem mieszkania, profesjonalna weryfikacja najemcy i innowacyjny paszport najemcy. Kompleksowa obsługa i ochrona wynajmu nieruchomości." },
      { property: "og:title", content: "StaySafe — bezpieczny najem droższy od pieniędzy" },
      { property: "og:description", content: "Bezpieczny najem, weryfikacja najemcy i paszport najemcy. Precyzyjne dopasowanie, ochrona i system Smart Match wynajmu mieszkań i pokoi. Sprawdź StaySafe" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NajemHub,
});

type Promo = {
  id: string; title: string; city: string; street: string;
  monthly_price: number; area_m2: number; rooms: number;
  images: string[]; main_image_index: number;
};

function NajemHub() {
  return (
    <div className="relative">
      <Hero />
      <RoleCards />
      <QuickVerify />
      <HowItWorks />
      <PromotedStrip />
      <CityConnector />
      <LatestListings />
      <SeoSection />
    </div>
  );
}

/* ---------- HERO ---------- */
function Hero() {
  const { t } = useTranslation();
  const benefits = [
    t("home.heroBenefit1"),
    t("home.heroBenefit2"),
    t("home.heroBenefit3"),
  ];
  return (
    <section className="border-b border-border bg-surface">
      <div className="container mx-auto grid gap-10 px-4 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:py-20">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-border bg-emerald-tint px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-hover">
            <CheckCircle2 className="h-3.5 w-3.5" /> {t("home.heroTag")}
          </div>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-5xl xl:text-6xl">
            {t("home.heroHeadline")}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-body sm:text-lg">
            {t("home.heroSub")}
          </p>
          <ul className="mt-6 space-y-2.5">
            {benefits.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5 text-sm font-semibold leading-relaxed text-foreground sm:text-base">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link to="/najem/oferty"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover">
              {t("home.heroCta")} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/jak-dzialamy"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald bg-card px-5 py-3 text-sm font-bold text-emerald-hover transition-colors hover:bg-emerald-tint">
              {t("home.heroHow")}
            </Link>
          </div>
        </div>
        <div className="flex min-w-0 items-center justify-center">
          <PassportCard />
        </div>
      </div>
    </section>
  );
}

function PassportCard() {
  const { t } = useTranslation();
  const areas = [
    { title: "Tożsamość", text: "Zweryfikowano dowód / mObywatel" },
    { title: "Dochody", text: "Potwierdzona stabilność finansowa" },
    { title: "Historia najmu", text: "3 udane umowy" },
    { title: "Profil społecznościowy", text: "LinkedIn / Kontakt" },
  ];
  return (
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-lg" role="region" aria-label="Przykładowy Paszport Najemcy">
      <div className="border-b border-border bg-surface px-5 py-2 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Przykładowy paszport · dane demonstracyjne</div>
      <div className="flex items-start justify-between gap-3 bg-linear-to-b from-emerald-tint to-card px-5 pb-3 pt-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-foreground">StaySafe</div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-foreground">Paszport Najemcy</div>
            <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Cyfrowy dokument zaufania</div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-gold-tint px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-gold-text">
            <Star className="h-2.5 w-2.5 fill-current" /> Najemca Premium
          </span>
          <span className="rounded-full bg-emerald-tint px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-hover">Profil zweryfikowany</span>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-mono text-[10px] text-muted-foreground">SS-A1B2C3D4</span>
            <img src={passportLogo.url} alt="Logo StaySafe" width={48} height={48} fetchPriority="high" className="h-12 w-12 shrink-0 rounded-full bg-card p-0.5 object-contain" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-muted text-sm font-bold text-foreground">JK</span>
          <div className="min-w-0">
            <div className="truncate text-lg font-bold text-foreground">Jan Kowalski</div>
            <div className="text-xs text-muted-foreground">Lokalizacja: Warszawa</div>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-tint px-2 py-0.5 text-[10px] font-semibold text-emerald-hover">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald" /> Aktywny i zweryfikowany
            </div>
          </div>
        </div>
        <div className="flex flex-col items-center">
          <ScoreRing score={84} />
          <div className="mt-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Trusted Tenant Score</div>
        </div>
      </div>
      <div className="border-t border-divider px-5 py-4">
        <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Zweryfikowane obszary</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {areas.map((a) => (
            <div key={a.title} className="rounded-xl border border-border bg-surface p-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald" /> <span className="min-w-0 truncate">{a.title}</span>
              </div>
              <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{a.text}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 32; const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  return (
    <div className="relative h-20 w-20 shrink-0">
      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
        <circle cx="40" cy="40" r={r} stroke="var(--muted)" strokeWidth="6" fill="none" />
        <circle cx="40" cy="40" r={r} stroke="var(--emerald)" strokeWidth="6" strokeLinecap="round" fill="none"
          strokeDasharray={c} strokeDashoffset={offset} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div className="text-xl font-extrabold leading-none text-foreground">{score}<span className="text-[10px] font-semibold text-muted-foreground"> / 100</span></div>
      </div>
    </div>
  );
}

/* ---------- Role cards ---------- */
function RoleCards() {
  const { t } = useTranslation();
  return (
    <section className="container mx-auto grid gap-5 px-4 py-10 md:grid-cols-2 md:gap-6">
      <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-tint text-emerald">
          <Key className="h-6 w-6" />
        </div>
        <div className="mt-4 text-xs font-bold uppercase tracking-wider text-emerald-hover">{t("home.tenantEyebrow")}</div>
        <h2 className="mt-1 text-xl font-bold text-foreground">{t("home.tenantTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-body">{t("home.tenantSub")}</p>
        <div className="mt-auto flex flex-col gap-2 pt-5 sm:flex-row sm:flex-wrap">
          <Link to="/najem/paszport"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-primary-foreground transition-colors hover:bg-primary-hover">
            {t("home.tenantCtaPassport")} <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/najem/nowe-zapytanie"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted">
            <Search className="h-4 w-4" /> {t("home.tenantCtaRequest")}
          </Link>
        </div>
      </div>
      <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="grid h-12 w-12 place-items-center rounded-xl bg-gold-tint text-gold-text">
          <Home className="h-6 w-6" />
        </div>
        <div className="mt-4 text-xs font-bold uppercase tracking-wider text-gold-text">{t("home.landlordEyebrow")}</div>
        <h2 className="mt-1 text-xl font-bold text-foreground">{t("home.landlordTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-body">{t("home.landlordSub")}</p>
        <div className="mt-auto pt-5">
          <Link to="/najem/nowa-oferta"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-emerald-foreground transition-colors hover:bg-emerald-hover">
            {t("home.landlordCta")} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ---------- Quick verify widget ---------- */
type PassportLookup = {
  display_name: string;
  trusted_tenant_score: number;
  verified_linkedin: boolean;
  verified_income: boolean;
  verified_past_contract: boolean;
  verified_identity: boolean;
  passport_expires_at: string | null;
  is_expired: boolean;
};

function QuickVerify() {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ serial: string; data: PassportLookup | null } | null>(null);

  async function check() {
    const trimmed = q.trim().toUpperCase();
    if (!trimmed) return toast.error(t("home.quickVerifyEnter"));
    setBusy(true);
    const { data, error } = await supabase.rpc("lookup_passport", { _serial: trimmed });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const row = (data as PassportLookup[] | null)?.[0] ?? null;
    setResult({ serial: trimmed, data: row });
  }

  return (
    <section className="container mx-auto px-4 py-4">
      <div className="glass flex flex-col gap-3 rounded-2xl border border-gold-border p-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex items-center gap-2 px-2 text-sm font-semibold sm:shrink-0">
          <ShieldCheck className="h-5 w-5 text-gold" />
          {t("home.quickVerifyTitle")}
        </div>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && check()}
            placeholder={t("home.quickVerifyPh")}
            className="rounded-xl border-border bg-background pl-9 font-mono uppercase"
          />
        </div>
        <Button
          onClick={check}
          disabled={busy}
          className="sm:shrink-0"
        >
          {busy ? t("home.quickVerifyChecking") : t("home.quickVerifyCheck")}
        </Button>
      </div>
      {result && (
        <div className="mt-3 rounded-2xl border border-gold-border bg-card p-4 text-sm">
          {!result.data ? (
            <div className="text-muted-foreground">
              {t("home.quickVerifyNone")} <span className="font-mono font-semibold text-foreground">{result.serial}</span>.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-foreground">{result.data.display_name}</span>
                  <span className="font-mono text-xs text-muted-foreground">{result.serial}</span>
                  {result.data.is_expired ? (
                    <span className="rounded-full border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-[10px] font-bold uppercase text-destructive">
                      {t("home.badgeExpired")}
                    </span>
                  ) : (
                    <span className="rounded-full border border-gold-border bg-gold-tint px-2 py-0.5 text-[10px] font-bold uppercase text-gold">
                      {t("home.badgeActive")}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  <VBadge ok={result.data.verified_identity} label={t("home.vIdentity")} />
                  <VBadge ok={result.data.verified_linkedin} label={t("home.vLinkedin")} />
                  <VBadge ok={result.data.verified_income} label={t("home.vIncome")} />
                  <VBadge ok={result.data.verified_past_contract} label={t("home.vPast")} />
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("home.score")}</div>
                <div className="text-2xl font-black text-gold">{result.data.trusted_tenant_score}<span className="text-sm text-muted-foreground">/100</span></div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function VBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold uppercase tracking-wide ${ok ? "border-gold-border bg-gold-tint text-gold" : "border-border bg-card text-muted-foreground"}`}>
      {ok ? "✓" : "·"} {label}
    </span>
  );
}

/* ---------- How it works — 5-step timeline (Tura 11) ---------- */
function HowItWorks() {
  const steps = [
    { Icon: ShieldCheck,   title: "Paszport",    desc: "Zweryfikowana tożsamość i dochód najemcy." },
    { Icon: Magnet,        title: "Smart Match", desc: "Algorytm dopasowuje ofertę do zapytania." },
    { Icon: FileSignature, title: "Umowa",       desc: "Podpis obu stron w bezpiecznym generatorze." },
    { Icon: Wrench,        title: "Serwis",      desc: "Zgłoszenia usterek i wsparcie Concierge." },
    { Icon: Award,         title: "Oceny",       desc: "Wzajemne opinie budują reputację obu stron." },
  ];
  return (
    <section className="container mx-auto px-4 py-10">
      <div className="mb-6 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-border bg-emerald-tint px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-hover">
          <Sparkles className="h-3.5 w-3.5" /> Jak działa StaySafe
        </div>
        <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">5 kroków do bezpiecznego najmu</h2>
      </div>
      <div className="relative">
        <ol className="relative grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {steps.map((s, i) => (
            <li key={s.title} className="group flex flex-col items-center text-center">
              <div className="relative grid h-[72px] w-[72px] place-items-center rounded-full border border-emerald-border bg-emerald-tint">
                <s.Icon className="h-8 w-8 text-emerald" strokeWidth={2} />
                <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-emerald text-[11px] font-bold text-emerald-foreground">{i + 1}</span>
              </div>
              <h3 className="mt-3 text-sm font-bold uppercase tracking-wide">{s.title}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{s.desc}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- Promoted listings (kept from previous) ---------- */
function PromotedStrip() {
  const { t } = useTranslation();
  const { data: pool = [] } = useQuery({
    queryKey: ["promoted-rentals"],
    queryFn: async () => {
      const { data, error } = await supabase.from("rental_listings" as never)
        .select("id,title,city,street,monthly_price,area_m2,rooms,images,main_image_index")
        .eq("promoted", true).eq("status", "active").gt("expires_at", new Date().toISOString())
        .or(`promoted_until.is.null,promoted_until.gt.${new Date().toISOString()}`)
        .order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as Promo[];
    },
  });

  // 3 losowe promowane oferty — losowanie stabilne w obrębie sesji widoku
  const promoted = useMemo(() => {
    const arr = [...pool];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0, 3);
  }, [pool]);

  if (promoted.length === 0) {
    return (
      <section className="container mx-auto px-4 py-10 text-center">
        <Link to="/najem/oferty" className="text-sm text-gold underline-offset-4 hover:underline">
          {t("home.browseAll")}
        </Link>
      </section>
    );
  }

  return (
    <section className="container mx-auto px-4 py-12">
      <div className="mb-5 flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-gold" />
        <h2 className="text-xl font-bold tracking-tight">{t("offers.promoted")}</h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">

        {promoted.map((r) => {
          const main = r.images?.[r.main_image_index] ?? r.images?.[0];
          return (
            <Link key={r.id} to="/najem/oferty/$id" params={{ id: r.id }}
              className="group overflow-hidden rounded-2xl border border-gold-border bg-card shadow-card transition hover:-translate-y-0.5 hover:shadow-lg">
              {main ? <img src={main} alt="" className="aspect-[16/10] w-full object-cover transition group-hover:scale-105" /> : <div className="aspect-[16/10] bg-muted" />}
              <div className="space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="rounded-full bg-gold-tint text-gold"><Sparkles className="h-3 w-3" /> {t("offers.promoted")}</Badge>
                  <ListingReviewedBadge listingId={r.id} />
                </div>
                <h3 className="line-clamp-1 font-semibold">{r.title}</h3>
                <div className="text-xs text-muted-foreground">{r.city} · {r.street}</div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{r.rooms} {t("home.rooms")} · {r.area_m2} m²</span>
                  <span className="font-bold text-gold">{formatPLN(r.monthly_price)} {t("home.perMonth")}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Latest listings: promoted on top + 9 newest non-promoted below ---------- */
function LatestListings() {
  const { t } = useTranslation();
  const { data: latest = [] } = useQuery({
    queryKey: ["latest-rentals-non-promoted-9"],
    queryFn: async () => {
      const { data, error } = await supabase.from("rental_listings" as never)
        .select("id,title,city,street,monthly_price,area_m2,rooms,images,main_image_index,promoted")
        .eq("status", "active").eq("promoted", false).gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false }).limit(9);
      if (error) throw error;
      return (data ?? []) as unknown as (Promo & { promoted?: boolean })[];
    },
  });

  const combined = latest;
  if (combined.length === 0) return null;

  return (
    <section className="container mx-auto px-4 py-12">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">{t("home.latestTitle")}</h2>
        <Link to="/najem/oferty" className="text-sm text-gold underline-offset-4 hover:underline">
          {t("home.seeAll")}
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {combined.map((r) => {
          const main = r.images?.[r.main_image_index] ?? r.images?.[0];
          return (
            <Link key={r.id} to="/najem/oferty/$id" params={{ id: r.id }}
              className="group overflow-hidden rounded-2xl border border-border bg-card shadow-card transition hover:-translate-y-0.5 hover:border-gold-border hover:shadow-lg">
              {main ? <img src={main} alt="" className="aspect-[16/10] w-full object-cover transition group-hover:scale-105" /> : <div className="aspect-[16/10] bg-muted" />}
              <div className="space-y-2 p-4">
                {r.promoted ? (
                  <Badge className="rounded-full bg-gold-tint text-gold"><Sparkles className="h-3 w-3" /> {t("offers.promoted")}</Badge>
                ) : (
                  <ListingReviewedBadge
                    listingId={r.id}
                    fallback={<Badge variant="outline" className="rounded-full">{t("home.badgeNew")}</Badge>}
                  />
                )}
                <h3 className="line-clamp-1 font-semibold">{r.title}</h3>
                <div className="text-xs text-muted-foreground">{r.city} · {r.street}</div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{r.rooms} {t("home.rooms")} · {r.area_m2} m²</span>
                  <span className="font-bold text-gold">{formatPLN(r.monthly_price)} {t("home.perMonth")}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- SEO: tekst opisowy pod ofertami ---------- */
function SeoSection() {
  return (
    <section className="border-t border-border/60 bg-muted/20">
      <div className="container mx-auto grid gap-8 px-4 py-14 md:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-xl font-bold tracking-tight">Bezpieczny wynajem mieszkań, domów i pokoi w Polsce</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            StaySafe to zamknięty ekosystem bezpiecznego najmu 360°. Łączymy Najemców i Wynajmujących
            na podstawie realnych parametrów nieruchomości i oczekiwań — inteligentny Smart Match
            analizuje lokalizację, budżet, metraż, liczbę pokoi, wyposażenie oraz warunki umowy,
            aby proponować wyłącznie trafne oferty wynajmu mieszkania, domu lub pokoju.
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Każdy Najemca może wyrobić Paszport Najemcy — dokument z Trust Score potwierdzający
            tożsamość, stabilność finansową i historię najmu. Dzięki temu Wynajmujący wynajmuje
            świadomie, a Najemca szybciej zdobywa zaufanie i wymarzone mieszkanie.
          </p>
        </div>
        <div className="space-y-3">
          <h2 className="text-xl font-bold tracking-tight">Umowy, weryfikacja i obsługa najmu w jednym miejscu</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            W StaySafe wygenerujesz umowę najmu, podpiszesz ją z drugą stroną, zgłosisz usterkę,
            przedłużysz najem oraz ocenisz współpracę po zakończeniu umowy. Usługi concierge —
            sprzątanie, remonty, przeprowadzki, świadectwo charakterystyki energetycznej —
            realizują zweryfikowani Wykonawcy współpracujący z portalem.
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Szukasz mieszkania na wynajem, pokoju dla studenta lub domu dla rodziny? Przeglądaj
            zweryfikowane ogłoszenia najmu i dołącz do społeczności, w której bezpieczeństwo
            transakcji jest ważniejsze niż cena.
          </p>
        </div>
      </div>
    </section>
  );
}
