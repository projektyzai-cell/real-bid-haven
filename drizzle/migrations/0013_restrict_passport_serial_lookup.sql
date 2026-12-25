CREATE OR REPLACE FUNCTION public.lookup_passport(_serial text)
RETURNS TABLE(display_name text, trusted_tenant_score integer, verified_linkedin boolean, verified_income boolean, verified_past_contract boolean, verified_identity boolean, passport_expires_at timestamptz, is_expired boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT p.display_name,
 COALESCE(p.passport_score, p.trusted_tenant_score)::int,
 COALESCE(p.passport_social_verified, p.verified_linkedin, false),
 COALESCE(p.passport_income_verified, p.verified_income, false),
 COALESCE(p.passport_contract_valid, p.verified_past_contract, false),
 COALESCE(p.passport_name_verified, p.verified_identity, false),
 p.passport_expires_at,
 COALESCE(p.passport_expires_at < now(), TRUE)
 FROM public.profiles p
 WHERE p.passport_serial = _serial
 AND auth.uid() IS NOT NULL
 AND (p.id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
 LIMIT 1;
$function$;
COMMENT ON FUNCTION public.lookup_passport(text) IS 'Private serial lookup: owner/admin only. Consent-based recipients must use get_shared_passport_view for their specific chat or transaction.';