-- Resgatado de volume Docker orfao (esquema bc52c50e0ad5); NAO e migration.
-- Itens: TABLE:public_achievements_placeholder
-- Bancos de origem (exemplos): e2e988f44cf0/teste (+0)

CREATE TABLE public.public_achievements_placeholder (
    id integer
);
ALTER TABLE ONLY public.public_achievements_placeholder ALTER COLUMN id SET (pg_attver=26582480);
