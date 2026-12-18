import { Link, useNavigate } from "@tanstack/react-router";
import {
  Plus, LogOut, User as UserIcon, Key, Settings, ShieldCheck, Sparkles, BadgeCheck, HandHeart,
  FileSignature, Home, FileText, Wrench, Facebook, Newspaper, Award, ListTodo, FileCheck,
  MessageSquare, ChevronRight, Star, type LucideIcon,
} from "lucide-react";
import logo from "@/assets/logo.jpg";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { useIsMobile } from "@/hooks/use-mobile";
import { useUnreadMessages } from "@/hooks/use-unread-messages";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useTranslation } from "react-i18next";
import { passportTier } from "@/lib/passport-presentation";

type Tone = "emerald" | "gold" | "muted";
type MenuItem = { to: string; label: string; icon: LucideIcon; tone: Tone; trailing?: ReactNode; chevron?: boolean };
type OwnPassport = { serial: string; score: number };

const ICON_TONE: Record<Tone, string> = {
  emerald: "bg-emerald-tint text-emerald",
  gold: "bg-gold-tint text-gold-text",
  muted: "bg-muted text-muted-foreground",
};

function UnreadBadge({ count }: { count: number }) {
  return (
    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
      {count > 9 ? "9+" : count}
    </span>
  );
}

function RowContent({ item }: { item: MenuItem }) {
  const Icon = item.icon;
  return (
    <>
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${ICON_TONE[item.tone]}`}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.trailing}
      {item.chevron && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
    </>
  );
}

export function Navbar() {
  const { user, displayName, signOut } = useAuth();
  const navigate = useNavigate();
  const unread = useUnreadMessages();
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isContractor, setIsContractor] = useState(false);
  const [passport, setPassport] = useState<OwnPassport | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const tabs = [
    { to: "/jak-dzialamy", label: t("nav.howItWorks"), icon: Sparkles },
    { to: "/paszport-najemcy", label: t("nav.passport"), icon: BadgeCheck },
    { to: "/korzysci", label: t("nav.benefits"), icon: HandHeart },
    { to: "/blog", label: t("nav.blog"), icon: Newspaper },
  ] as const;
  useEffect(() => {
    if (!user) { setIsAdmin(false); setIsContractor(false); setPassport(null); return; }
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
    supabase.from("contractors" as any).select("id").eq("user_id", user.id).eq("active", true).maybeSingle()
      .then(({ data }) => setIsContractor(!!data));
    supabase.from("profiles").select("passport_serial,passport_score,passport_application_status").eq("id", user.id).maybeSingle()
      .then(({ data }) => setPassport(
        data?.passport_serial && data.passport_application_status === "approved" ? { serial: data.passport_serial, score: data.passport_score ?? 0 } : null,
      ));
  }, [user]);

  async function handleSignOut() {
    await signOut();
    setSheetOpen(false);
    navigate({ to: "/" });
  }

  function go(to: string) {
    setSheetOpen(false);
    navigate({ to });
  }

  const hubItems: MenuItem[] = [
    { to: "/najem/moje-zapytania", label: t("nav.tenantZone"), icon: Key, tone: "emerald", chevron: true },
    { to: "/najem/moje-oferty", label: t("nav.landlordZone"), icon: Home, tone: "gold", chevron: true },
  ];

  const tenantItems: MenuItem[] = [
    { to: "/najem/paszport", label: t("nav.createPassport"), icon: ShieldCheck, tone: "emerald" },
    {
      to: "/najem/moj-paszport",
      label: passport ? `${t("nav.myPassport")} (${passport.serial})` : t("nav.myPassport"),
      icon: Award, tone: "emerald",
      ...(passport ? {
        trailing: (
          <span className="shrink-0 rounded-full border border-emerald-border bg-emerald-tint px-2 py-0.5 text-[10px] font-bold text-emerald-hover">
            {passport.score}/100
          </span>
        ),
      } : {}),
    },
    { to: "/najem/moje-zapytania", label: t("nav.myInquiries"), icon: ListTodo, tone: "muted" },
    { to: "/najem/moje-umowy", label: "Moje umowy", icon: FileCheck, tone: "muted" },
  ];

  const landlordItems: MenuItem[] = [
    { to: "/najem/nowa-oferta", label: t("nav.addProperty"), icon: Plus, tone: "muted" },
    { to: "/najem/moje-oferty", label: t("nav.myListings"), icon: Home, tone: "muted" },
    { to: "/najem/umowy", label: t("nav.manageLeases"), icon: FileSignature, tone: "muted" },
  ];

  const toolItems: MenuItem[] = [
    { to: "/najem/generator-umow", label: t("nav.contractGen"), icon: FileText, tone: "muted" },
    { to: "/najem/concierge", label: t("nav.concierge"), icon: Sparkles, tone: "muted" },
    {
      to: "/messages", label: t("nav.messages"), icon: MessageSquare, tone: "muted",
      ...(unread > 0 ? { trailing: <UnreadBadge count={unread} /> } : {}),
    },
    { to: "/ustawienia", label: t("nav.settings"), icon: Settings, tone: "muted" },
    ...(isContractor ? [{ to: "/wykonawca", label: "Strefa Wykonawcy", icon: Wrench, tone: "gold" as const }] : []),
    ...(isAdmin ? [{ to: "/admin", label: t("nav.admin"), icon: ShieldCheck, tone: "emerald" as const }] : []),
  ];

  const groups: MenuItem[][] = [hubItems, tenantItems, landlordItems, toolItems];

  const userHeader = user ? (
    <div className="flex items-center gap-3 bg-surface px-4 py-4 text-left">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-card text-sm font-bold uppercase text-foreground">
        {(displayName ?? user.email ?? "?").charAt(0)}
      </span>
      <div className="min-w-0">
        <div className="text-xs font-normal text-muted-foreground">{t("nav.loggedInAs")}:</div>
        <div className="truncate text-sm font-semibold text-foreground">{user.email ?? displayName}</div>
        {passport && (
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-gold-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gold-text">
            <Star className="h-3 w-3 fill-current" /> {passportTier(passport.score)}
          </span>
        )}
      </div>
    </div>
  ) : null;

  const trigger = (
    <Button variant="outline" size="icon" aria-label="Menu użytkownika" className="relative rounded-full">
      <UserIcon className="h-4 w-4" />
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-background">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Button>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
      <div className="container mx-auto flex h-16 items-center justify-between gap-3 px-4">
        <Link to="/najem" className="flex shrink-0 items-center gap-2 font-bold tracking-tight text-foreground">
          <img src={logo} alt="StaySafe" className="h-12 w-12 shrink-0 rounded-full bg-white object-contain" />
          <span className="hidden text-lg sm:inline">StaySafe</span>
        </Link>

        <nav className="flex min-w-0 items-center gap-1 overflow-x-auto">
          {tabs.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm whitespace-nowrap text-body hover:bg-muted"
              activeProps={{ className: "bg-emerald-tint text-emerald-hover font-semibold" }}>
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href="https://www.facebook.com/share/1QTa1ihRg8/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Stay Safe na Facebooku"
            title="Stay Safe na Facebooku"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <Facebook className="h-4 w-4" />
          </a>
          <LanguageSwitcher />
          {!user ? (
            <Button onClick={() => navigate({ to: "/auth" })}>
              {t("nav.signIn")}
            </Button>
          ) : isMobile ? (
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>{trigger}</SheetTrigger>
              <SheetContent side="right" className="w-[88vw] max-w-sm overflow-y-auto custom-scrollbar bg-card p-0">
                <SheetHeader className="space-y-0 border-b border-divider p-0">
                  <SheetTitle asChild>{userHeader}</SheetTitle>
                </SheetHeader>
                <div className="p-2 pb-10">
                  {groups.map((group, index) => (
                    <div key={index} className={index > 0 ? "mt-2 border-t border-divider pt-2" : ""}>
                      {group.map((item) => (
                        <button key={item.to + item.label} type="button" onClick={() => go(item.to)}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-accent">
                          <RowContent item={item} />
                        </button>
                      ))}
                    </div>
                  ))}
                  <div className="mt-2 border-t border-divider pt-2">
                    <button type="button" onClick={handleSignOut}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-destructive hover:bg-destructive-tint">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-destructive-tint"><LogOut className="h-4 w-4" /></span>
                      {t("nav.signOut")}
                    </button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8}
                className="w-[22rem] overflow-hidden rounded-2xl border-border bg-card p-0 shadow-lg">
                {userHeader}
                <div className="max-h-[min(70vh,34rem)] overflow-y-auto custom-scrollbar border-t border-divider p-2">
                  {groups.map((group, index) => (
                    <div key={index}>
                      {index > 0 && <DropdownMenuSeparator className="mx-1 my-2 bg-divider" />}
                      {group.map((item) => (
                        <DropdownMenuItem key={item.to + item.label} onClick={() => navigate({ to: item.to })}
                          className="cursor-pointer gap-3 rounded-xl px-3 py-2 text-sm font-medium text-foreground focus:bg-accent focus:text-foreground">
                          <RowContent item={item} />
                        </DropdownMenuItem>
                      ))}
                    </div>
                  ))}
                  <DropdownMenuSeparator className="mx-1 my-2 bg-divider" />
                  <DropdownMenuItem onClick={handleSignOut}
                    className="cursor-pointer gap-3 rounded-xl px-3 py-2 text-sm font-medium text-destructive focus:bg-destructive-tint focus:text-destructive">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-destructive-tint"><LogOut className="h-4 w-4" /></span>
                    {t("nav.signOut")}
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  );
}
