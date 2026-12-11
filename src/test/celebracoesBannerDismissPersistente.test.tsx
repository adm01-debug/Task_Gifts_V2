import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CelebrationsBanner } from "@/components/CelebrationsBanner";

const todayCelebrations = [
  {
    id: "c1",
    celebration_type: "birthday",
    title: "Feliz aniversario!",
    description: null,
    xp_reward: 50,
    coin_reward: 20,
  },
];

vi.mock("@/hooks/useCelebrations", () => ({
  useCelebrations: () => ({ todayCelebrations }),
}));

describe("CelebrationsBanner - dismiss persistente", () => {
  beforeEach(() => {
    localStorage.clear();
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
