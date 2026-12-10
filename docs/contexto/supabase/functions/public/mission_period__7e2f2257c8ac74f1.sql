CREATE OR REPLACE FUNCTION public.mission_period(p_cadence text)
 RETURNS TABLE(period_start date, period_end date)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case
           when p_cadence = 'daily' then (now() at time zone 'America/Sao_Paulo')::date
           when p_cadence = 'weekly' then date_trunc('week', (now() at time zone 'America/Sao_Paulo'))::date
           else date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date
         end,
         case
           when p_cadence = 'daily' then (now() at time zone 'America/Sao_Paulo')::date
           when p_cadence = 'weekly' then (date_trunc('week', (now() at time zone 'America/Sao_Paulo')) + interval '6 days')::date
           else (date_trunc('month', (now() at time zone 'America/Sao_Paulo')) + interval '1 month - 1 day')::date
         end;
$function$
