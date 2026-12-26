import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "@/components/ui/button";
import { Zap, Trophy, Star, Coins, Play, Check } from "lucide-react";

const meta: Meta<typeof Button> = {
  tags: ['autodocs'],
  title: "Components/Button",
  component: Button,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component: "Botões interativos com variantes para diferentes contextos de gamificação.",
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "destructive", "outline", "secondary", "ghost", "link"],
      description: "Variante visual do botão",
    },
    size: {
      control: "select",
      options: ["default", "sm", "lg", "icon"],
      description: "Tamanho do botão",
    },
    disabled: {
      control: "boolean",
      description: "Estado desabilitado",
    },
    disabledReason: {
      control: "text",
      description: "Motivo do bloqueio, mostrado em tooltip e lido pelo leitor de tela",
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: "Completar Missão",
  },
};

export const WithIcon: Story = {
  args: {
    children: (
      <>
        <Zap className="mr-2 h-4 w-4" />
        Ganhar XP
      </>
    ),
  },
};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-4">
      <Button variant="default">
        <Trophy className="mr-2 h-4 w-4" />
        Default
      </Button>
      <Button variant="secondary">
        <Star className="mr-2 h-4 w-4" />
        Secondary
      </Button>
      <Button variant="outline">
        <Coins className="mr-2 h-4 w-4" />
        Outline
      </Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="link">Link</Button>
      <Button variant="destructive">Destructive</Button>
    </div>
  ),
};

export const AllSizes: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <Button size="sm">Small</Button>
      <Button size="default">Default</Button>
      <Button size="lg">Large</Button>
      <Button size="icon" aria-label="Reproduzir">
        <Play className="h-4 w-4" />
      </Button>
    </div>
  ),
};

export const Loading: Story = {
  args: {
    loading: true,
    loadingText: "Processando…",
  },
};

export const DisabledWithReason: Story = {
  args: {
    children: "Registrar ponto",
    disabled: true,
    disabledReason: "Disponível a partir das 08:00",
  },
};

export const GamificationCTAs: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Button className="bg-gradient-to-r from-primary to-accent hover:opacity-90">
        <Zap className="mr-2 h-4 w-4" />
        Resgatar Recompensa (+50 XP)
      </Button>
      <Button className="bg-gradient-to-r from-success to-success/10 hover:opacity-90">
        <Check className="mr-2 h-4 w-4" />
        Completar Quest
      </Button>
      <Button className="bg-gradient-to-r from-coins to-warning/10 hover:opacity-90 text-background">
        <Coins className="mr-2 h-4 w-4" />
        Comprar Item (100 Coins)
      </Button>
    </div>
  ),
};
