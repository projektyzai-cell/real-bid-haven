-- Run with a privileged database connection; never changes listing data.
BEGIN;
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
ROLLBACK;
