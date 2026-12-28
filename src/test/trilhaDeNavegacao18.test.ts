import { describe, it, expect } from "vitest";
import { routeManifest } from "@/lib/routes";

/** Toda tela interna de admin declara a trilha que aparece acima do titulo. */
const EXIGEM_TRILHA = [
  "/admin/burn-rate",
  "/admin/error-budget",
  "/admin/incident-metrics",
  "/admin/postmortems",
  "/admin/reliability",
  "/admin/security-digests",
  "/admin/security-runbook",
  "/admin/runbook/:type",
  "/admin/executive-report",
  "/admin/telemetria",
  "/admin/webhooks",
  "/admin/webhooks/new",
  "/admin/webhooks/executive",
  "/admin/webhooks/:id",
  "/admin/saude-navegacao",
  "/audit",
  "/admin/api-keys",
  "/admin/permissions",
];

describe("trilha de navegacao no cabecalho", () => {
  it("as 18 telas internas de admin tem trilha", () => {
    for (const rota of EXIGEM_TRILHA) {
      expect(routeManifest[rota]?.trail, `sem trilha: ${rota}`).toBeTruthy();
    }
  });

  it("a trilha comeca com a categoria, nao repete o nome da tela", () => {
    for (const rota of EXIGEM_TRILHA) {
      const item = routeManifest[rota];
      expect(item.trail!.includes(":"), `${rota}: formato "Categoria: acao"`).toBe(true);
      expect(item.trail).not.toBe(item.label);
    }
  });

  it("telas irma usam a mesma categoria", () => {
    const categoria = (rota: string) => routeManifest[rota].trail!.split(":")[0];
    expect(categoria("/admin/burn-rate")).toBe(categoria("/admin/error-budget"));
    expect(categoria("/admin/webhooks")).toBe(categoria("/admin/webhooks/new"));
    expect(categoria("/admin/security-runbook")).toBe(categoria("/admin/runbook/:type"));
    expect(categoria("/admin/burn-rate")).not.toBe(categoria("/admin/webhooks"));
  });
});
