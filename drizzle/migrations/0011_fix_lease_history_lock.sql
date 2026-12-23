CREATE OR REPLACE FUNCTION public.protect_lease_history_of_issued_passport()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_user uuid; v_locked boolean;
BEGIN
  -- Inside a SECURITY DEFINER function current_user is the owner, so the caller is read from the session role.
  IF COALESCE(current_setting('role', true), '') NOT IN ('anon', 'authenticated') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN v_user := OLD.user_id; ELSE v_user := NEW.user_id; END IF;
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