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

  -- The application state changes only through the server-side application.
  NEW.passport_application_status := OLD.passport_application_status;
  NEW.passport_renewal_requested := OLD.passport_renewal_requested;

  -- Name and surname are locked once saved; a change goes through name_change_requests.
  IF COALESCE(btrim(OLD.first_name), '') <> '' AND COALESCE(btrim(OLD.last_name), '') <> '' THEN
    NEW.first_name := OLD.first_name;
    NEW.last_name := OLD.last_name;
  END IF;

  -- The content of an issued passport changes only through a new (paid) application.
  IF OLD.passport_application_status = 'approved' AND OLD.passport_serial IS NOT NULL THEN
    NEW.home_city := OLD.home_city;
    NEW.passport_city := OLD.passport_city;
    NEW.personal_bio_pl := OLD.personal_bio_pl;
    NEW.avatar_url := OLD.avatar_url;
    NEW.linkedin_url := OLD.linkedin_url;
    NEW.social_facebook_url := OLD.social_facebook_url;
    NEW.instagram_username := OLD.instagram_username;
    NEW.accepts_notarial_lease := OLD.accepts_notarial_lease;
    NEW.accepts_one_month_deposit := OLD.accepts_one_month_deposit;
    NEW.has_tenant_insurance := OLD.has_tenant_insurance;
    NEW.willing_tenant_insurance := OLD.willing_tenant_insurance;
    NEW.has_guarantor := OLD.has_guarantor;
    NEW.pets_kind := OLD.pets_kind;
    NEW.pets_details := OLD.pets_details;
    NEW.smoking := OLD.smoking;
    NEW.household := OLD.household;
    NEW.work_mode := OLD.work_mode;
    NEW.is_student := OLD.is_student;
    NEW.income_source := OLD.income_source;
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

CREATE OR REPLACE FUNCTION public.protect_lease_history_of_issued_passport()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_user uuid; v_locked boolean;
BEGIN
  IF public.writer_is_trusted() THEN RETURN COALESCE(NEW, OLD); END IF;
  v_user := COALESCE(NEW.user_id, OLD.user_id);
  SELECT p.passport_application_status = 'approved' AND p.passport_serial IS NOT NULL
         AND NOT (COALESCE(p.passport_renewal_requested, false)
                  AND p.passport_last_paid_at IS NOT NULL
                  AND p.passport_last_paid_at > now() - interval '7 days')
    INTO v_locked FROM public.profiles p WHERE p.id = v_user;
  IF COALESCE(v_locked, false) THEN
    RAISE EXCEPTION 'Paszport jest wydany. Najmy poza portalem zmienisz po opłaceniu wniosku o nowy paszport.';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $function$;
REVOKE ALL ON FUNCTION public.protect_lease_history_of_issued_passport() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS protect_lease_history_of_issued_passport ON public.lease_history_entries;
CREATE TRIGGER protect_lease_history_of_issued_passport
  BEFORE INSERT OR UPDATE OR DELETE ON public.lease_history_entries
  FOR EACH ROW EXECUTE FUNCTION public.protect_lease_history_of_issued_passport();

CREATE OR REPLACE FUNCTION public.get_shared_passport(_transaction_id uuid)
 RETURNS TABLE(display_name text, avatar_url text, passport_serial text, passport_issued_at timestamp with time zone, passport_expires_at timestamp with time zone, passport_score integer, passport_name_verified boolean, passport_income_verified boolean, passport_contract_valid boolean, passport_social_verified boolean, linkedin_url text, social_facebook_url text, instagram_username text, passport_city text, home_city text, accepts_notarial_lease boolean, has_tenant_insurance boolean, willing_tenant_insurance boolean, personal_bio_pl text, lease_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_txn RECORD;
BEGIN
  SELECT * INTO v_txn FROM public.lease_transactions WHERE id = _transaction_id;
  IF v_txn IS NULL THEN RAISE EXCEPTION 'Transakcja nie istnieje'; END IF;
  IF v_txn.landlord_id <> auth.uid() THEN RAISE EXCEPTION 'Brak uprawnień'; END IF;
  IF v_txn.passport_shared_at IS NULL THEN RAISE EXCEPTION 'Paszport nie został udostępniony'; END IF;

  -- DEPRECATED: replaced by get_shared_passport_view. Social handles are staff-only and no longer returned.
  RETURN QUERY
  SELECT
    p.display_name, p.avatar_url, p.passport_serial,
    p.passport_issued_at, p.passport_expires_at,
    COALESCE(p.passport_score, 0)::int,
    COALESCE(p.passport_name_verified, false),
    COALESCE(p.passport_income_verified, false),
    COALESCE(p.passport_contract_valid, false),
    COALESCE(p.passport_social_verified, false),
    NULL::text, NULL::text, NULL::text,
    p.passport_city, p.home_city,
    COALESCE(p.accepts_notarial_lease, false),
    COALESCE(p.has_tenant_insurance, false),
    COALESCE(p.willing_tenant_insurance, false),
    p.personal_bio_pl,
    COALESCE((SELECT COUNT(*)::int FROM public.lease_history_entries WHERE user_id = v_txn.tenant_id), 0)
  FROM public.profiles p WHERE p.id = v_txn.tenant_id;
END $function$;

CREATE OR REPLACE FUNCTION public.get_shared_passport_by_chat(_chat_id uuid)
 RETURNS TABLE(display_name text, avatar_url text, passport_serial text, passport_issued_at timestamp with time zone, passport_expires_at timestamp with time zone, passport_score integer, passport_name_verified boolean, passport_income_verified boolean, passport_contract_valid boolean, passport_social_verified boolean, linkedin_url text, social_facebook_url text, instagram_username text, passport_city text, home_city text, accepts_notarial_lease boolean, has_tenant_insurance boolean, willing_tenant_insurance boolean, personal_bio_pl text, lease_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_chat RECORD;
BEGIN
  SELECT id, tenant_id, landlord_id, tenant_passport_sent_at
    INTO v_chat FROM public.rental_chats WHERE id = _chat_id;
  IF v_chat IS NULL THEN RAISE EXCEPTION 'Rozmowa nie istnieje'; END IF;
  IF v_chat.landlord_id <> auth.uid() THEN RAISE EXCEPTION 'Brak uprawnień'; END IF;
  IF v_chat.tenant_passport_sent_at IS NULL THEN RAISE EXCEPTION 'Paszport nie został udostępniony'; END IF;

  -- DEPRECATED: replaced by get_shared_passport_view. Social handles are staff-only and no longer returned.
  RETURN QUERY
  SELECT
    p.display_name, p.avatar_url, p.passport_serial,
    p.passport_issued_at, p.passport_expires_at,
    COALESCE(p.passport_score, 0)::int,
    COALESCE(p.passport_name_verified, false),
    COALESCE(p.passport_income_verified, false),
    COALESCE(p.passport_contract_valid, false),
    COALESCE(p.passport_social_verified, false),
    NULL::text, NULL::text, NULL::text,
    p.passport_city, p.home_city,
    COALESCE(p.accepts_notarial_lease, false),
    COALESCE(p.has_tenant_insurance, false),
    COALESCE(p.willing_tenant_insurance, false),
    p.personal_bio_pl,
    COALESCE((SELECT COUNT(*)::int FROM public.lease_history_entries WHERE user_id = v_chat.tenant_id), 0)
  FROM public.profiles p WHERE p.id = v_chat.tenant_id;
END $function$;