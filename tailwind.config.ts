import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";
import typography from "@tailwindcss/typography";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      // E083 do PLANO-150: alvo de 44 px so em tela de toque. `pointer-coarse:h-11`
      // nao pesa no desktop, onde vizinho de campo de 40 px ficava desalinhado.
      screens: {
        "pointer-coarse": { raw: "(pointer: coarse)" },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        "on-media": "hsl(var(--on-media))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        // E072 do PLANO-150: azul de informacao e o mesmo azul de acao
        // (secondary), declarado com nome semantico. `text-info` le a variante
        // -text pelo bloco textColor, como laranja e vermelho.
        info: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
          strong: "hsl(var(--warning-text))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        mutedForegroundNav: {
          DEFAULT: "hsl(var(--nav-label))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        elevated: {
          DEFAULT: "hsl(var(--elevated))",
          hover: "hsl(var(--elevated-hover))",
        },
        // E071 do PLANO-150: 20 classes bg-sidebar*/border-sidebar*/text-sidebar*
        // existiam sem token e o menu lateral ficava sem fundo. Apontam para os
        // tokens ja declarados, entao tem valor nos dois temas.
        sidebar: {
          DEFAULT: "hsl(var(--card))",
          border: "hsl(var(--border))",
          foreground: "hsl(var(--card-foreground))",
          accent: "hsl(var(--muted))",
          "accent-foreground": "hsl(var(--foreground))",
          primary: "hsl(var(--primary))",
          ring: "hsl(var(--ring))",
        },
        xp: {
          DEFAULT: "hsl(var(--xp))",
          foreground: "hsl(var(--xp-foreground))",
        },
        coins: {
          DEFAULT: "hsl(var(--coins))",
          foreground: "hsl(var(--coins-foreground))",
        },
        streak: {
          DEFAULT: "hsl(var(--streak))",
          foreground: "hsl(var(--streak-foreground))",
        },
        medal: {
          ouro: {
            DEFAULT: "hsl(var(--medal-ouro))",
            claro: "hsl(var(--medal-ouro-claro))",
            forte: "hsl(var(--medal-ouro-forte))",
            escuro: "hsl(var(--medal-ouro-escuro))",
          },
          brilho: "hsl(var(--medal-brilho))",
          bronze: {
            DEFAULT: "hsl(var(--medal-bronze))",
            forte: "hsl(var(--medal-bronze-forte))",
            texto: "hsl(var(--medal-bronze-texto))",
          },
        },
        gold: {
          DEFAULT: "hsl(var(--gold))",
          foreground: "hsl(var(--gold-foreground))",
        },
        silver: {
          DEFAULT: "hsl(var(--silver))",
          foreground: "hsl(var(--silver-foreground))",
        },
        bronze: {
          DEFAULT: "hsl(var(--bronze))",
          foreground: "hsl(var(--bronze-foreground))",
        },
        chart: {
          "1": "hsl(var(--chart-1))",
          "2": "hsl(var(--chart-2))",
          "3": "hsl(var(--chart-3))",
          "4": "hsl(var(--chart-4))",
          "5": "hsl(var(--chart-5))",
        },
      },
      spacing: {
        'card': 'var(--spacing-card)',
        'card-sm': 'var(--spacing-card-sm)',
        'card-lg': 'var(--spacing-card-lg)',
        'section': 'var(--spacing-section)',
        'section-lg': 'var(--spacing-section-lg)',
      },
      gap: {
        'card': 'var(--spacing-card)',
        'section': 'var(--spacing-section)',
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xl: "calc(var(--radius) + 4px)",
        "2xl": "calc(var(--radius) + 8px)",
        "3xl": "calc(var(--radius) + 12px)",
      },
      // E076: nomes para as camadas. Nada novo usa numero solto; os valores
      // ficam nos mesmos lugares de antes para nao reordenar o que ja existia.
      zIndex: {
        // 0-50 sao os degraus do Tailwind e seguem valendo; os nomes abaixo
        // existem para quem precisa dizer "isto e um aviso" em vez de "60".
        raised: "10",
        sticky: "20",
        nav: "40",
        overlay: "50",
        toast: "60",
        skip: "70",
      },
      boxShadow: {
        'xs': 'var(--shadow-xs)',
        'sm': 'var(--shadow-sm)',
        'md': 'var(--shadow-md)',
        'lg': 'var(--shadow-lg)',
        'xl': 'var(--shadow-xl)',
        'glow-primary': 'var(--shadow-glow-primary)',
        'glow-secondary': 'var(--shadow-glow-secondary)',
        'glow-success': 'var(--shadow-glow-success)',
        'none': 'none',
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(0.95)", opacity: "1" },
          "100%": { transform: "scale(1.3)", opacity: "0" },
        },
        "bounce-in": {
          "0%": { transform: "scale(0)", opacity: "0" },
          "50%": { transform: "scale(1.1)" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "slide-up": {
          "0%": { transform: "translateY(20px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "slide-down": {
          "0%": { transform: "translateY(-20px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "slide-left": {
          "0%": { transform: "translateX(20px)", opacity: "0" },
          "100%": { transform: "translateX(0)", opacity: "1" },
        },
        "slide-right": {
          "0%": { transform: "translateX(-20px)", opacity: "0" },
          "100%": { transform: "translateX(0)", opacity: "1" },
        },
        "count-up": {
          "0%": { transform: "translateY(100%)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "fade-out": {
          "0%": { opacity: "1" },
          "100%": { opacity: "0" },
        },
        "scale-in": {
          "0%": { transform: "scale(0.95)", opacity: "0" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "shimmer": {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "float": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        "shimmer-slide": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
        "glow-pulse": {
          "0%, 100%": { opacity: "0.4", transform: "scale(1)" },
          "50%": { opacity: "0.8", transform: "scale(1.02)" },
        },
        "border-glow": {
          "0%, 100%": { borderColor: "hsl(var(--border))" },
          "50%": { borderColor: "hsl(var(--primary) / 0.5)" },
        },
        // Phase 3 - Micro-interaction keyframes
        "wiggle": {
          "0%, 100%": { transform: "rotate(-3deg)" },
          "50%": { transform: "rotate(3deg)" },
        },
        "pop": {
          "0%": { transform: "scale(0.95)", opacity: "0" },
          "50%": { transform: "scale(1.02)" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "pulse-ring": "pulse-ring 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "bounce-in": "bounce-in 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)",
        "slide-up": "slide-up 0.4s ease-out",
        "slide-down": "slide-down 0.4s ease-out",
        "slide-left": "slide-left 0.4s ease-out",
        "slide-right": "slide-right 0.4s ease-out",
        "count-up": "count-up 0.3s ease-out",
        "fade-in": "fade-in 0.3s ease-out",
        "fade-out": "fade-out 0.3s ease-out",
        "scale-in": "scale-in 0.2s ease-out",
        "shimmer": "shimmer 2s linear infinite",
        "float": "float 3s ease-in-out infinite",
        "shimmer-slide": "shimmer-slide 1.5s ease-in-out",
        "glow-pulse": "glow-pulse 2s ease-in-out infinite",
        "border-glow": "border-glow 2s ease-in-out infinite",
        // Phase 3 - Micro-interactions
        "spin-slow": "spin 2s linear infinite",
        "ping-slow": "ping 2s cubic-bezier(0, 0, 0.2, 1) infinite",
        "wiggle": "wiggle 0.3s ease-in-out",
        "pop": "pop 0.3s cubic-bezier(0.68, -0.55, 0.265, 1.55)",
      },
      // Escala tipografica em rem (etapa 87): cresce junto com .font-large/.font-larger.
      fontSize: {
        // Papeis de texto (etapa E063 do PLANO-150) — secao 2 do PADRAO.
        titulo: ["1.5rem", { lineHeight: "2rem", fontWeight: "700" }],
        secao: ["1.125rem", { lineHeight: "1.5rem", fontWeight: "600" }],
        bloco: ["1rem", { lineHeight: "1.5rem", fontWeight: "600" }],
        corpo: ["0.875rem", { lineHeight: "1.25rem" }],
        metrica: ["1.75rem", { lineHeight: "2rem", fontWeight: "700" }],
        leitura: ["1rem", { lineHeight: "1.625rem" }],
        vitrine: ["2.25rem", { lineHeight: "2.5rem", fontWeight: "700" }],
        caption: ["0.75rem", { lineHeight: "1.125rem" }],
        label: ["0.75rem", { lineHeight: "1rem", letterSpacing: "0.05em" }],
        // Piso legivel de micro-rotulo: cresce junto com o ajuste de fonte
        // (rem), nunca em px fixo (etapa 145).
        "2xs": ["0.75rem", { lineHeight: "1rem" }],
        "3xs": ["0.6875rem", { lineHeight: "0.9375rem" }],
        // Piso de legibilidade (etapa 109): nada abaixo de 12px no corpo da
        // interface. O alias abaixo aponta para o piso — nao para 0,6875rem,
        // que a etapa 145 ja havia superado.
        "caption-xs": ["0.75rem", { lineHeight: "1rem" }],
      },
      // E065/E066/E067 do PLANO-150: quando laranja, vermelho e azul sao TEXTO,
      // usam a variante -text, mais clara no tema escuro. Fundo, borda e
      // gradiente continuam lendo --primary/--destructive/--secondary de colors.
      textColor: {
        primary: "hsl(var(--primary-text))",
        secondary: "hsl(var(--secondary-text))",
        destructive: "hsl(var(--destructive-text))",
        // E072: mesma variante -text do bloco colors, para o azul funcionar como texto.
        info: "hsl(var(--secondary-text))",
      },
      transitionDuration: {
        '150': '150ms',
        '200': '200ms',
        '300': '300ms',
        '400': '400ms',
        '500': '500ms',
      },
      transitionTimingFunction: {
        'bounce-in': 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
        'smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
        'spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  // `prose` do ModuleViewer (aula do LMS) so gera CSS se o plugin estiver
  // registrado; sem ele o conteudo do modulo ficava sem estilo nenhum.
  plugins: [tailwindcssAnimate, typography],
} satisfies Config;