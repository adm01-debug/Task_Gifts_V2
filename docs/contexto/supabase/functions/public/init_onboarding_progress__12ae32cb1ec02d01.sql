CREATE OR REPLACE FUNCTION public.init_onboarding_progress()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  return public.ensure_onboarding_progress(auth.uid());
end $function$
