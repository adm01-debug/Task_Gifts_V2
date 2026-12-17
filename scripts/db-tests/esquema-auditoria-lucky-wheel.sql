-- Esquema minimo para provar a remocao de audit_lucky_wheel_prize():
-- a trigger function antiga criada como esta em producao, a nova do repositorio e
-- o trigger ja reapontado para a nova.
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;

create table public.lucky_wheel_prizes (
  id uuid primary key default gen_random_uuid(),
  name text,
  weight integer,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.lucky_wheel_prize_audit (
  prize_id uuid,
  operation text,
  changed_by uuid,
  before_data jsonb,
  after_data jsonb
);

create or replace function public.audit_lucky_wheel_prize()
returns trigger language plpgsql security definer
set search_path to 'public', 'extensions'
as $fn$
BEGIN
  INSERT INTO public.lucky_wheel_prize_audit(prize_id, operation, changed_by, before_data, after_data)
  VALUES (
    COALESCE(OLD.id, NEW.id),
    TG_OP,
    auth.uid(),
    CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE row_to_json(OLD)::jsonb END,
    CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE row_to_json(NEW)::jsonb END
  );
  RETURN COALESCE(NEW, OLD);
END;
$fn$;

create or replace function public.log_lucky_wheel_prize_change()
returns trigger language plpgsql security definer
set search_path to 'public'
as $fn$
DECLARE v_before jsonb := NULL; v_after jsonb := NULL;
BEGIN
  IF TG_OP <> 'INSERT' THEN v_before := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN v_after := to_jsonb(NEW); END IF;
  IF TG_OP = 'UPDATE' AND (v_before - 'updated_at') IS NOT DISTINCT FROM (v_after - 'updated_at') THEN RETURN NEW; END IF;
  INSERT INTO public.lucky_wheel_prize_audit (prize_id, operation, changed_by, before_data, after_data)
  VALUES (COALESCE(NEW.id, OLD.id), TG_OP, auth.uid(), v_before, v_after);
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$fn$;

create trigger lucky_wheel_prizes_audit
  after insert or update or delete on public.lucky_wheel_prizes
  for each row execute function public.log_lucky_wheel_prize_change();
