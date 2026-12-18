import { useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ShieldCheck, BadgeCheck,
  IdCard, Linkedin, Facebook, Instagram, Wallet, Mail, Gem, ClipboardList, CheckCircle2,
} from "lucide-react";

import logo from "@/assets/logo.jpg";
import { PassportDownloadButton } from "@/components/PassportDownloadButton";
import { passportName, passportTier, passportTrustLabel, MISSING_PASSPORT_NAME, type PassportData } from "@/lib/passport-presentation";
export type { PassportData } from "@/lib/passport-presentation";

const INK = "#1E293B";

function RainbowGauge({ score }: { score: number }) {
  // Half-circle meter: the emerald arc covers the score share of the track.
  const clamped = Math.max(0, Math.min(100, score));
  const angle = (180 - (clamped / 100) * 180) * (Math.PI / 180);
  const cx = 120, cy = 120, r = 92;
  const nx = cx + r * Math.cos(angle);
  const ny = cy - r * Math.sin(angle);
  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  return (
    <svg viewBox="0 0 240 205" className="w-full max-w-[240px]" role="img" aria-label={`Trusted Tenant Score ${clamped} / 100`}>
      <path d={arc} stroke="var(--divider)" strokeWidth="18" fill="none" strokeLinecap="round" />
      <path d={arc} stroke="var(--emerald)" strokeWidth="18" fill="none" strokeLinecap="round"
        pathLength={100} strokeDasharray={`${clamped} 100`} />
      <circle cx={nx} cy={ny} r="7" fill="var(--card)" stroke="var(--emerald-hover)" strokeWidth="3" />
      <text x={cx} y={cy + 40} textAnchor="middle"
        fontSize="44" fontWeight="800" fill="var(--foreground)" fontFamily="ui-sans-serif, system-ui">
        {clamped}
      </text>
      <text x={cx} y={cy + 64} textAnchor="middle"
        fontSize="14" fontWeight="700" fill="var(--muted-foreground)">
        / 100
      </text>
    </svg>
  );
}

type Aspect = {
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
};

export function TenantPassportCard({ data }: { data: PassportData }) {
  const name = passportName(data);
  useEffect(() => {
    if (data.showIdentityName && name === MISSING_PASSPORT_NAME) {
      console.warn("[passport] Imię i nazwisko nie zostały uzupełnione.");
    }
  }, [data.showIdentityName, name]);
  const qrUrl = `https://staysafe.pl/p/${data.serial}`;
  const completion = data.profileCompletionPct ?? Math.round((data.score / 100) * 100);
  const tier = passportTier(data.score);

  const externalCount = data.leaseCount ?? 0;
  const internalCount = data.internalLeaseCount ?? 0;

  // Since the passport is only generated after positive admin verification,
  // every core aspect is rendered as "Zweryfikowano" — no pending states.
  const aspects: Aspect[] = [
    { label: "Tożsamość (Anty-fraud)", sub: "Skan dokumentu tożsamości został pomyślnie zweryfikowany", icon: IdCard },
    { label: "Stabilność finansowa", sub: "Miesięczny dochód i zatrudnienie zostały pomyślnie zweryfikowane", icon: Wallet },
  ];
  if (data.socials.facebook) aspects.push({ label: "Konto Facebook", sub: "Profil społecznościowy został pomyślnie zweryfikowany", icon: Facebook });
  if (data.socials.linkedin) aspects.push({ label: "Konto LinkedIn", sub: "Profil zawodowy został pomyślnie zweryfikowany", icon: Linkedin });
  if (data.socials.instagram) aspects.push({ label: "Konto Instagram", sub: "Profil społecznościowy został pomyślnie zweryfikowany", icon: Instagram });
  aspects.push({ label: "Dane kontaktowe", sub: "Adres e-mail został pomyślnie zweryfikowany", icon: Mail });

  return (
    <div className="space-y-3">
      {/* Page-level header strip with completion + share */}
      <div
        className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-emerald-hover">Paszport Najemcy</div>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">MÓJ PASZPORT NAJEMCY</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Przeglądaj swój profil zaufania i zweryfikowane aspekty</p>
        </div>
        <div className="min-w-[220px] rounded-2xl border border-border bg-surface p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-body">Profil ukończony</span>
            <span className="font-bold text-emerald-hover">{completion}%</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald" style={{ width: `${completion}%` }} />
          </div>
          <p className="mt-2.5 text-xs text-muted-foreground">Paszport jest prywatny. Możesz wysłać pobrany PDF lub udostępnić go w rozmowie po dopasowaniu.</p>
        </div>
      </div>

      {/* Main passport card */}
      <div
        className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
      >
        {/* Top row: serial + expiry */}
        <div className="-mx-6 -mt-6 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-divider bg-linear-to-b from-emerald-tint to-card px-6 pb-4 pt-6 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pt-8">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logo} alt="" className="h-14 w-14 shrink-0 rounded-full bg-white object-contain" />
            <div className="min-w-0">
              <div className="text-base font-bold text-foreground">StaySafe</div>
              <div className="text-xs font-bold uppercase tracking-[0.18em] text-foreground">Paszport Najemcy</div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Cyfrowy dokument zaufania</div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="font-mono text-base font-bold tracking-[0.12em] text-foreground">{data.serial}</div>
            <div className="mt-0.5 text-muted-foreground">
              Ważny do: <span className="font-semibold text-foreground">{data.expiresAt ? new Date(data.expiresAt).toLocaleDateString("pl-PL") : "—"}</span>
            </div>
          </div>
        </div>

        {/* Identity header row */}
        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_260px] lg:items-center">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-border bg-muted">
              {data.avatarUrl ? (
                <img src={data.avatarUrl} alt="" data-avatar crossOrigin="anonymous"
                  className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                  <ShieldCheck className="h-10 w-10 text-emerald" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className={`break-words text-2xl font-extrabold leading-snug tracking-wide sm:text-3xl ${name === MISSING_PASSPORT_NAME ? "text-muted-foreground" : "text-foreground"}`}>
                {name}
              </div>
              <div className="mt-1.5 inline-block rounded-full border border-gold-border bg-gold-tint px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-text">
                {tier}
              </div>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-border bg-emerald-tint px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-hover">
                <CheckCircle2 className="h-3 w-3" /> Profil zweryfikowany
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center rounded-2xl border border-border bg-surface p-3">
            <RainbowGauge score={data.score} />
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Trusted Tenant Score</div>
            <div className="text-xs text-muted-foreground">{passportTrustLabel(data.score)}</div>
          </div>
        </div>

        {/* Quick-facts grid */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Lokalizacja domyślna" value={data.city ?? "—"} />
          <StatCard title="Status paszportu" value="Aktywny i zweryfikowany" valueClass="text-emerald-hover" />
          <StatCard title="Najmy StaySafe" value={`${internalCount} ${internalCount === 1 ? "udany najem" : "udane najmy"}`} />
          <StatCard title="Najmy zewnętrzne" value={`${externalCount} zadeklarowane`} />
        </div>

        {/* StaySafe internal leases — diamond highlight */}
        <SectionCard title="Zawarte najmy przez StaySafe" tone="gold">
          <div className="flex items-start gap-3">
            <Gem className="mt-0.5 h-6 w-6 shrink-0 text-emerald" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-foreground">
                Historia bezpiecznych umów: {internalCount} {internalCount === 1 ? "udany najem" : "udane najmy"}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Najem w pełni procesowany, opłacany terminowo i zamknięty bezkonfliktowo bezpośrednio w systemie StaySafe.pl.
              </p>
            </div>
            <VerifiedPill />
          </div>
        </SectionCard>

        {/* External anonymized rental history */}
        <SectionCard title="Zewnętrzna historia lokatorska (Cyfrowe CV najmu)">
          <div className="flex items-start gap-3">
            <ClipboardList className="mt-0.5 h-6 w-6 shrink-0 text-emerald" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-foreground">
                Zadeklarowano {externalCount} {externalCount === 1 ? "historię" : externalCount >= 2 && externalCount <= 4 ? "historie" : "historii"} poprzednich najmów poza portalem
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Wpisy dodane przez najemcę na własną odpowiedzialność. Najemca zobowiązuje się do udostępnienia referencji od właścicieli oraz skanów umów na żądanie Wynajmującego. Portal StaySafe nie weryfikuje tych wpisów.
              </p>
            </div>
            <DeclaredPill />
          </div>
        </SectionCard>

        {/* Bio */}
        {data.bio?.trim() && (
          <div className="mt-5 rounded-2xl border border-border bg-surface p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">O mnie</div>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-body">{data.bio}</p>
          </div>
        )}

        {/* Verified aspects */}
        <SectionCard title="Zweryfikowane aspekty i odznaki">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {aspects.map((a) => (<AspectRow key={a.label} aspect={a} />))}
          </div>
        </SectionCard>

        {/* Declarations */}
        <SectionCard title="Zgody, ubezpieczenia i warunki najmu">
          <ul className="space-y-1.5 text-xs text-body">
            {data.acceptsOccasionalLease && (
              <DeclLi>Wyraża pełną zgodę na zawarcie umowy najmu okazjonalnego (notarialne poddanie się egzekucji).</DeclLi>
            )}
            {data.isStudent && (
              <DeclLi>Zadeklarowano status aktywnego studenta (próg dochodowy uznaniowy 3001–5000 zł netto).</DeclLi>
            )}
            {data.acceptsOneMonthDeposit && (
              <DeclLi>Akceptuje w pełni wpłatę standardowej kaucji jednomiesięcznej.</DeclLi>
            )}
            {data.hasTenantInsurance && (
              <DeclLi>Deklaruje posiadanie lub pełną gotowość do wykupienia Ubezpieczenia OC najemcy na własny koszt.</DeclLi>
            )}
            {data.hasGuarantor && (
              <DeclLi>Posiada dodatkową możliwość pełnego poręczenia umowy najmu przez osobę trzecią z udokumentowanymi dochodami.</DeclLi>
            )}
          </ul>
        </SectionCard>

        {/* Footer */}
        <div className="mt-5 flex items-end justify-between gap-3 border-t border-border pt-4">
          <div className="text-xs italic text-muted-foreground">„Bezpieczeństwo droższe od pieniędzy"</div>
          <div className="text-right">
            <div className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              Zweryfikuj autentyczność
            </div>
            <div className="inline-block rounded-lg border border-border bg-white p-2">
              <QRCodeSVG value={qrUrl} size={72} bgColor="#FFFFFF" fgColor={INK} />
            </div>
          </div>
        </div>
      </div>


      {/* Action buttons */}
      <div className="flex flex-wrap justify-end gap-2">
        <PassportDownloadButton data={data} className="font-bold" />
      </div>
    </div>
  );
}

function StatCard({ title, value, valueClass }: { title: string; value: string; valueClass?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-3">
      <div className="text-[10px] font-bold uppercase leading-snug tracking-[0.2em] text-muted-foreground">{title}</div>
      <div className={`mt-1 text-sm font-semibold text-foreground ${valueClass ?? ""}`}>{value}</div>
    </div>
  );
}

function SectionCard({ title, tone, children }: { title: string; tone?: "gold"; children: React.ReactNode }) {
  const border = tone === "gold" ? "border-emerald-border" : "border-border";
  const bg = tone === "gold" ? "bg-emerald-tint" : "bg-card";
  return (
    <div className={`mt-4 rounded-2xl border ${border} ${bg} p-4`}>
      <div className="mb-3 text-[11px] font-bold uppercase leading-snug tracking-[0.2em] text-muted-foreground">{title}</div>
      {children}
    </div>
  );
}

function VerifiedPill() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-border bg-emerald-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-hover">
      <CheckCircle2 className="h-3 w-3" /> Zweryfikowano
    </span>
  );
}

function DeclaredPill() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gold-border bg-gold-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-text">
      Zadeklarowano
    </span>
  );
}

function DeclLi({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
      <span>{children}</span>
    </li>
  );
}

function AspectRow({ aspect }: { aspect: Aspect }) {
  const Icon = aspect.icon;
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-2.5 py-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-tint text-emerald">
        <CheckCircle2 className="h-4 w-4" />
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-tint text-emerald">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="break-words text-[12px] font-bold leading-snug text-foreground">{aspect.label}</div>
        <div className="text-[10px] leading-snug text-muted-foreground">{aspect.sub}</div>
      </div>
    </div>
  );
}

