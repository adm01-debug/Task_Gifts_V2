import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { afterEach } from "vitest";
import { CelebrationsBanner } from "@/components/CelebrationsBanner";

let todayCelebrations: Array<Record<string, unknown>> = [
  {
    id: "c1",
    celebration_type: "birthday",
    title: "Feliz aniversario!",
    description: null,
    xp_reward: 50,
    coin_reward: 20,
  },
];

const claimReward = vi.fn();

vi.mock("@/hooks/useCelebrations", () => ({
  useCelebrations: () => ({ todayCelebrations, claimReward, isClaimingReward: false }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

describe("CelebrationsBanner - dismiss persistente", () => {
  beforeEach(() => {
    localStorage.clear();
    claimReward.mockClear();
  });

  it("some apos o X e nao reaparece num novo mount (reload simulado)", () => {
    const { unmount } = render(<CelebrationsBanner />);
    expect(screen.getByText("Feliz aniversario!")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button"));
    expect(screen.queryByText("Feliz aniversario!")).not.toBeInTheDocument();

    unmount();

    render(<CelebrationsBanner />);
    expect(screen.queryByText("Feliz aniversario!")).not.toBeInTheDocument();
  });

  it("volta a aparecer quando o registro persistido e de outro dia", () => {
    localStorage.setItem(
      "celebrations-banner-dismissed",
      JSON.stringify({ data: "2000-01-01", ids: ["c1"] }),
    );
    render(<CelebrationsBanner />);
    expect(screen.getByText("Feliz aniversario!")).toBeInTheDocument();
  });
});

describe("CelebrationsBanner - resgate do premio", () => {
  const original = todayCelebrations;

  afterEach(() => {
    todayCelebrations = original;
  });

  const doDono = (extra: Record<string, unknown> = {}) => {
    todayCelebrations = [
      {
        id: "c9",
        user_id: "u1",
        celebration_type: "birthday",
        title: "Parabens!",
        description: null,
        xp_reward: 50,
        coin_reward: 25,
        reward_granted_at: null,
        ...extra,
      },
    ];
  };

  it("mostra o botao so para o dono da celebracao e chama o resgate", () => {
    doDono();
    render(<CelebrationsBanner />);

    fireEvent.click(screen.getByText("Resgatar prêmio"));

    expect(claimReward).toHaveBeenCalledWith("c9");
  });

  it("quando o premio ja foi pago mostra o aviso e nao deixa resgatar de novo", () => {
    doDono({ reward_granted_at: "2026-12-13T10:00:00Z" });
    render(<CelebrationsBanner />);

    expect(screen.getByText("Prêmio já creditado")).toBeInTheDocument();
    expect(screen.queryByText("Resgatar prêmio")).not.toBeInTheDocument();
  });

  it("nao oferece resgate na celebracao de outra pessoa", () => {
    doDono({ user_id: "u2" });
    render(<CelebrationsBanner />);

    expect(screen.queryByText("Resgatar prêmio")).not.toBeInTheDocument();
  });
});
