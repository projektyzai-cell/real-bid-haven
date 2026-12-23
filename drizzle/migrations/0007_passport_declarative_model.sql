ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS pets_kind text CHECK (pets_kind IS NULL OR pets_kind IN ('none','has')),
  ADD COLUMN IF NOT EXISTS pets_details text,
  ADD COLUMN IF NOT EXISTS smoking text CHECK (smoking IS NULL OR smoking IN ('non_smoker','outside_only')),
  ADD COLUMN IF NOT EXISTS household text CHECK (household IS NULL OR household IN ('single','couple','family','roommates')),
  ADD COLUMN IF NOT EXISTS work_mode text CHECK (work_mode IS NULL OR work_mode IN ('onsite','hybrid','remote')),
  ADD COLUMN IF NOT EXISTS income_source text CHECK (income_source IS NULL OR income_source IN ('uop','zlecenie','dzielo','dzialalnosc','rodzina')),
  ADD COLUMN IF NOT EXISTS linkedin_review_status text CHECK (linkedin_review_status IS NULL OR linkedin_review_status IN ('pending','approved','rejected')),
  ADD COLUMN IF NOT EXISTS facebook_review_status text CHECK (facebook_review_status IS NULL OR facebook_review_status IN ('pending','approved','rejected')),
  ADD COLUMN IF NOT EXISTS instagram_review_status text CHECK (instagram_review_status IS NULL OR instagram_review_status IN ('pending','approved','rejected'));

UPDATE public.profiles SET
  linkedin_review_status = CASE WHEN COALESCE(btrim(linkedin_url),'') = '' THEN NULL WHEN passport_linkedin_verified THEN 'approved' ELSE 'pending' END,
  facebook_review_status = CASE WHEN COALESCE(btrim(social_facebook_url),'') = '' THEN NULL WHEN passport_facebook_verified THEN 'approved' ELSE 'pending' END,
  instagram_review_status = CASE WHEN COALESCE(btrim(instagram_username),'') = '' THEN NULL WHEN passport_instagram_verified THEN 'approved' ELSE 'pending' END
WHERE passport_application_status IS NOT NULL;

COMMENT ON COLUMN public.profiles.pesel_hash IS 'DEPRECATED: the declarative passport no longer collects PESEL';
COMMENT ON COLUMN public.profiles.has_pesel IS 'DEPRECATED: the declarative passport no longer collects PESEL';
COMMENT ON COLUMN public.profiles.document_number_hash IS 'DEPRECATED: the declarative passport no longer collects identity documents';
COMMENT ON COLUMN public.profiles.document_country_code IS 'DEPRECATED: the declarative passport no longer collects identity documents';
COMMENT ON COLUMN public.profiles.identity_combo_hash IS 'DEPRECATED: the declarative passport no longer collects identity documents';
COMMENT ON COLUMN public.profiles.date_of_birth IS 'DEPRECATED: the declarative passport no longer collects the date of birth';
COMMENT ON COLUMN public.profiles.identity_doc_urls IS 'DEPRECATED: replaced by name_change_requests.document_path';
COMMENT ON COLUMN public.profiles.bank_statement_urls IS 'DEPRECATED: bank statements are no longer collected';
COMMENT ON COLUMN public.profiles.employment_contract_urls IS 'DEPRECATED: employment contracts are no longer collected';
COMMENT ON COLUMN public.profiles.monthly_income_net IS 'DEPRECATED: replaced by income_source';
COMMENT ON COLUMN public.profiles.student_status IS 'DEPRECATED: replaced by is_student + income_source';

ALTER TABLE public.trust_score_weights ADD COLUMN IF NOT EXISTS passport_weights jsonb;
COMMENT ON COLUMN public.trust_score_weights.passport_weights IS 'Weights and thresholds of the 100-point passport score; the numeric columns are DEPRECATED';

CREATE OR REPLACE FUNCTION public.protect_profile_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF public.writer_is_trusted() OR public.is_staff(auth.uid()) THEN
    RETURN NEW;
  END IF;
  NEW.verified_identity := OLD.verified_identity;
  NEW.verified_income := OLD.verified_income;
  NEW.verified_linkedin := OLD.verified_linkedin;
  NEW.verified_past_contract := OLD.verified_past_contract;
  NEW.verified_employer := OLD.verified_employer;
  NEW.verified_facebook := OLD.verified_facebook;
  NEW.verified_instagram := OLD.verified_instagram;
  NEW.trusted_tenant_score := OLD.trusted_tenant_score;
  NEW.passport_score := OLD.passport_score;
  NEW.passport_serial := OLD.passport_serial;
  NEW.passport_issued_at := OLD.passport_issued_at;
  NEW.passport_expires_at := OLD.passport_expires_at;
  NEW.passport_generated_at := OLD.passport_generated_at;
  NEW.passport_generated_by := OLD.passport_generated_by;
  NEW.passport_pdf_url := OLD.passport_pdf_url;
  NEW.passport_name_verified := OLD.passport_name_verified;
  NEW.passport_income_verified := OLD.passport_income_verified;
  NEW.passport_contract_valid := OLD.passport_contract_valid;
  NEW.passport_social_verified := OLD.passport_social_verified;
  NEW.passport_facebook_verified := OLD.passport_facebook_verified;
  NEW.passport_instagram_verified := OLD.passport_instagram_verified;
  NEW.passport_linkedin_verified := OLD.passport_linkedin_verified;
  NEW.passport_admin_notes := OLD.passport_admin_notes;
  NEW.passport_count := OLD.passport_count;
  NEW.staysafe_completed_rentals_count := OLD.staysafe_completed_rentals_count;
  NEW.has_completed_internal_staysafe_lease := OLD.has_completed_internal_staysafe_lease;
  NEW.identity_change_allowed := OLD.identity_change_allowed;
  NEW.concierge_subscription := OLD.concierge_subscription;
  NEW.concierge_subscription_until := OLD.concierge_subscription_until;
  NEW.serial_num := OLD.serial_num;
  NEW.data_anonymized := OLD.data_anonymized;
  NEW.pesel_hash := OLD.pesel_hash;
  NEW.document_number_hash := OLD.document_number_hash;
  NEW.identity_combo_hash := OLD.identity_combo_hash;
  NEW.document_country_code := OLD.document_country_code;
  IF NEW.passport_last_paid_at IS NOT NULL THEN
    NEW.passport_last_paid_at := OLD.passport_last_paid_at;
  END IF;

  -- Name and surname are locked once saved; a change goes through name_change_requests.
  IF COALESCE(btrim(OLD.first_name), '') <> '' AND COALESCE(btrim(OLD.last_name), '') <> '' THEN
    NEW.first_name := OLD.first_name;
    NEW.last_name := OLD.last_name;
  END IF;

  -- A changed social handle loses its approval and returns to the review queue.
  NEW.linkedin_review_status := OLD.linkedin_review_status;
  NEW.facebook_review_status := OLD.facebook_review_status;
  NEW.instagram_review_status := OLD.instagram_review_status;
  IF NEW.linkedin_url IS DISTINCT FROM OLD.linkedin_url THEN
    NEW.passport_linkedin_verified := false;
    NEW.linkedin_review_status := CASE WHEN COALESCE(btrim(NEW.linkedin_url), '') = '' THEN NULL ELSE 'pending' END;
  END IF;
  IF NEW.social_facebook_url IS DISTINCT FROM OLD.social_facebook_url THEN
    NEW.passport_facebook_verified := false;
    NEW.facebook_review_status := CASE WHEN COALESCE(btrim(NEW.social_facebook_url), '') = '' THEN NULL ELSE 'pending' END;
  END IF;
  IF NEW.instagram_username IS DISTINCT FROM OLD.instagram_username THEN
    NEW.passport_instagram_verified := false;
    NEW.instagram_review_status := CASE WHEN COALESCE(btrim(NEW.instagram_username), '') = '' THEN NULL ELSE 'pending' END;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TABLE public.name_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_first_name text NOT NULL,
  requested_last_name text NOT NULL,
  reason text,
  document_path text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX name_change_requests_user_idx ON public.name_change_requests (user_id, created_at DESC);
CREATE INDEX name_change_requests_status_idx ON public.name_change_requests (status, created_at);
GRANT SELECT ON public.name_change_requests TO authenticated;
GRANT ALL ON public.name_change_requests TO service_role;
ALTER TABLE public.name_change_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner and staff read name change requests" ON public.name_change_requests
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_staff((SELECT auth.uid()))));

CREATE OR REPLACE FUNCTION public.passport_view(_user_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH leases AS (
    SELECT lt.contract_start_date AS s, lt.contract_end_date AS e, lt.payment_delay_reported_at AS d,
           rl.city, lt.created_at
    FROM public.lease_transactions lt
    LEFT JOIN public.rental_listings rl ON rl.id = lt.listing_id
    WHERE lt.tenant_id = _user_id AND lt.state = 'completed'
  ), ext AS (
    SELECT city, references_available, date_from
    FROM public.lease_history_entries WHERE user_id = _user_id
  ), rating AS (
    SELECT avg_overall, total FROM public.user_review_summary(_user_id, 'tenant')
  ), places AS (
    SELECT btrim(city) AS city, min(ord) AS ord FROM (
      SELECT p.home_city AS city, 0 AS ord FROM public.profiles p WHERE p.id = _user_id
      UNION ALL SELECT city, 1 FROM leases
      UNION ALL SELECT city, 2 FROM ext
    ) c WHERE COALESCE(btrim(city), '') <> '' GROUP BY btrim(city)
  )
  SELECT jsonb_build_object(
    'user_id', p.id,
    'display_name', p.display_name,
    'first_name', p.first_name,
    'last_name', p.last_name,
    'avatar_url', p.avatar_url,
    'bio', p.personal_bio_pl,
    'serial', p.passport_serial,
    'status', p.passport_application_status,
    'issued_at', COALESCE(p.passport_issued_at, p.passport_generated_at),
    'expires_at', p.passport_expires_at,
    'score', COALESCE(p.passport_score, 0),
    'city', COALESCE(NULLIF(btrim(p.home_city), ''), NULLIF(btrim(p.passport_city), '')),
    'cities', COALESCE((SELECT jsonb_agg(city ORDER BY ord, city) FROM places), '[]'::jsonb),
    'completed_leases', (SELECT count(*) FROM leases),
    'avg_lease_days', (SELECT round(avg(e - s)) FROM leases WHERE s IS NOT NULL AND e IS NOT NULL AND e > s),
    'delay_reports', (SELECT count(*) FROM leases WHERE d IS NOT NULL),
    'avg_rating', (SELECT avg_overall FROM rating),
    'rating_count', COALESCE((SELECT total FROM rating), 0),
    'external_leases', (SELECT count(*) FROM ext),
    'external_with_references', (SELECT count(*) FROM ext WHERE references_available),
    'socials', jsonb_build_object(
      'linkedin', CASE WHEN COALESCE(btrim(p.linkedin_url), '') = '' THEN NULL ELSE COALESCE(p.linkedin_review_status, 'pending') END,
      'instagram', CASE WHEN COALESCE(btrim(p.instagram_username), '') = '' THEN NULL ELSE COALESCE(p.instagram_review_status, 'pending') END,
      'facebook', CASE WHEN COALESCE(btrim(p.social_facebook_url), '') = '' THEN NULL ELSE COALESCE(p.facebook_review_status, 'pending') END
    ),
    'declarations', jsonb_build_object(
      'occasional_lease', COALESCE(p.accepts_notarial_lease, false),
      'deposit', COALESCE(p.accepts_one_month_deposit, false),
      'insurance', COALESCE(p.has_tenant_insurance, false) OR COALESCE(p.willing_tenant_insurance, false),
      'guarantor', COALESCE(p.has_guarantor, false),
      'pets_kind', p.pets_kind,
      'pets_details', p.pets_details,
      'smoking', p.smoking,
      'household', p.household,
      'work_mode', p.work_mode,
      'student', COALESCE(p.is_student, false),
      'income_source', p.income_source
    )
  )
  FROM public.profiles p WHERE p.id = _user_id;
$function$;
REVOKE ALL ON FUNCTION public.passport_view(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.passport_view(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.get_my_passport_view()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.passport_view(auth.uid());
$function$;
REVOKE ALL ON FUNCTION public.get_my_passport_view() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_passport_view() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_passport_view_by_serial(_serial text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM public.profiles
   WHERE passport_serial = _serial AND passport_application_status = 'approved' LIMIT 1;
  IF v_id IS NULL THEN RETURN NULL; END IF;
  IF v_id <> auth.uid() AND NOT public.has_role(auth.uid(), 'admin') THEN RETURN NULL; END IF;
  RETURN public.passport_view(v_id) - 'first_name' - 'last_name';
END $function$;
REVOKE ALL ON FUNCTION public.get_passport_view_by_serial(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_passport_view_by_serial(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_shared_passport_view(_transaction_id uuid DEFAULT NULL, _chat_id uuid DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_tenant uuid; v_landlord uuid; v_shared timestamptz;
BEGIN
  IF _chat_id IS NOT NULL THEN
    SELECT tenant_id, landlord_id, tenant_passport_sent_at INTO v_tenant, v_landlord, v_shared
      FROM public.rental_chats WHERE id = _chat_id;
    IF v_tenant IS NULL THEN RAISE EXCEPTION 'Rozmowa nie istnieje'; END IF;
  ELSE
    SELECT tenant_id, landlord_id, passport_shared_at INTO v_tenant, v_landlord, v_shared
      FROM public.lease_transactions WHERE id = _transaction_id;
    IF v_tenant IS NULL THEN RAISE EXCEPTION 'Transakcja nie istnieje'; END IF;
  END IF;
  IF v_landlord IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Brak uprawnień'; END IF;
  IF v_shared IS NULL THEN RAISE EXCEPTION 'Paszport nie został udostępniony'; END IF;
  RETURN public.passport_view(v_tenant) - 'first_name' - 'last_name';
END $function$;
REVOKE ALL ON FUNCTION public.get_shared_passport_view(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shared_passport_view(uuid, uuid) TO authenticated, service_role;