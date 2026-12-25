/**
 * Tira segredo de URL antes de ela sair do navegador para o Sentry.
 *
 * O link de redefinicao de senha e' `/reset-password?token=<uuid>`
 * (`src/pages/ResetPassword.tsx:73`) e o retorno do e-mail de recuperacao traz
 * `access_token` no hash (`src/pages/ResetPassword.tsx:92`). Os dois entram em
 * `event.request.url` e nos breadcrumbs de navegacao: um erro qualquer nessa
 * tela manda o token de reset para o Sentry, e `reset_password_with_token` e'
 * executavel por `anon` — quem tiver acesso ao projeto do Sentry redefine a
 * senha do colaborador enquanto o token valer.
 *
 * Query e hash vao embora por inteiro. Nao da' para confiar numa lista de
 * nomes proibidos: basta um parametro novo com segredo para o vazamento
 * voltar. Caminho e origem bastam para saber em que tela o erro aconteceu.
 */
export function urlSemSegredo(valor: unknown): string | undefined {
  if (typeof valor !== "string" || valor.trim() === "") return undefined;
  const cru = valor.trim();

  try {
    // A base cobre URL relativa ("/reset-password?token=x"), que o construtor
    // sozinho recusa. O host sintetico nunca aparece no resultado relativo.
    const absoluta = /^[a-z][a-z0-9+.-]*:/i.test(cru);
    const url = new URL(cru, absoluta ? undefined : "https://placeholder.invalid");
    url.search = "";
    url.hash = "";
    return absoluta ? url.toString() : `${url.pathname}`;
  } catch {
    // Nao e' URL reconhecivel: devolve so' o que vem antes de "?" e "#", para
    // nunca deixar passar o que estava depois.
    return cru.split(/[?#]/)[0];
  }
}

/** Nomes de parametro que nunca devem chegar ao Sentry (defesa em camadas). */
export const PARAMETROS_SECRETOS = [
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "code",
  "email",
  "password",
] as const;

/**
 * Máscara de dado de pessoa e teto de volume (serviço externo).
 *
 * Decisão do dono em 25/12/2026: o monitoramento de erros usa o Sentry online
 * (organização `promobrindes`, dados na Europa). Regra da casa: nenhuma
 * informação de pessoa sai do sistema — só o erro técnico. Este módulo é a
 * última barreira antes do envio.
 *
 * Limite conhecido: a máscara reconhece FORMATO (e-mail, CPF, telefone, token,
 * valor de chave do Postgres). Nome de pessoa em texto livre não tem formato e
 * não é reconhecido — por isso mensagem de erro não deve carregar nome.
 * Número de 10 ou 11 dígitos é tratado como telefone/CPF mesmo quando é só um
 * código: errar para o lado de esconder é o comportamento desejado.
 */

const EXTENSOES = 'pdf|docx?|xlsx?|csv|jpe?g|png|webp|gif|heic|zip|xml|ofx|txt|mp4|pfx';

const PADROES: Array<[RegExp, string]> = [
  // Rótulo de elemento (`[aria-label="Ver perfil de Ana"]`): costuma levar nome.
  [/\[(?:aria-label|title|alt|name)="[\s\S]*?"\]/g, ''],
  // Link público: o trecho depois da rota é o próprio código de acesso.
  [/(\/(?:verificar)\/)[^/\s?#"'<>()]+/gi, '$1[codigo]'],
  // Linha inteira que o Postgres cita quando uma restrição falha.
  [/(Failing row contains )\([\s\S]*\)/g, '$1([valor])'],
  // Objeto do Storage: fica o bucket, sai o caminho do arquivo.
  [
    /(\/storage\/v1\/(?:object|render\/image)\/(?:(?:public|sign|authenticated|info|list|upload)\/)*[^/\s?#"'<>]+\/)[^\s?#"'<>]+/g,
    '$1[arquivo]',
  ],
  // Nome de arquivo solto (entre aspas, no fim de um caminho ou sozinho).
  [new RegExp(`(["'])[^"'/\\n]{1,200}\\.(?:${EXTENSOES})\\1`, 'gi'), '$1[arquivo]$1'],
  [new RegExp(`/[^/\\n"'?#]{1,200}\\.(?:${EXTENSOES})(?![\\w.])`, 'gi'), '/[arquivo]'],
  [new RegExp(`[^\\s/"'()=:]+\\.(?:${EXTENSOES})(?![\\w.])`, 'gi'), '[arquivo]'],
  // Token JWT (sessão do Supabase) — nunca pode sair.
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[token]'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'],
  // Detalhe de erro do Postgres: `Key (nome)=(Maria da Silva) already exists`.
  // O valor entre parênteses é dado de cadastro, qualquer que seja a coluna.
  [/\)=\([^)]{1,200}\)/g, ')=([valor])'],
  // CPF com ou sem pontuação.
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[cpf]'],
  // Telefone com o código do país colado no DDD (`+5511987654321`): o padrão
  // geral abaixo exige uma fronteira antes do DDD, que não existe neste formato.
  [/\+?\b55[\s.-]?\(?[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, '[telefone]'],
  // Telefone brasileiro: +55, DDD e 8 ou 9 dígitos.
  [/(?:\+?55\s?)?\(?\b[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, '[telefone]'],
];

/** Troca e-mail, CPF, telefone, token e valor de chave do Postgres por marcadores. */
export function mascararTexto(texto: string): string {
  let saida = texto;
  for (const [padrao, marcador] of PADROES) saida = saida.replace(padrao, marcador);
  return saida;
}

const PROFUNDIDADE_MAXIMA = 6;

/** Campos cujo valor é segredo, qualquer que seja o conteúdo. */
const CHAVE_SECRETA = /token|senha|password|passwd|secret|authorization|api_?key|cookie/i;
/** Campos que não saem: `user.*` além do id, Referer e rótulos de elemento. */
const CHAVE_DESCARTADA = /^user\.(?!id$)|(^|\.)(referr?er|aria-label|title|alt)$/i;

/** Objeto de erro capturado cru (PostgREST): só o código e a mensagem. */
function soCodigoEMensagem(valor: unknown): unknown {
  if (valor === null || typeof valor !== 'object') return valor;
  const { code, message } = valor as Record<string, unknown>;
  return { code, message };
}

/**
 * Aplica `limparTexto` em todo texto de um valor qualquer. Abaixo da
 * profundidade máxima o conteúdo é cortado em vez de sair sem máscara.
 */
export function mascararValor(valor: unknown, profundidade = 0): unknown {
  if (typeof valor === 'string') return limparTexto(valor);
  if (valor === null || typeof valor !== 'object') return valor;
  if (profundidade >= PROFUNDIDADE_MAXIMA) return '[cortado]';
  if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1));
  const saida: Record<string, unknown> = {};
  for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) {
    if (CHAVE_DESCARTADA.test(chave)) continue;
    if (CHAVE_SECRETA.test(chave)) saida[chave] = '[oculto]';
    else {
      const bruto = chave === '__serialized__' ? soCodigoEMensagem(item) : item;
      saida[chave] = mascararValor(bruto, profundidade + 1);
    }
  }
  return saida;
}

/**
 * Texto livre: máscara e, depois dela, corte da query de endereços citados no
 * meio da frase (cortada antes, um valor com espaço deixaria meio telefone).
 */
export function limparTexto(texto: string): string {
  return mascararTexto(texto).replace(
    /((?:https?:\/\/|\/)[^\s?#"'<>]*)[?#][^\s"'<>)]*/g,
    '$1',
  );
}

/** Atributos de span que carregam só a query string ou o fragmento. */
const ATRIBUTOS_DESCARTADOS = /(^|\.)(query|fragment)$/;

/**
 * Limpa um span de desempenho antes do envio. Spans não passam pelo
 * `beforeSend` dos erros, então precisam de limpeza própria.
 */
export function limparSpan<T extends { name?: unknown; attributes?: Record<string, unknown> }>(
  span: T,
): T {
  if (typeof span.name === 'string') span.name = limparTexto(span.name);
  if (span.attributes) {
    const atributos = mascararValor(span.attributes) as Record<string, unknown>;
    for (const chave of Object.keys(atributos)) {
      if (ATRIBUTOS_DESCARTADOS.test(chave)) delete atributos[chave];
    }
    span.attributes = atributos as T['attributes'];
  }
  return span;
}

/**
 * Teto de eventos enviados por aba.
 *
 * O plano gratuito do Sentry aceita 5.000 erros por mês somando TODOS os
 * sistemas e não tem limite de taxa por projeto (isso é do plano Business).
 * Sem este teto, uma tela em laço de erro gastaria a cota do mês em minutos.
 *
 * - O MESMO erro sai no máximo `tetoRepeticao` vezes enquanto a aba estiver
 *   aberta (não zera: laço de erro não volta a gastar cota).
 * - Erros DIFERENTES saem no máximo `tetoTotal` vezes por janela; a janela zera
 *   para que uma aba aberta o dia inteiro continue relatando erro novo.
 */
export const TETO_EVENTOS_POR_JANELA = 20;
export const TETO_REPETICAO_POR_ABA = 2;
export const JANELA_DO_TETO_MS = 60 * 60 * 1000;
/** Limite de assinaturas lembradas; acima disso a aba para de enviar. */
const MAXIMO_DE_ASSINATURAS = 500;

export function criarTetoPorSessao(
  tetoTotal = TETO_EVENTOS_POR_JANELA,
  tetoRepeticao = TETO_REPETICAO_POR_ABA,
  janelaMs = JANELA_DO_TETO_MS,
  agora: () => number = Date.now,
): (assinatura: string) => boolean {
  let inicioDaJanela = agora();
  let enviadosNaJanela = 0;
  const repeticoes = new Map<string, number>();
  return (assinatura: string): boolean => {
    const instante = agora();
    if (instante - inicioDaJanela >= janelaMs) {
      inicioDaJanela = instante;
      enviadosNaJanela = 0;
    }
    if (enviadosNaJanela >= tetoTotal) return false;
    const vezes = repeticoes.get(assinatura) ?? 0;
    if (vezes >= tetoRepeticao) return false;
    if (vezes === 0 && repeticoes.size >= MAXIMO_DE_ASSINATURAS) return false;
    repeticoes.set(assinatura, vezes + 1);
    enviadosNaJanela += 1;
    return true;
  };
}
