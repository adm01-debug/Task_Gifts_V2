import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

/**
 * E091 do PLANO-150: o componente Pagination falava ingles ("Previous",
 * "Next", "Go to previous page", "More pages") e a lista de usuarios refazia a
 * paginacao com dois botoes soltos. Agora o texto e' portugues e a tela usa o
 * mesmo componente da Auditoria.
 */

describe("E091 paginacao", () => {
  it("os botoes falam portugues e tem rotulo para leitor de tela", () => {
    render(
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#" />
          </PaginationItem>
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="#" />
          </PaginationItem>
        </PaginationContent>
      </Pagination>,
    );

    expect(screen.getByText("Anterior")).toBeInTheDocument();
    expect(screen.getByText("Próxima")).toBeInTheDocument();
    expect(screen.queryByText("Previous")).toBeNull();
    expect(screen.queryByText("Next")).toBeNull();

    expect(screen.getByLabelText("Página anterior")).toBeInTheDocument();
    expect(screen.getByLabelText("Próxima página")).toBeInTheDocument();
    expect(screen.getByText("Mais páginas")).toBeInTheDocument();
    expect(screen.getByRole("navigation")).toHaveAttribute("aria-label", "Paginação");
  });

  it("os botoes continuam clicaveis e recebem a pagina pedida", async () => {
    const anterior = vi.fn();
    const proxima = vi.fn();
    render(
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#" onClick={anterior} />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="#" onClick={proxima} />
          </PaginationItem>
        </PaginationContent>
      </Pagination>,
    );

    screen.getByText("Anterior").closest("a")?.click();
    screen.getByText("Próxima").closest("a")?.click();

    expect(anterior).toHaveBeenCalledTimes(1);
    expect(proxima).toHaveBeenCalledTimes(1);
  });
});