import type { Meta, StoryObj } from "@storybook/react";
import { MemoryRouter } from "react-router-dom";
import { Settings } from "lucide-react";
import { PageShell } from "@/components/navigation";
import { Button } from "@/components/ui/button";

/**
 * O PageShell e o dono unico do h1: cada tela informa title, subtitle e icon
 * e nao escreve outro cabecalho no corpo. A acao primaria da tela fica no
 * bloco de conteudo (o contrato `actions` do plano ainda nao foi implementado).
 */
const meta: Meta<typeof PageShell> = {
  tags: ['autodocs'],
  title: "Components/PageShell",
  component: PageShell,
  parameters: {
    docs: {
      description: {
        component:
          "Cabecalho unico das telas autenticadas: breadcrumb, Voltar, icone, titulo (h1) e subtitulo. " +
          "Nao repita o titulo dentro da pagina; use `subtitle` e `icon` aqui e titulos internos como h2.",
      },
    },
  },
  decorators: [
    (Story) => (
      <MemoryRouter initialEntries={["/admin"]}>
        <Story />
      </MemoryRouter>
    ),
  ],
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Padrao: Story = {
  args: {
    title: "Painel administrativo",
    subtitle: "Gerenciamento centralizado da plataforma",
    icon: <Settings className="h-6 w-6" />,
    children: (
      <div className="p-6">
        <h2 className="text-lg font-semibold">Configuracoes</h2>
      </div>
    ),
  },
};

export const ComAcaoNoConteudo: Story = {
  args: {
    title: "Duelos",
    subtitle: "Desafie colegas para competicoes 1v1",
    children: (
      <div className="p-6">
        <div className="mb-4 flex justify-end">
          <Button size="sm">Novo Duelo</Button>
        </div>
        <p className="text-muted-foreground text-sm">Conteudo da tela.</p>
      </div>
    ),
  },
};

export const Mobile: Story = {
  args: { ...Padrao.args },
  parameters: { viewport: { defaultViewport: "mobile1" } },
};
