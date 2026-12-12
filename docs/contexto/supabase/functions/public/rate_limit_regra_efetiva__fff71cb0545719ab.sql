CREATE OR REPLACE FUNCTION public.rate_limit_regra_efetiva(p_endpoint text)
 RETURNS TABLE(regra_id uuid, nome text, endpoint_pattern text, requests_per_minute integer, requests_per_hour integer, block_duration_minutes integer, is_active boolean, applies_to_authenticated boolean, applies_to_anonymous boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT r.id,
         r.name,
         r.endpoint_pattern,
         r.requests_per_minute,
         r.requests_per_hour,
         r.block_duration_minutes,
         r.is_active,
         r.applies_to_authenticated,
         r.applies_to_anonymous
  FROM public.rate_limit_rules r
  WHERE r.endpoint_pattern = p_endpoint
     OR (r.endpoint_pattern LIKE '%*%' AND p_endpoint LIKE replace(r.endpoint_pattern, '*', '%'))
  ORDER BY (r.endpoint_pattern = p_endpoint) DESC,
           length(replace(r.endpoint_pattern, '*', '')) DESC,
           r.created_at
  LIMIT 1;
$function$
