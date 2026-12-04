#!/usr/bin/env node
/**
 * Botão sem nome acessível (WCAG 2.2 SC 4.1.2).
 *
 * O eslint-plugin-jsx-a11y não declara suporte ao ESLint 10 que este repo usa,
 * então a regra equivalente (`control-has-associated-label`) vive aqui. Usa o
 * parser do TypeScript (mesmo AST do compilador) para achar <Button> cujo
 * conteúdo é só ícone e que não traz aria-label, aria-labelledby nem title.
 * Corrija com <IconButton label="..."> ou com aria-label no próprio botão.
 *
 * Uso: npm run lint:a11y [-- <pastas>]
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const RAIZ = process.cwd();
const PASTAS = process.argv.slice(2).length ? process.argv.slice(2) : ["src"];
const INCLUI_JA = new Set(["aria-label", "aria-labelledby", "title"]);

function arquivos(dirRel, saida = []) {
  const dir = path.join(RAIZ, dirRel);
  if (!fs.existsSync(dir)) return saida;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = path.join(dirRel, e.name).replaceAll("\\", "/");
    if (e.isDirectory()) arquivos(rel, saida);
    else if (/\.tsx$/.test(e.name)) saida.push(rel);
  }
  return saida;
}

/** Texto que o leitor de tela anunciaria vindo das props ou dos filhos. */
function temTexto(no) {
  if (ts.isJsxText(no)) return no.text.replace(/\s+/g, " ").trim().length > 0;
  if (ts.isJsxExpression(no)) {
    const expr = no.expression;
    if (!expr) return false;
    if (ts.isStringLiteralLike(expr)) return expr.text.trim().length > 0;
    return true;
  }
  if (ts.isJsxElement(no)) return temTextoDeElemento(no.openingElement, no.children);
  if (ts.isJsxSelfClosingElement(no)) {
    return no.attributes.properties.some((a) => ts.isJsxAttribute(a) && a.name.text === "aria-label");
  }
  return false;
}

function temTextoDeElemento(abertura, filhos) {
  const temLabel = abertura.attributes.properties.some(
    (a) => ts.isJsxAttribute(a) && (a.name.text === "aria-label" || a.name.text === "alt" || a.name.text === "title"),
  );
  if (temLabel) return true;
  return filhos.some(temTexto);
}

function temAtributo(abertura, nomes) {
  return abertura.attributes.properties.some((a) => ts.isJsxAttribute(a) && a.name.text && nomes.has(a.name.text));
}

const problemas = [];
for (const rel of PASTAS.flatMap((p) => arquivos(p))) {
  const fonte = fs.readFileSync(path.join(RAIZ, rel), "utf-8");
  const sf = ts.createSourceFile(rel, fonte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visitar = (no) => {
    if (ts.isJsxElement(no) || ts.isJsxSelfClosingElement(no)) {
      const abertura = ts.isJsxElement(no) ? no.openingElement : no;
      const tag = abertura.tagName.getText(sf);
      // asChild delega para o filho (Link etc.), que carrega o próprio texto.
      const asChild = abertura.attributes.properties.some(
        (a) => ts.isJsxAttribute(a) && a.name.text === "asChild",
      );
      if (tag === "Button" && !asChild && !temAtributo(abertura, INCLUI_JA)) {
        const filhos = ts.isJsxElement(no) ? no.children : [];
        const acessivel = filhos.some(
          (f) =>
            (ts.isJsxElement(f) || ts.isJsxSelfClosingElement(f)) &&
            /className="[^"]*\bsr-only\b/.test(f.getText(sf)),
        );
        if (!acessivel && (filhos.length === 0 || !filhos.some(temTexto))) {
          const { line } = sf.getLineAndCharacterOfPosition(abertura.getStart(sf));
          problemas.push(`${rel}:${line + 1} botão só de ícone sem aria-label/title — use <IconButton label="…">`);
        }
      }
    }
    ts.forEachChild(no, visitar);
  };
  visitar(sf);
}

if (problemas.length) {
  console.error(problemas.join("\n"));
  console.error(`\n${problemas.length} botão(ões) sem nome acessível.`);
  process.exit(1);
}
console.log("a11y: nenhum botão só de ícone sem nome acessível.");
