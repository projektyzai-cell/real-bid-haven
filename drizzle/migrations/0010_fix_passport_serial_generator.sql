CREATE OR REPLACE FUNCTION public.gen_passport_serial()
 RETURNS text
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  SELECT 'SS-' || upper(substr(encode(extensions.gen_random_bytes(5),'hex'),1,8));
$function$;