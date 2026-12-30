import { defineContract, z } from "./common.ts";

/**
 * Porta de numeros do Promo 360 (E338). O chamador e outro sistema, sem sessao
 * de usuario: a autenticacao e a chave de consumidor criada em
 * /admin/chaves-360, conferida pela RPC `indicadores_360_gifts`.
 */
const HoraDoContrato = z.string().min(1);

export const Indicadores360ItemSchema = z
  .object({
    indicador: z.string().min(1),
    versao: z.string().optional(),
    valor: z.number().nullable(),
    motivo: z.string().nullable().optional(),
  })
  .passthrough();

export const Indicadores360ResponseSchema = z.object({
  contrato_versao: z.literal("1"),
  fonte: z.literal("gifts"),
  gerado_em: HoraDoContrato,
  sinal_de_vida: HoraDoContrato,
  data_de_estreia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  itens: z.array(Indicadores360ItemSchema),
});

export const indicadores360Contract = defineContract({
  name: "indicadores-360",
  methods: ["GET", "POST"],
  // Chave do consumidor (Authorization: Bearer / ?chave= / { chave }), nao JWT de sessao.
  auth: "none",
  request: z.object({ chave: z.string().min(1).max(512).optional() }).passthrough(),
  query: z.object({ chave: z.string().min(1).max(512).optional() }),
  response: Indicadores360ResponseSchema,
  bodyRequired: false,
});
