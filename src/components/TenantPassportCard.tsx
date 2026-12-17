import { useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ShieldCheck, BadgeCheck, Link2,
  IdCard, Linkedin, Facebook, Instagram, Wallet, Mail, Share2, Gem, ClipboardList, CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

import { PassportDownloadButton } from "@/components/PassportDownloadButton";
import { passportName, passportTier, passportTrustLabel, MISSING_PASSPORT_NAME, type PassportData } from "@/lib/passport-presentation";
export type { PassportData } from "@/lib/passport-presentation";

const NAVY = "#0B132B";
const NAVY_2 = "#101a3a";
const GOLD = "#D4AF37";

function RainbowGauge({ score }: { score: number }) {
  // Half-circle gauge, score 0..100 maps to angle 180°..0° (left → right)
  const clamped = Math.max(0, Math.min(100, score));
  const angle = (180 - (clamped / 100) * 180) * (Math.PI / 180);
  const cx = 120, cy = 120, r = 92;
  const nx = cx + r * Math.cos(angle);
  const ny = cy - r * Math.sin(angle);
  return (
    <svg viewBox="0 0 240 205" className="w-full max-w-[260px]">
      <defs>
        <linearGradient id="rainbowGauge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ef4444" />
          <stop offset="0.25" stopColor="#f97316" />
          <stop offset="0.5" stopColor="#eab308" />
          <stop offset="0.75" stopColor="#84cc16" />
          <stop offset="1" stopColor="#16a34a" />
        </linearGradient>
      </defs>
      {/* Track */}
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        stroke="rgba(255,255,255,0.08)" strokeWidth="22" fill="none" strokeLinecap="round" />
      {/* Rainbow arc */}
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        stroke="url(#rainbowGauge)" strokeWidth="18" fill="none" strokeLinecap="round" />
      {/* Marker stays on the arc and never crosses the score. */}
      <circle cx={nx} cy={ny} r="7" fill="#fff" stroke={NAVY} strokeWidth="2" />
      {/* Score text */}
      <text x={cx} y={cy + 40} textAnchor="middle"
        fontSize="44" fontWeight="900" fill="#fff" fontFamily="ui-sans-serif, system-ui">
        {clamped}
      </text>
      <text x={cx} y={cy + 64} textAnchor="middle"
        fontSize="14" fontWeight="700" fill="rgba(255,255,255,0.5)">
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

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(qrUrl);
      toast.success("Skopiowano link do paszportu");
    } catch {
      toast.error("Nie udało się skopiować linku");
    }
  }

  async function shareNative() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `Paszport Najemcy ${data.serial}`, url: qrUrl });
      } else {
        await copyLink();
      }
    } catch { /* user cancelled */ }
  }

  return (
    <div className="space-y-3">
      {/* Page-level header strip with completion + share */}
      <div
        className="flex flex-col gap-3 rounded-3xl border border-[#D4AF37]/40 p-5 text-white shadow-card sm:flex-row sm:items-center sm:justify-between"
        style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_2})` }}
      >
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#D4AF37]">Paszport Najemcy</div>
          <h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">MÓJ PASZPORT NAJEMCY</h2>
          <p className="mt-0.5 text-sm text-white/70">Przeglądaj swój profil zaufania i zweryfikowane aspekty</p>
        </div>
        <div className="min-w-[220px] rounded-2xl border border-[#D4AF37]/40 bg-black/20 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white/80">Profil ukończony</span>
            <span className="font-bold text-[#D4AF37]">{completion}%</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#D4AF37]" style={{ width: `${completion}%` }} />
          </div>
          <Button onClick={shareNative} variant="outline"
            className="mt-2.5 w-full rounded-xl border-[#D4AF37]/50 bg-transparent text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/10 hover:text-[#D4AF37]">
            <Share2 className="mr-1.5 h-3.5 w-3.5" /> Udostępnij Paszport
          </Button>
        </div>
      </div>

      {/* Main passport card */}
      <div
        className="rounded-3xl border border-[#D4AF37]/50 p-6 text-white shadow-[0_0_60px_-15px_rgba(212,175,55,0.6)] sm:p-8"
        style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_2}, ${NAVY})` }}
      >
        {/* Top row: serial + expiry */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4AF37]/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#D4AF37]/10 p-2">
              <ShieldCheck className="h-6 w-6 text-[#D4AF37]" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#D4AF37]">STAYSAFE.PL</div>
              <div className="font-mono text-lg font-bold tracking-[0.18em]">{data.serial}</div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="text-white/50">Ważny do</div>
            <div className="font-bold text-[#D4AF37]">
              {data.expiresAt ? new Date(data.expiresAt).toLocaleDateString("pl-PL") : "—"}
            </div>
          </div>
        </div>

        {/* Identity header row */}
        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_260px] lg:items-center">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-white/5">
              {data.avatarUrl ? (
                <img src={data.avatarUrl} alt="" data-avatar crossOrigin="anonymous"
                  className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/30">
                  <ShieldCheck className="h-10 w-10 text-[#D4AF37]" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className={`break-words text-2xl font-black leading-snug tracking-wide sm:text-3xl ${name === MISSING_PASSPORT_NAME ? "text-white/60" : "text-white"}`}>
                {name}
              </div>
              <div className="mt-1.5 inline-block rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                {tier}
              </div>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <CheckCircle2 className="h-3 w-3" /> Profil zweryfikowany
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center rounded-2xl border border-[#D4AF37]/25 bg-black/20 p-3">
            <RainbowGauge score={data.score} />
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Trusted Tenant Score</div>
            <div className="text-xs text-white/70">{passportTrustLabel(data.score)}</div>
          </div>
        </div>

        {/* Quick-facts grid */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Lokalizacja domyślna" value={data.city ?? "—"} />
          <StatCard title="Status paszportu" value="Aktywny i zweryfikowany" valueClass="text-emerald-300" />
          <StatCard title="Najmy StaySafe" value={`${internalCount} ${internalCount === 1 ? "udany najem" : "udane najmy"}`} />
          <StatCard title="Najmy zewnętrzne" value={`${externalCount} zadeklarowane`} />
        </div>

        {/* StaySafe internal leases — diamond highlight */}
        <SectionCard title="Zawarte najmy przez StaySafe" tone="gold">
          <div className="flex items-start gap-3">
            <Gem className="mt-0.5 h-6 w-6 shrink-0 text-[#D4AF37]" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white">
                Historia bezpiecznych umów: {internalCount} {internalCount === 1 ? "udany najem" : "udane najmy"}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-white/70">
                Najem w pełni procesowany, opłacany terminowo i zamknięty bezkonfliktowo bezpośrednio w systemie StaySafe.pl.
              </p>
            </div>
            <VerifiedPill />
          </div>
        </SectionCard>

        {/* External anonymized rental history */}
        <SectionCard title="Zewnętrzna historia lokatorska (Cyfrowe CV najmu)">
          <div className="flex items-start gap-3">
            <ClipboardList className="mt-0.5 h-6 w-6 shrink-0 text-[#D4AF37]" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white">
                Zadeklarowano {externalCount} {externalCount === 1 ? "historię" : externalCount >= 2 && externalCount <= 4 ? "historie" : "historii"} poprzednich najmów poza portalem
              </div>
              <p className="mt-1 text-xs leading-relaxed text-white/70">
                Wpisy dodane przez najemcę na własną odpowiedzialność. Najemca zobowiązuje się do udostępnienia referencji od właścicieli oraz skanów umów na żądanie Wynajmującego. Portal StaySafe nie weryfikuje tych wpisów.
              </p>
            </div>
            <DeclaredPill />
          </div>
        </SectionCard>

        {/* Bio */}
        {data.bio?.trim() && (
          <div className="mt-5 rounded-2xl border border-[#D4AF37]/25 bg-black/20 p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">O mnie</div>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-white/85">{data.bio}</p>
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
          <ul className="space-y-1.5 text-xs text-white/85">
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
        <div className="mt-5 flex items-end justify-between gap-3 border-t border-[#D4AF37]/20 pt-4">
          <div className="text-xs italic text-white/60">„Bezpieczeństwo droższe od pieniędzy"</div>
          <div className="text-right">
            <div className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
              Zweryfikuj autentyczność
            </div>
            <div className="inline-block rounded-lg bg-white p-2">
              <QRCodeSVG value={qrUrl} size={72} bgColor="#FFFFFF" fgColor={NAVY} />
            </div>
          </div>
        </div>
      </div>


      {/* Action buttons */}
      <div className="flex flex-wrap justify-end gap-2">
        <Button onClick={copyLink} variant="outline" className="rounded-xl">
          <Link2 className="mr-2 h-4 w-4" /> Kopiuj link do paszportu
        </Button>
        <PassportDownloadButton data={data} className="rounded-xl bg-[var(--gold)] font-bold uppercase tracking-wide text-[var(--gold-foreground)] hover:opacity-90" />
      </div>
    </div>
  );
}

function StatCard({ title, value, valueClass }: { title: string; value: string; valueClass?: string }) {
  return (
    <div className="rounded-2xl border border-[#D4AF37]/25 bg-black/20 p-3">
      <div className="text-[10px] font-bold uppercase leading-snug tracking-[0.2em] text-[#D4AF37]/90">{title}</div>
      <div className={`mt-1 text-sm font-semibold text-white ${valueClass ?? ""}`}>{value}</div>
    </div>
  );
}

function SectionCard({ title, tone, children }: { title: string; tone?: "gold"; children: React.ReactNode }) {
  const border = tone === "gold" ? "border-[#D4AF37]/55" : "border-[#D4AF37]/25";
  const bg = tone === "gold" ? "bg-[#D4AF37]/[0.07]" : "bg-black/20";
  return (
    <div className={`mt-4 rounded-2xl border ${border} ${bg} p-4`}>
      <div className="mb-3 text-[11px] font-bold uppercase leading-snug tracking-[0.2em] text-[#D4AF37]">{title}</div>
      {children}
    </div>
  );
}

function VerifiedPill() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
      <CheckCircle2 className="h-3 w-3" /> Zweryfikowano
    </span>
  );
}

function DeclaredPill() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
      Zadeklarowano
    </span>
  );
}

function DeclLi({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
      <span>{children}</span>
    </li>
  );
}

function AspectRow({ aspect }: { aspect: Aspect }) {
  const Icon = aspect.icon;
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-emerald-400/40 bg-emerald-400/5 px-2.5 py-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
        <CheckCircle2 className="h-4 w-4" />
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37]/15 text-[#D4AF37]">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="break-words text-[12px] font-bold leading-snug text-white">{aspect.label}</div>
        <div className="text-[10px] leading-snug text-white/65">{aspect.sub}</div>
      </div>
    </div>
  );
}

