import type { Meta, StoryObj } from '@storybook/react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const meta: Meta = {
  title: 'Animations/CSS Animations',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Animações que existem no tema. Uma escala de duração: 0,2 s para mudança de estado, 0,4 s para entrada e 2 s apenas para laço infinito; curva única cubic-bezier(0.2, 0.8, 0.2, 1).',
      },
    },
  },
  tags: ['autodocs'],
};

export default meta;

const ANIMACOES = [
  { classe: 'animate-fade-in', uso: 'Entrada de bloco (0,4 s)' },
  { classe: 'animate-fade-out', uso: 'Saída de bloco (0,2 s)' },
  { classe: 'animate-scale-in', uso: 'Entrada de cartão ou selo (0,2 s)' },
  { classe: 'animate-shimmer', uso: 'Faixa de carregamento' },
  { classe: 'animate-shimmer-slide', uso: 'Brilho que atravessa o bloco' },
  { classe: 'animate-border-glow', uso: 'Borda pulsando em destaque' },
  { classe: 'animate-spin-slow', uso: 'Giro lento contínuo' },
  { classe: 'animate-accordion-down', uso: 'Abrir do acordeão' },
  { classe: 'animate-accordion-up', uso: 'Fechar do acordeão' },
];

export const Catalogo: StoryObj = {
  render: () => (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Animações do tema</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {ANIMACOES.map(({ classe, uso }) => (
            <div key={classe} className="flex items-center gap-4">
              <div
                className={`h-16 w-16 shrink-0 rounded-lg border border-primary/40 bg-primary/15 ${classe}`}
              />
              <div className="space-y-1">
                <code className="block text-xs text-foreground">{classe}</code>
                <span className="text-xs text-muted-foreground">{uso}</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  ),
};
