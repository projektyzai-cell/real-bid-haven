import { useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { CheckCircle2 } from "lucide-react";

import logo from "@/assets/logo.jpg";
import { PassportDownloadButton } from "@/components/PassportDownloadButton";
import {
  passportName, passportTier, passportTrustLabel, passportInitials, passportLocations, passportHistoryMetrics,
  passportSocialChips, passportDeclarationTags, passportExternalLabel,
  MISSING_PASSPORT_NAME, PASSPORT_EXTERNAL_NOTE, PASSPORT_DISCLAIMER, type PassportData,
} from "@/lib/passport-presentation";
import { cn } from "@/lib/utils";
export type { PassportData } from "@/lib/passport-presentation";

const INK = "#1E293B";

function ScoreGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 52;
  const length = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 132 132" className="h-36 w-36" role="img" aria-label={`Trusted Tenant Score ${clamped} / 100`}>
      <circle cx="66" cy="66" r={r} fill="none" stroke="var(--divider)" strokeWidth="11" />
      <circle cx="66" cy="66" r={r} fill="none" stroke="var(--emerald)" strokeWidth="11" strokeLinecap="round"
        strokeDasharray={`${(clamped / 100) * length} ${length}`} transform="rotate(-90 66 66)" />
      <text x="66" y="68" textAnchor="middle" fontSize="34" fontWeight="800" fill="var(--foreground)">{clamped}</text>
      <text x="66" y="88" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--muted-foreground)">/ 100</text>
    </svg>
  );
}

export function TenantPassportCard({ data }: { data: PassportData }) {
  const name = passportName(data);
  useEffect(() => {
    if (data.showIdentityName && name === MISSING_PASSPORT_NAME) {
      console.warn("[passport] Imię i nazwisko nie zostały uzupełnione.");
    }
  }, [data.showIdentityName, name]);
  const qrUrl = `https://staysafe.pl/p/${data.serial}`;
  const socials = passportSocialChips(data);
  const declarations = passportDeclarationTags(data);

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8" data-testid="passport-card">
        {/* Top strip */}
        <div className="-mx-5 -mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-t-2xl border-b border-divider bg-linear-to-b from-emerald-tint to-card px-5 pb-4 pt-5 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pt-8">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logo} alt="" className="h-14 w-14 shrink-0 rounded-full bg-white object-contain" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase leading-snug tracking-[0.14em] text-muted-foreground">STAYSAFE.PL • PASZPORT NAJEMCY STAYSAFE</div>
              <div className="font-mono text-lg font-bold tracking-[0.1em] text-foreground">{data.serial}</div>
            </div>
          </div>
          <div className="shrink-0 text-right text-xs text-muted-foreground">
            Ważny do:
            <div className="text-sm font-semibold text-foreground">{data.expiresAt ? new Date(data.expiresAt).toLocaleDateString("pl-PL") : "—"}</div>
          </div>
        </div>

        {/* Identity and score */}
        <div className="mt-6 grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-emerald-tint text-2xl font-bold text-emerald-hover">
              {data.avatarUrl
                ? <img src={data.avatarUrl} alt="" data-avatar crossOrigin="anonymous" className="h-full w-full object-cover" />
                : passportInitials(name)}
            </div>
            <div className="min-w-0">
              <div className={cn("break-words text-2xl font-extrabold leading-snug", name === MISSING_PASSPORT_NAME ? "text-muted-foreground" : "text-foreground")}>{name}</div>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <span className="rounded-full border border-gold-border bg-gold-tint px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-gold-text">{passportTier(data.score)}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-border bg-emerald-tint px-2.5 py-0.5 text-[11px] font-bold text-emerald-hover">✓ Profil zweryfikowany</span>
              </div>
              <div className="mt-2 text-sm text-body">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Lokalizacje: </span>
                {passportLocations(data)}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center justify-self-center rounded-2xl border border-border bg-surface px-5 py-3">
            <ScoreGauge score={data.score} />
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Trusted Tenant Score</div>
            <div className="text-xs text-muted-foreground">{passportTrustLabel(data.score)}</div>
          </div>
        </div>

        {/* Beam 1 */}
        <Beam number={1} title="Historia w StaySafe" badge="Potwierdzone systemowo" tone="emerald">
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {passportHistoryMetrics(data).map((metric) => (
              <div key={metric.label} className="rounded-xl border border-border bg-card p-3">
                <dt className="text-[11px] font-semibold leading-snug text-muted-foreground">{metric.label}</dt>
                <dd className={cn("mt-1 text-base text-foreground", metric.clean ? "font-extrabold text-emerald" : "font-semibold")}>{metric.value}</dd>
                {metric.note && <dd className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{metric.note}</dd>}
              </div>
            ))}
          </dl>
          <div className="mt-3 rounded-xl border border-border bg-card p-3 text-sm">
            <span className="text-muted-foreground">Zadeklarowane najmy poza portalem: </span>
            <span className="font-semibold text-foreground">{passportExternalLabel(data.externalLeases)}</span>
            {data.externalWithReferences > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">{PASSPORT_EXTERNAL_NOTE}</p>
            )}
          </div>
        </Beam>

        {/* Beam 2 */}
        <Beam number={2} title="Sprawdzone profile społecznościowe" badge="Weryfikacja ręczna" tone="sage">
          {socials.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {socials.map((chip) => (
                <li key={chip} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-border bg-card px-3 py-1 text-sm font-semibold text-foreground">
                  <CheckCircle2 className="h-4 w-4 text-emerald" aria-hidden /> {chip}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Brak sprawdzonych profili.</p>
          )}
        </Beam>

        {/* Beam 3 */}
        <Beam number={3} title="Deklaracje i warunki najmu" badge="Deklaracja najemcy" tone="sand">
          {declarations.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {declarations.map((tag) => (
                <li key={tag} className="rounded-full border border-border bg-card px-3 py-1 text-sm text-body">{tag}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Brak deklaracji.</p>
          )}
        </Beam>

        {/* Bio */}
        {data.bio?.trim() && (
          <div className="mt-5">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">O mnie</div>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-body">{data.bio}</p>
          </div>
        )}

        {/* Bottom bar */}
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 border-t border-border pt-4">
          <div className="min-w-0">
            <div className="text-sm italic text-body">„Bezpieczeństwo droższe od pieniędzy”</div>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{PASSPORT_DISCLAIMER}</p>
          </div>
          <div className="shrink-0 text-right">
            <div className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Zweryfikuj autentyczność</div>
            <div className="inline-block rounded-lg border border-border bg-white p-2">
              <QRCodeSVG value={qrUrl} size={72} bgColor="#FFFFFF" fgColor={INK} />
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2 print:hidden">
        <PassportDownloadButton data={data} label="Zapisz paszport (PDF)" className="font-bold" />
      </div>
    </div>
  );
}

const TONES = {
  emerald: { box: "border-emerald-border bg-emerald-tint", badge: "border-emerald-border bg-card text-emerald-hover" },
  sage: { box: "border-emerald-border/60 bg-emerald-tint/50", badge: "border-emerald-border/70 bg-card text-body" },
  sand: { box: "border-border bg-surface", badge: "border-border bg-card text-body" },
} as const;

function Beam({ number, title, badge, tone, children }: {
  number: number;
  title: string;
  badge: string;
  tone: keyof typeof TONES;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("mt-5 rounded-2xl border p-4", TONES[tone].box)} aria-label={title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-foreground">
          <span className="text-muted-foreground">Belka {number} — </span>{title}
        </h3>
        <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", TONES[tone].badge)}>{badge}</span>
      </div>
      {children}
    </section>
  );
}
