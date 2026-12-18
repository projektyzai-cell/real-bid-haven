-- Database regression assertions executed successfully in migration 0005.
-- Uses existing IDs without changing users or profile rows.
DO $test$
DECLARE owner_id uuid; admin_id uuid; total_profiles integer; found integer;
BEGIN
 SELECT id INTO owner_id FROM public.profiles_public ORDER BY id LIMIT 1;
 SELECT user_id INTO admin_id FROM public.user_roles WHERE role='admin' LIMIT 1;
 SELECT count(*) INTO total_profiles FROM public.profiles_public;
 IF owner_id IS NOT NULL THEN
  PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO found FROM public.profiles_public WHERE id=owner_id;
  IF found <> 1 THEN RAISE EXCEPTION 'Owner cannot read own passport profile'; END IF;
  EXECUTE 'RESET ROLE';
 END IF;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO found FROM public.profiles_public;
 IF found <> 0 THEN RAISE EXCEPTION 'Unrelated user can read private passport profiles'; END IF;
 SELECT count(*) INTO found FROM public.profile_directory;
 IF found <> total_profiles THEN RAISE EXCEPTION 'Basic profile labels unavailable'; END IF;
 EXECUTE 'RESET ROLE';
 IF admin_id IS NOT NULL THEN
  PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO found FROM public.profiles_public;
  IF found <> total_profiles THEN RAISE EXCEPTION 'Admin cannot read passport profiles'; END IF;
  EXECUTE 'RESET ROLE';
 END IF;
 PERFORM set_config('request.jwt.claim.sub','',true);
END $test$;