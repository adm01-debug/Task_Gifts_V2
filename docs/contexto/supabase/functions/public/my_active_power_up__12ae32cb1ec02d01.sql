CREATE OR REPLACE FUNCTION public.my_active_power_up()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT to_jsonb(x)
    FROM (
      SELECT pu.slug, pu.name, pu.description, pu.icon, pu.color, pu.gradient,
             up.multiplier, pu.duration_minutes, up.expires_at,
             GREATEST(0, EXTRACT(EPOCH FROM (up.expires_at - now()))::integer) AS remaining_seconds
        FROM public.user_power_ups up
        JOIN public.power_ups pu ON pu.id = up.power_up_id
       WHERE up.user_id = auth.uid()
         AND up.expires_at > now()
       ORDER BY up.expires_at DESC
       LIMIT 1
    ) x;
$function$
