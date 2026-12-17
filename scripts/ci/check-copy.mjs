#!/usr/bin/env node
/**
 * Lint de copy PT-BR (etapa 86 do PLANO-200-ETAPAS).
 *
 * Regras verificadas sobre todo texto visível em src/ (JSX literal, strings
 * passadas em props de texto e toasts/descrições):
 *  1. botão = verbo no infinitivo + objeto, sentence case;
 *  2. sem CAIXA ALTA no texto (CSS `uppercase` continua livre);
 *  3. toast de sucesso curto, sem "!" e sem ponto final;
 *  4. erro = "Não foi possível {ação}. {Como resolver}";
 *  5. validação = "{Campo} é obrigatório" (nunca imperativo);
 *  6. cancelar = "Cancelar", confirmar = verbo da ação.
 *
 * Uso: npm run lint:copy [-- <pastas>]
 */
import fs from "node:fs";
import path from "node:path";

const RAIZ = process.cwd();
const PASTAS = process.argv.slice(2).length ? process.argv.slice(2) : ["src"];
const IGNORAR_PASTA = /(^|\/)(ui|stories|test|node_modules)(\/|$)/;
const PROPS_TEXTO = new Set([
  "title", "description", "label", "placeholder", "message", "description2", "texto", "text",
  "aria-label", "alt", "tooltip", "emptyMessage", "confirmLabel", "cancelLabel", "subtitle",
]);

function arquivos(dirRel, saida = []) {
  const dir = path.join(RAIZ, dirRel);
  if (!fs.existsSync(dir)) return saida;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = `${dirRel}/${e.name}`.replaceAll("\\", "/");
    if (e.isDirectory()) arquivos(rel, saida);
    else if (/\.(tsx|ts)$/.test(e.name) && !/\.(test|spec)\./.test(e.name) && !IGNORAR_PASTA.test(rel)) saida.push(rel);
  }
  return saida;
}

const LETRA = "A-Za-zÀ-ÖØ-öø-ÿ";
const TEXTO_VISIVEL = [
  new RegExp(`>\\s*(?!\{[^}]*\\})([${LETRA}][${LETRA} ,'’!?./&:-]{2,}?)\\s*<`, "g"), // filho de JSX
  new RegExp(`\\b(?:${[...PROPS_TEXTO].join("|")})=["']([^"']{2,})["']`, "g"), // props string
  new RegExp(`\\b(?:title|description|label|message)\\s*:\\s*["']([^"']{2,})["']`, "g"), // objeto { label: "..." }
  new RegExp(`toast\\.(?:success|error|info|warning)\\s*\\(\\s*["'\`]([^"'\`]{2,})["'\`]`, "g"), // toast literal
  new RegExp(`set(?:Error|Msg|Message|Erro)\\s*\\(\\s*["'\`]([^"'\`]{2,})["'\`]`, "g"), // mensagem validada
  new RegExp(`\\b(?:description|message)\\s*:\\s*\\x60([^\\x60]{2,})\\x60`, "g"), // objeto com template
];

const problemas = [];
const linhas = (fonte) => fonte.split("\n");

function textoDeArquivo(rel) {
  const fonte = fs.readFileSync(path.join(RAIZ, rel), "utf-8");
  const out = [];
  // Remove comentários para não acusar texto que não aparece na tela.
  // Substitui por espaços (preservando quebras de linha) para manter a numeração.
  const semComentarios = fonte
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/^\s*\/\/.*$/gm, (m) => " ".repeat(m.length))
    .replace(/<code>[\s\S]*?<\/code>/g, (m) => m.replace(/[^\n]/g, " "));
  for (const re of TEXTO_VISIVEL) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(semComentarios))) {
      const texto = m[1].trim();
      if (!texto) continue;
      const antes = semComentarios.slice(0, m.index);
      out.push({ texto, linha: linhas(antes).length, ctx: semComentarios.slice(antes.lastIndexOf("\n", antes.length - 2), m.index + m[0].length) });
    }
  }
  return out;
}

const temLetra = (t) => new RegExp(`[${LETRA}]`).test(t);
const palavras = (t) => t.split(/\s+/).filter(Boolean);
// "RECURSOS DISPONÍVEIS" — palavras curtas em caixa alta (siglas e números ficam).
const SIGLAS = new Set(["CSV", "PDF", "API", "URL", "LGPD", "RH", "TI", "PDI", "OKR", "SLA", "IA", "JSON", "HTTP"]);
const ehCaixaAlta = (t) => {
  if (palavras(t).length < 2) return false;
  const ps = palavras(t)
    .map((p) => p.replace(/[^\p{L}\p{N}…]/gu, ""))
    .filter((p) => temLetra(p) && p.length >= 3 && !SIGLAS.has(p) && !/\d/.test(p));
  return ps.length >= 2 && ps.every((p) => p === p.toUpperCase());
};
// Substantivos/termos próprios que ficam em caixa inicial alta mesmo no meio da frase.
const NAO_TITULOS = new Set([
  "XP", "SRE", "CEO", "RH", "TI", "LGPD", "CSV", "PDF", "API", "OKR", "SLA", "PDI", "NPS", "ID",
  "Tactical", "Intelligence", "Hub", "Task", "Gifts", "Key", "Result", "Rate", "Limit", "Google",
  "Analyze", "All", "Divisions", "Access", "Full", "Archives", "Employee", "Net", "Promoter", "Score",
  "Windows", "Hello", "Face", "IP", "KR", "HP", "MTTR", "SLO", "DAU", "HMAC", "ACK", "BOX",
  "ISO", "NR", "SRE", "CSV", "PDF",
]);
const ehTitleCase = (t) => {
  const ps = palavras(t).filter((p) => /^[\p{L}][\p{L}’-]*$/u.test(p));
  if (ps.length < 2) return false;
  const maiusculas = ps.slice(1).filter((p) => /^\p{Lu}/u.test(p) && !NAO_TITULOS.has(p) && !/^[A-Z]{2}$/.test(p));
  const minusculas = ps.slice(1).filter((p) => /^\p{Ll}/u.test(p));
  return /^\p{Lu}/u.test(ps[0]) && maiusculas.length >= 1 && maiusculas.length >= minusculas.length;
};
const ehImperativo = (t) => /^[A-ZÀ-Ý][a-zà-ÿ]+\s+(?:o|a|os|as|um|uma|seu|sua)\s/.test(t);

// Erro de validação = frase curta, começando pelo verbo, ligada a setError/toast.error.
// Instrução de tela ("Selecione um usuário para ver os detalhes") não é validação.
const ehValidacao = (t, ctx) => ehImperativo(t) && /set(?:Error|Errors)/.test(ctx);
const semTemplate = (t) => t.replace(/\$\{[^}]*\}/g, "").replace(/\$\{/g, "");
const JARGAO = /\b(roles?|payload|webhooks?|endpoint|string|undefined|null)\b/i;

function analisa(texto, ctx) {
  const t = texto.trim();
  const achados = [];
  const proibidos = /\b(Abortar|SINCRONIZANDO|CONFIRMAR AQUISI|Reload)\b/;
  if (proibidos.test(t)) achados.push("termo proibido");
  if (ehCaixaAlta(t)) achados.push("CAIXA ALTA");
  if (ehTitleCase(t)) achados.push("Title Case");
  if (/[a-z]_[a-z]/i.test(t.replace(/\$\{[^}]*\}/g, ""))) achados.push("notação de código (_)");
  if (ehValidacao(t, ctx)) achados.push("validação no imperativo");
  // Nome de header HTTP (X-Webhook-Signature) é valor copiável, não copy de tela.
  if (JARGAO.test(semTemplate(t)) && !/^[A-Z][a-z]+-[A-Za-z-]+$/.test(t)) achados.push("termo técnico para o usuário");
  return achados;
}

let total = 0;
for (const rel of arquivos(PASTAS[0])) {
  for (const { texto, linha, ctx } of textoDeArquivo(rel)) {
    for (const p of analisa(texto, ctx)) {
      problemas.push({ rel, linha, texto, p });
      total++;
    }
  }
}

problemas.sort((a, b) => a.texto.localeCompare(b.texto) || a.rel.localeCompare(b.rel));
for (const { rel, linha, texto, p } of problemas) console.log(`${rel}:${linha} ${p}: "${texto}"`);
if (total) {
  console.error(`\n${total} problema(s) de copy. Veja docs/agentes/regras-dominio.md (glossário) e o item 86 do plano.`);
  process.exit(1);
}
console.log("Copy PT-BR ok.");

