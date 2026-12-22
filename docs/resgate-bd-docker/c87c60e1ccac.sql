-- Resgatado de volume Docker orfao (esquema c87c60e1ccac); NAO e migration.
-- Itens: FUNCTION:dev_uid
-- Bancos de origem (exemplos): 1b50054fd378/postgres (+0)

CREATE FUNCTION public.dev_uid(u text) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u::uuid)::text, false);
END; $$;
