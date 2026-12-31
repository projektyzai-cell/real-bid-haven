import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";

export const Route = createFileRoute("/paszport-najemcy")({
  head: () => ({
    meta: [
      { title: "Co to jest Paszport najemcy StaySafe" },
      { name: "description", content: "Paszport najemcy StaySafe łączy historię najmu, sprawdzone profile społecznościowe i deklaracje. Udostępniasz go wybranemu rozmówcy za swoją zgodą." },
      { property: "og:title", content: "Co to jest Paszport najemcy StaySafe" },
      { property: "og:description", content: "Historia najmu i deklaracje w jednym paszporcie, bez dokumentów tożsamości i dochodowych. Dostęp tylko za zgodą najemcy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PaszportPage,
});

function PaszportPage() {
  const { t } = useTranslation();
  const badges = [
    { label: t("passport.b1l"), text: t("passport.b1") },
    { label: t("passport.b2l"), text: t("passport.b2") },
    { label: t("passport.b3l"), text: t("passport.b3") },
    { label: t("passport.b4l"), text: t("passport.b4") },
  ];
  const faq = [
    { q: t("passport.faq1q"), a: t("passport.faq1a") },
    { q: t("passport.faq2q"), a: t("passport.faq2a") },
    { q: t("passport.faq3q"), a: t("passport.faq3a") },
    { q: t("passport.faq4q"), a: t("passport.faq4a") },
  ];

  return (
    <div className="container mx-auto max-w-5xl px-4 py-12">
      <div className="max-w-3xl">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tight sm:text-5xl">
            {t("passport.titlePre")} <span className="text-emerald">{t("passport.titleAccent")}</span>
          </h1>
          <p className="mt-4 text-base text-muted-foreground sm:text-lg">
            {t("passport.intro")}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/najem/paszport" className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-primary-foreground hover:opacity-90">
              {t("passport.cta")}
            </Link>
          </div>
        </div>

      </div>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">{t("passport.contentsTitle")}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {badges.map(({ label, text }) => (
            <div key={label} className="rounded-2xl border border-border bg-card p-5">
              <div>
                <div className="font-bold">{label}</div>
                <div className="mt-1 text-sm text-muted-foreground">{text}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-border bg-emerald-tint p-5">
          <div className="font-bold">{t("passport.rodo1t")}</div>
          <p className="mt-1 text-sm text-muted-foreground">{t("passport.rodo1")}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="font-bold">{t("passport.rodo2t")}</div>
          <p className="mt-1 text-sm text-muted-foreground">{t("passport.rodo2")}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="font-bold">{t("passport.rodo3t")}</div>
          <p className="mt-1 text-sm text-muted-foreground">{t("passport.rodo3")}</p>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">{t("passport.faqTitle")}</h2>
        <div className="mt-6 space-y-3">
          {faq.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-border bg-card p-5 open:border-emerald-border">
              <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold">
                {f.q}
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-90" />
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-12 rounded-2xl border border-emerald-border bg-emerald-tint p-8 text-center">
        <h2 className="text-2xl font-bold">{t("passport.ctaTitle")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("passport.ctaSub")}</p>
        <Link to="/najem/paszport" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-primary-foreground hover:opacity-90">
          {t("passport.ctaStart")}
        </Link>
      </section>
    </div>
  );
}
