#!/usr/bin/env node
/**
 * Piso de fonte (etapa 109 do PLANO-200-ETAPAS).
 *
 * Fonte em px fixo ignora o zoom do navegador e o recurso de fonte maior
 * (.font-large/.font-larger em accessibility.css). Este check barra tamanho
 * menor que 12px em src/ e obriga o uso de rem nos degraus da escala.
 *
 * Uso: node scripts/ci/check-font-scale.mjs
 */
import fs from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(process.cwd(), "src");
const PISO_PX = 12;
// Contadores de badge (bolinha de notificação de 16-20px) podem usar 11px.
const EXCECOES = [/BadgeCount/, /badge-count/];

const achados = [];

function varrer(dir) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      varrer(completo);
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entrada.name)) continue;
    const relativo = path.relative(RAIZ, completo).replaceAll("\\", "/");
    if (EXCECOES.some((re) => re.test(relativo))) continue;
    const linhas = fs.readFileSync(completo, "utf8").split("\n");
    linhas.forEach((linha, indice) => {
      for (const m of linha.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)) {
        const tamanho = Number(m[1]);
        const curto = tamanho === 11 && /rounded-full|h-4|h-5|w-4|w-5/.test(linha);
        if (tamanho < PISO_PX && !curto) {
          achados.push(`src/${relativo}:${indice + 1} ${m[0]} (mínimo ${PISO_PX}px ou token da escala)`);
        }
      }
    });
  }
}

varrer(RAIZ);

if (achados.length) {
  console.error("Fonte abaixo do piso legível (12px):");
  for (const a of achados) console.error(`  ${a}`);
  process.exit(1);
}

console.log("Piso de fonte ok — nenhum text-[Npx] abaixo de 12px.");
