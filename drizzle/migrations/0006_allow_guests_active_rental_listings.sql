DROP POLICY rl_select_public_promoted ON public.rental_listings;
CREATE POLICY rl_select_public_active ON public.rental_listings FOR SELECT TO anon, authenticated USING (status = 'active' AND expires_at > now());
GRANT SELECT ON public.rental_listings TO anon;
SELECT set_config('staysafe.expected_guest_listings', (SELECT count(*)::text FROM public.rental_listings WHERE status = 'active' AND expires_at > now()), true);
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.rental_listings) <> current_setting('staysafe.expected_guest_listings')::bigint THEN
  RAISE EXCEPTION 'Guest listing visibility does not match active unexpired listings';
 END IF;
 IF EXISTS (SELECT 1 FROM public.rental_listings WHERE status <> 'active' OR expires_at <= now()) THEN
  RAISE EXCEPTION 'Guest can read inactive or expired listings';
 END IF;
END $$;
RESET ROLE;