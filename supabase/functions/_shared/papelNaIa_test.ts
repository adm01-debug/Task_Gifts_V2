// Geracao de conteudo por IA gasta credito pago: so admin e gestor podem chamar.
// A trava de `generate-quiz-questions` ja se perdeu uma vez (commit empurrado depois
// do merge da PR 737); este teste impede que ela, ou as irmas, sumam de novo.
import { assert, assertStringIncludes } from "https://deno.land/std@0.168.0/testing/asserts.ts";

for (const nome of ["ai-course-builder", "generate-quiz-questions", "send-campaign-push"]) {
  Deno.test(`${nome} recusa quem nao e admin nem gestor antes de ler o corpo`, async () => {
    const fonte = (await Deno.readTextFile(new URL(`../${nome}/index.ts`, import.meta.url))).replaceAll("'", '"');
    const trava = fonte.indexOf('if (!userRoles.includes("admin") && !userRoles.includes("manager"))');
    assert(trava > 0, "trava de papel ausente");
    assertStringIncludes(fonte.slice(trava, trava + 400), "403");
    assert(trava < fonte.indexOf("await parseJsonBody("), "a trava precisa vir antes do corpo");
  });
}
