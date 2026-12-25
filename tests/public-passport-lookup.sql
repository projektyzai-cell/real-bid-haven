-- Regression assertions: execute with migration privileges; no data changes.
DO $test$
DECLARE owner_id uuid; serial text; stranger uuid := gen_random_uuid();
 admin_id uuid; txn_id uuid; recipient uuid; found integer;
BEGIN
 SELECT id, passport_serial INTO owner_id, serial FROM public.profiles WHERE passport_serial IS NOT NULL LIMIT 1;
 IF owner_id IS NULL THEN RAISE EXCEPTION 'Test requires an issued passport'; END IF;
 SELECT user_id INTO admin_id FROM public.user_roles WHERE role='admin' LIMIT 1;
 SELECT id, landlord_id INTO txn_id, recipient FROM public.lease_transactions WHERE passport_shared_at IS NOT NULL LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub', '', true);
 EXECUTE 'SET LOCAL ROLE anon';
 SELECT count(*) INTO found FROM public.lookup_passport(serial);
 IF found <> 0 THEN RAISE EXCEPTION 'Anonymous lookup exposes a passport'; END IF;
 SELECT count(*) INTO found FROM public.lookup_passport('SS-NOTREAL1');
 IF found <> 0 THEN RAISE EXCEPTION 'Missing serial lookup differs from private lookup'; END IF;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub', stranger::text, true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO found FROM public.lookup_passport(serial);
 IF found <> 0 THEN RAISE EXCEPTION 'Unrelated signed-in user sees a passport'; END IF;
 IF public.get_passport_view_by_serial(serial) IS NOT NULL THEN RAISE EXCEPTION 'Direct link exposes private passport'; END IF;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO found FROM public.lookup_passport(serial);
 IF found <> 1 THEN RAISE EXCEPTION 'Owner lost passport access'; END IF;
 EXECUTE 'RESET ROLE';
 IF admin_id IS NOT NULL THEN
  PERFORM set_config('request.jwt.claim.sub', admin_id::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO found FROM public.lookup_passport(serial);
  IF found <> 1 THEN RAISE EXCEPTION 'Admin lost passport access'; END IF;
  EXECUTE 'RESET ROLE';
 END IF;
 IF txn_id IS NOT NULL THEN
  PERFORM set_config('request.jwt.claim.sub', recipient::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  IF public.get_shared_passport_view(txn_id) IS NULL THEN RAISE EXCEPTION 'Consenting recipient lost access'; END IF;
  EXECUTE 'RESET ROLE';
 END IF;
 PERFORM set_config('request.jwt.claim.sub', '', true);
END $test$;
