import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "@/lib/notify";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError } from "@/components/ui/form-error";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { CONTRACTOR_SERVICES, CONTRACTOR_CITIES } from "@/lib/contractor-constants";
import { lovable } from "@/integrations/lovable";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { safeAuthRedirect } from "@/lib/auth-redirect";
import { classifyError } from "@/lib/friendly-error";
import { useAuth } from "@/hooks/use-auth";

type AuthSearch = { redirect?: string; mode?: string };

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Logowanie i rejestracja — StaySafe" },
    { name: "description", content: "Zaloguj się lub załóż konto StaySafe przez Google albo e-mail i korzystaj z bezpiecznego najmu." },
    { property: "og:title", content: "Logowanie i rejestracja — StaySafe" },
    { property: "og:description", content: "Dołącz do StaySafe przez Google lub e-mail i znajdź bezpieczny najem." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>): AuthSearch => ({
    redirect: safeAuthRedirect(s.redirect),
    mode: typeof s.mode === "string" ? s.mode : undefined,
  }),
  component: AuthPage,
});

function PasswordInput({ id, value, onChange, autoComplete }: {
  id: string; value: string; onChange: (v: string) => void; autoComplete?: string;
}) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  return (
    <div className="relative mt-1.5">
      <Input id={id} type={show ? "text" : "password"} required value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)} className="rounded-xl pr-10" />
      <button type="button" onClick={() => setShow((v) => !v)}
        aria-label={show ? t("auth.hidePassword") : t("auth.showPassword")}
        className="absolute right-2 top-[18px] -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function useAuthErrorMapper() {
  const { t } = useTranslation();
  return (message: string): string => {
    const m = message.toLowerCase();
    if (m.includes("invalid login") || m.includes("invalid credentials")) return t("auth.errInvalid");
    if (m.includes("email not confirmed")) return t("auth.errNotConfirmed");
    if (m.includes("user already registered")) return t("auth.errExists");
    if (m.includes("rate limit")) return t("auth.errRate");
    if (m.includes("password should be")) return t("auth.errPwdWeak");
    return message;
  };
}

function AuthPage() {
  const { t } = useTranslation();
  const mapAuthError = useAuthErrorMapper();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const redirectTo = safeAuthRedirect(search.redirect);
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [nick, setNick] = useState("");
  const [accountType, setAccountType] = useState<"najemca" | "wynajmujacy" | "contractor">("najemca");
  const [companyName, setCompanyName] = useState("");
  const [contractorPhone, setContractorPhone] = useState("");
  const [contractorServices, setContractorServices] = useState<string[]>([]);
  const [contractorCities, setContractorCities] = useState<string[]>([]);
  const [contractorNationwide, setContractorNationwide] = useState(false);
  const [preferredLanguage, setPreferredLanguage] = useState<"pl" | "en" | "uk" | "es">("pl");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formError, setFormError] = useState("");
  function reportFormError(message: string) {
    const kind = classifyError(message);
    setFormError(kind ? `${t(`notify.${kind}Title`)}. ${t(`notify.${kind}Body`)}` : message);
  }


  // The OAuth callback stays public; navigate only after Auth validates the session.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function finishSignIn() {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user || cancelled) return;
      if (sessionStorage.getItem("staysafe-google-terms") === "accepted") {
        const { error: consentError } = await supabase.from("user_consents").insert([
          { user_id: data.user.id, consent_type: "terms", granted: true },
          { user_id: data.user.id, consent_type: "privacy", granted: true },
        ]);
        if (consentError) {
          toast.error(t("auth.googleError"));
          setGoogleLoading(false);
          return;
        }
        sessionStorage.removeItem("staysafe-google-terms");
      }
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
      if (cancelled) return;
      const destination = roles?.some((r) => r.role === "admin") ? "/admin"
        : roles?.some((r) => r.role === "contractor") ? "/wykonawca" : redirectTo;
      await navigate({ to: destination });
    }
    void finishSignIn().catch(() => { if (!cancelled) { toast.error(t("auth.googleError")); setGoogleLoading(false); } });
    return () => { cancelled = true; };
  }, [user?.id, redirectTo, navigate, t]);

  async function signInGoogle(signup = false) {
    if (googleLoading || loading) return;
    if (signup && !acceptTerms) { toast.error(t("auth.errTermsRequired")); return; }
    setGoogleLoading(true);
    if (signup) sessionStorage.setItem("staysafe-google-terms", "accepted");
    else sessionStorage.removeItem("staysafe-google-terms");
    try {
      const callback = new URL("/auth", window.location.origin);
      callback.searchParams.set("redirect", redirectTo);
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: callback.href });
      if (result.error) {
        sessionStorage.removeItem("staysafe-google-terms");
        toast.error(t("auth.googleError"));
        return;
      }
      if (result.redirected) return;
    } catch {
      sessionStorage.removeItem("staysafe-google-terms");
      toast.error(t("auth.googleError"));
    } finally {
      setGoogleLoading(false);
    }
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setLoading(true);
    const { data: signInData, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) { reportFormError(mapAuthError(error.message)); return; }
    toast.success(t("auth.okSignedIn"));
    const uid = signInData.user?.id;
    if (uid) {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", uid);
      const roleSet = new Set((roles ?? []).map((r: any) => r.role));
      if (roleSet.has("admin")) { navigate({ to: "/admin" }); return; }
      if (roleSet.has("contractor")) { navigate({ to: "/wykonawca" }); return; }
    }
    navigate({ to: redirectTo as string });
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!acceptTerms) { reportFormError(t("auth.errTermsRequired")); return; }
    if (!nick.trim()) { reportFormError(t("auth.errNickRequired")); return; }
    const pwdRe = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!pwdRe.test(password)) { reportFormError(t("auth.errPwdPattern")); return; }
    if (password !== password2) { reportFormError(t("auth.errPwdMismatch")); return; }
    if (accountType === "contractor") {
      if (!companyName.trim()) { reportFormError("Podaj nazwę firmy / imię i nazwisko wykonawcy."); return; }
      if (contractorServices.length === 0) { reportFormError("Wybierz co najmniej jedną kategorię usług."); return; }
      if (!contractorNationwide && contractorCities.length === 0) {
        reportFormError("Wybierz co najmniej jedno miasto lub zaznacz zasięg ogólnopolski."); return;
      }
      if (contractorPhone.replace(/\D/g, "").length < 9) { reportFormError("Podaj poprawny numer telefonu."); return; }
    }
    setLoading(true);
    const metadata: Record<string, unknown> = {
      display_name: nick.trim(),
      account_type: accountType,
      preferred_language: preferredLanguage,
    };
    if (accountType === "contractor") {
      metadata.company_name = companyName.trim();
      metadata.contractor_services = contractorServices;
      metadata.contractor_cities = contractorNationwide ? [] : contractorCities;
      metadata.contractor_nationwide = contractorNationwide;
      metadata.contractor_phone = contractorPhone.trim();
    }
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: `${window.location.origin}${redirectTo}`,
        data: metadata,
      },
    });
    if (error) { setLoading(false); reportFormError(mapAuthError(error.message)); return; }
    const userId = data.user?.id ?? data.session?.user.id;
    if (userId) {
      await supabase.from("user_consents" as never).insert([
        { user_id: userId, consent_type: "terms", granted: true },
        { user_id: userId, consent_type: "privacy", granted: true },
      ] as never);
    }
    setLoading(false);
    toast.success(t("auth.okCreated"));
  }

  async function resetPwd(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!email) { reportFormError(t("auth.errEmailRequired")); return; }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) reportFormError(mapAuthError(error.message));
    else { toast.success(t("auth.okResetSent")); setResetMode(false); }
  }

  if (resetMode) {
    return (
      <div className="bg-surface"><div className="container mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
        <div className="w-full rounded-3xl border bg-card p-8 shadow-card">
          <h1 className="text-2xl font-semibold">{t("auth.forgotTitle")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("auth.forgotSub")}</p>
          <form onChange={() => setFormError("")} onSubmit={resetPwd} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="r-email">{t("auth.emailForAccount")}</Label>
              <Input id="r-email" type="email" required value={email}
                onChange={(e) => setEmail(e.target.value)} className="mt-1.5 rounded-xl" />
            </div>
            <FormError>{formError}</FormError>
            <Button type="submit" disabled={loading} className="w-full rounded-xl">
              {loading ? t("auth.sending") : t("auth.sendLink")}
            </Button>
            <button type="button" onClick={() => setResetMode(false)}
              className="block w-full text-center text-sm text-muted-foreground hover:underline">
              {t("auth.backToLogin")}
            </button>
          </form>
        </div>
      </div></div>
    );
  }

  return (
    <div className="bg-surface"><div className="container mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border bg-card p-8 shadow-card">
        <h1 className="text-2xl font-semibold">{t("auth.welcome")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("auth.oneAccount")}</p>

        <Tabs onValueChange={() => setFormError("")} defaultValue="signin" className="mt-6">
          <TabsList className="grid w-full grid-cols-2 rounded-xl">
            <TabsTrigger value="signin">{t("auth.tabSignin")}</TabsTrigger>
            <TabsTrigger value="signup">{t("auth.tabSignup")}</TabsTrigger>
          </TabsList>

          <TabsContent value="signin">
            <div className="mt-4 space-y-4">
              <GoogleSignInButton onClick={() => { void signInGoogle(); }} disabled={loading || googleLoading} />
              <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />{t("auth.orEmail")}<span className="h-px flex-1 bg-border" /></div>
            </div>
            <form onChange={() => setFormError("")} onSubmit={signIn} className="mt-4 space-y-4">
              <div>
                <Label htmlFor="email">{t("auth.email")}</Label>
                <Input id="email" type="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)} className="mt-1.5 rounded-xl" />
              </div>
              <div>
                <Label htmlFor="password">{t("auth.password")}</Label>
                <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
              </div>
              <FormError>{formError}</FormError>
            <Button type="submit" disabled={loading} className="w-full rounded-xl">
                {loading ? t("auth.signingIn") : t("auth.signInBtn")}
              </Button>
              <button type="button" onClick={() => setResetMode(true)}
                className="block w-full text-center text-sm text-primary hover:underline">
                {t("auth.forgot")}
              </button>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            <form onChange={() => setFormError("")} onSubmit={signUp} className="mt-4 space-y-4">
              <div>
                <Label htmlFor="nick">{t("auth.nick")}</Label>
                <Input id="nick" required value={nick} maxLength={40}
                  onChange={(e) => setNick(e.target.value)} className="mt-1.5 rounded-xl"
                  placeholder={t("auth.nickPh")} />
              </div>
              <div>
                <Label>{t("auth.wantToUseAs")}</Label>
                <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {([
                    ["najemca", t("auth.tenant")],
                    ["wynajmujacy", t("auth.landlord")],
                    ["contractor", "Wykonawca Concierge"],
                  ] as const).map(([val, lbl]) => (
                    <button type="button" key={val} onClick={() => setAccountType(val as typeof accountType)}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${accountType === val ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted/50"}`}>
                      {lbl}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">{t("auth.roleHelp")}</p>
              </div>

              {accountType === "contractor" && (
                <div className="space-y-3 rounded-2xl border border-gold-border bg-gold-tint p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gold">
                    <Sparkles className="h-4 w-4" /> Profil Wykonawcy Concierge
                  </div>
                  <div>
                    <Label htmlFor="company">Nazwa firmy / imię i nazwisko</Label>
                    <Input id="company" value={companyName} maxLength={120}
                      onChange={(e) => setCompanyName(e.target.value)} className="mt-1.5 rounded-xl"
                      placeholder="np. Kancelaria Kowalski" />
                  </div>
                  <div>
                    <Label htmlFor="c-phone">Telefon kontaktowy</Label>
                    <Input id="c-phone" type="tel" inputMode="tel" value={contractorPhone}
                      onChange={(e) => setContractorPhone(e.target.value)}
                      className="mt-1.5 rounded-xl" placeholder="+48 …" />
                  </div>
                  <div>
                    <Label>Świadczone usługi (wybierz jedną lub więcej)</Label>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {CONTRACTOR_SERVICES.map((s) => {
                        const on = contractorServices.includes(s.key);
                        return (
                          <button type="button" key={s.key}
                            onClick={() => setContractorServices((prev) => on ? prev.filter((k) => k !== s.key) : [...prev, s.key])}
                            className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${on ? "border-amber-500 bg-gold-tint text-gold" : "border-border text-muted-foreground hover:bg-muted/50"}`}>
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="flex items-center gap-2 rounded-xl border border-border bg-background p-3 text-xs">
                      <Checkbox checked={contractorNationwide}
                        onCheckedChange={(v) => setContractorNationwide(v === true)} />
                      <span className="font-semibold">Zasięg ogólnopolski (usługi zdalne)</span>
                    </label>
                  </div>
                  {!contractorNationwide && (
                    <div>
                      <Label>Miasta obsługi</Label>
                      <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-border bg-background p-2">
                        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                          {CONTRACTOR_CITIES.map((city) => {
                            const on = contractorCities.includes(city);
                            return (
                              <button type="button" key={city}
                                onClick={() => setContractorCities((prev) => on ? prev.filter((c) => c !== city) : [...prev, city])}
                                className={`rounded-lg border px-2 py-1 text-[11px] transition ${on ? "border-amber-500 bg-gold-tint text-gold" : "border-transparent text-muted-foreground hover:bg-muted/50"}`}>
                                {city}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">Wybrano: {contractorCities.length}</p>
                    </div>
                  )}
                </div>
              )}

              <div>
                <Label htmlFor="lang">{t("auth.preferredLang")}</Label>
                <select
                  id="lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as "pl" | "en" | "uk" | "es")}
                  className="mt-1.5 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="pl">🇵🇱 Polski</option>
                  <option value="en">🇬🇧 English</option>
                  <option value="uk">🇺🇦 Українська</option>
                  <option value="es">🇪🇸 Español</option>
                </select>
                <p className="mt-1 text-[11px] text-muted-foreground">{t("auth.preferredLangHelp")}</p>
              </div>
              <div>
                <Label htmlFor="email2">{t("auth.email")}</Label>
                <Input id="email2" type="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)} className="mt-1.5 rounded-xl" />
              </div>
              <div>
                <Label htmlFor="password2">{t("auth.passwordRules")}</Label>
                <PasswordInput id="password2" value={password} onChange={setPassword} autoComplete="new-password" />
              </div>
              <div>
                <Label htmlFor="password3">{t("auth.repeatPassword")}</Label>
                <PasswordInput id="password3" value={password2} onChange={setPassword2} autoComplete="new-password" />
                {password2.length > 0 && password !== password2 && (
                  <p className="mt-1 text-xs text-destructive">{t("auth.passwordsDiffer")}</p>
                )}
              </div>
              <label className="flex items-start gap-3 rounded-2xl border bg-background p-3 text-sm">
                <Checkbox checked={acceptTerms} onCheckedChange={(v) => setAcceptTerms(v === true)} className="mt-0.5" />
                <span>
                  <span className="font-semibold text-primary">*</span> {t("auth.acceptText1")}{" "}
                  <Link to="/regulamin" target="_blank" className="underline">{t("auth.termsLink")}</Link>{" "}
                  {t("auth.andWord")}{" "}
                  <Link to="/polityka-prywatnosci" target="_blank" className="underline">{t("auth.privacyLink")}</Link>{" "}
                  {t("auth.acceptText2")}
                </span>
              </label>
              <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
                {t("auth.afterSignupInfo")}
                <br /><span className="font-medium text-foreground">{t("auth.freeAccount")}</span> {t("auth.deleteAnytime")}
              </p>
              <FormError>{formError}</FormError>
            <Button type="submit" disabled={loading || !acceptTerms} className="w-full rounded-xl">
                {loading ? t("auth.creating") : t("auth.createAccount")}
              </Button>
              <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />{t("auth.orEmail")}<span className="h-px flex-1 bg-border" /></div>
              <GoogleSignInButton onClick={() => { void signInGoogle(true); }} disabled={loading || googleLoading || !acceptTerms} />
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </div></div>
  );
}
