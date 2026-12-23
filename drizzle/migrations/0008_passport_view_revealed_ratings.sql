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
    -- Only revealed ratings: the passport must not disclose a rating early.
    SELECT round(avg((r.tenant_payments + r.tenant_cleanliness + r.tenant_neighbors + r.tenant_communication)::numeric / 4), 2) AS avg_overall,
           count(*)::int AS total
    FROM public.reviews r
    WHERE r.reviewee_id = _user_id AND r.kind = 'tenant' AND r.status = 'active'
      AND public.review_pair_revealed(r.contract_id)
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