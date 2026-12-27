import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AnnouncementPublisher } from "@/components/admin/AnnouncementPublisher";
import { CelebrationManager } from "@/components/admin/CelebrationManager";
import { FeedbackCycleManager } from "@/components/admin/FeedbackCycleManager";

/** Plano 190 n.111: o Label aponta para o SelectTrigger, que ganha nome. */

vi.mock("@/hooks/useAnnouncements", () => ({
  useAnnouncements: () => ({
    announcements: [],
    isLoading: false,
    createAnnouncement: vi.fn(),
    updateAnnouncement: vi.fn(),
    deleteAnnouncement: vi.fn(),
    isCreating: false,
    isUpdating: false,
  }),
}));
vi.mock("@/hooks/useCelebrations", () => ({
  useCelebrations: () => ({
    upcomingCelebrations: [],
    isLoading: false,
    createCelebration: vi.fn(),
    isCreating: false,
  }),
}));
vi.mock("@/hooks/useFeedback360", () => ({
  useFeedback360: () => ({
    allCycles: [],
    isLoading: false,
    createCycle: vi.fn(),
    updateCycle: vi.fn(),
    deleteCycle: vi.fn(),
    startCycle: vi.fn(),
  }),
}));

describe("Select com rotulo ligado", () => {
  it.each([
    ["anuncio", AnnouncementPublisher, /novo anúncio/i, "Categoria"],
    ["celebracao", CelebrationManager, /nova celebração/i, "Tipo"],
    ["ciclo de feedback", FeedbackCycleManager, /novo ciclo/i, "Tipo de avaliação"],
  ])("%s: o seletor tem nome acessivel", (_caso, Componente, abrir, rotulo) => {
    render(<Componente />);
    fireEvent.click(screen.getAllByRole("button", { name: abrir })[0]);
    expect(screen.getByRole("combobox", { name: rotulo })).toBeInTheDocument();
  });
});
