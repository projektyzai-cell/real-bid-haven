import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

import { NoticeBanner, noticeBannerActionClass } from "@/components/NoticeBanner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { passportExpiryDaysLeft } from "@/lib/passport-presentation";

const DISMISS_KEY = "staysafe-passport-expiry-dismissed";

/** Reminds a signed-in passport owner, on every page, that the passport expires soon. */
export function PassportExpiryBanner() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState<string | null>(null);
  useEffect(() => { setDismissed(sessionStorage.getItem(DISMISS_KEY)); }, []);

  const { data: expiresAt } = useQuery({
    queryKey: ["passport-expiry", user?.id],
    enabled: Boolean(user),
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("passport_serial,passport_expires_at")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data?.passport_serial ? data.passport_expires_at : null;
    },
  });

  const days = user ? passportExpiryDaysLeft(expiresAt, new Date()) : null;
  if (!expiresAt || days === null || dismissed === expiresAt) return null;

  return (
    <NoticeBanner
      icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
      closeLabel={t("notify.close")}
      onClose={() => { sessionStorage.setItem(DISMISS_KEY, expiresAt); setDismissed(expiresAt); }}
      action={<Link to="/najem/paszport" className={noticeBannerActionClass}>{t("notify.expiryAction")}</Link>}
    >
      {t("notify.expiry", { count: days, date: new Date(expiresAt).toLocaleDateString("pl-PL") })}
    </NoticeBanner>
  );
}
