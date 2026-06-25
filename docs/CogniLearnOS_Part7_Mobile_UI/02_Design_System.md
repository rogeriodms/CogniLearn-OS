# Design System

## Objetivo

Especificar o **sistema de design** do CogniLearn OS mobile: tokens de cor, tipografia, espaçamento, elevação, iconografia e suporte a dark mode. Todos os componentes devem consumir exclusivamente estes tokens.

---

## Filosofia Visual

O CogniLearn OS adopta uma estética **calma, focada e pedagógica**:

- Reduzir carga cognitiva visual durante sessões de estudo longas.
- Hierarquia clara entre conteúdo educacional e chrome da app.
- Feedback positivo sem gamificação excessiva.
- Contraste WCAG AA em todos os modos.

**Inspiração**: interfaces de leitura focada (Kindle, Notion) + elementos de progresso (Duolingo simplificado).

---

## Tokens de Cor

### Paleta Semântica (Light Mode)

```typescript
// apps/mobile/src/theme/colors.ts
export const lightColors = {
  // Brand
  primary: '#2563EB',        // Azul — acções principais, links
  primaryHover: '#1D4ED8',
  primaryMuted: '#DBEAFE',   // Fundos de destaque suave

  // Secondary
  secondary: '#7C3AED',      // Roxo — IA/tutor, insights
  secondaryMuted: '#EDE9FE',

  // Feedback
  success: '#059669',        // Resposta correcta, meta atingida
  successMuted: '#D1FAE5',
  warning: '#D97706',        // Avisos, revisões pendentes
  warningMuted: '#FEF3C7',
  error: '#DC2626',          // Erros, respostas incorrectas
  errorMuted: '#FEE2E2',
  info: '#0284C7',

  // Neutros
  background: '#FFFFFF',
  backgroundSecondary: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',

  // Texto
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textTertiary: '#94A3B8',
  textInverse: '#FFFFFF',
  textLink: '#2563EB',

  // Pedagógico
  masteryLow: '#F87171',
  masteryMid: '#FBBF24',
  masteryHigh: '#34D399',
  streak: '#F59E0B',

  // Overlay
  overlay: 'rgba(15, 23, 42, 0.5)',
  scrim: 'rgba(15, 23, 42, 0.7)',
} as const;
```

### Paleta Semântica (Dark Mode)

```typescript
export const darkColors = {
  primary: '#3B82F6',
  primaryHover: '#60A5FA',
  primaryMuted: '#1E3A5F',

  secondary: '#8B5CF6',
  secondaryMuted: '#2E1065',

  success: '#10B981',
  successMuted: '#064E3B',
  warning: '#F59E0B',
  warningMuted: '#78350F',
  error: '#EF4444',
  errorMuted: '#7F1D1D',
  info: '#38BDF8',

  background: '#0F172A',
  backgroundSecondary: '#1E293B',
  surface: '#1E293B',
  surfaceElevated: '#334155',
  border: '#334155',
  borderStrong: '#475569',

  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textTertiary: '#64748B',
  textInverse: '#0F172A',
  textLink: '#60A5FA',

  masteryLow: '#FCA5A5',
  masteryMid: '#FCD34D',
  masteryHigh: '#6EE7B7',
  streak: '#FBBF24',

  overlay: 'rgba(0, 0, 0, 0.6)',
  scrim: 'rgba(0, 0, 0, 0.8)',
} as const;
```

### Regras de Uso de Cor

| Token | Uso permitido | Uso proibido |
|-------|---------------|--------------|
| `primary` | CTAs, tab activa, links | Texto de corpo longo |
| `error` | Respostas erradas, erros fatais | Decoração |
| `mastery*` | Barras de progresso, badges | Botões |
| `textTertiary` | Hints, timestamps | Títulos |

---

## Tipografia

### Família de Fontes

| Papel | iOS | Android | Fallback |
|-------|-----|---------|----------|
| Display / Títulos | SF Pro Display | Roboto | System |
| Corpo | SF Pro Text | Roboto | System |
| Mono (código) | SF Mono | Roboto Mono | monospace |

```typescript
// apps/mobile/src/theme/typography.ts
export const fontFamily = {
  regular: Platform.select({ ios: 'System', android: 'Roboto' }),
  medium: Platform.select({ ios: 'System', android: 'Roboto-Medium' }),
  semibold: Platform.select({ ios: 'System', android: 'Roboto-Medium' }),
  bold: Platform.select({ ios: 'System', android: 'Roboto-Bold' }),
  mono: Platform.select({ ios: 'Menlo', android: 'monospace' }),
} as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
  '4xl': 36,
} as const;

export const lineHeight = {
  tight: 1.2,
  normal: 1.5,
  relaxed: 1.75,
} as const;

export const textStyles = {
  displayLarge: {
    fontSize: fontSize['3xl'],
    fontWeight: '700' as const,
    lineHeight: fontSize['3xl'] * lineHeight.tight,
  },
  heading1: {
    fontSize: fontSize['2xl'],
    fontWeight: '700' as const,
    lineHeight: fontSize['2xl'] * lineHeight.tight,
  },
  heading2: {
    fontSize: fontSize.xl,
    fontWeight: '600' as const,
    lineHeight: fontSize.xl * lineHeight.tight,
  },
  body: {
    fontSize: fontSize.base,
    fontWeight: '400' as const,
    lineHeight: fontSize.base * lineHeight.normal,
  },
  bodySmall: {
    fontSize: fontSize.sm,
    fontWeight: '400' as const,
    lineHeight: fontSize.sm * lineHeight.normal,
  },
  caption: {
    fontSize: fontSize.xs,
    fontWeight: '400' as const,
    lineHeight: fontSize.xs * lineHeight.normal,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
    lineHeight: fontSize.sm * lineHeight.tight,
    letterSpacing: 0.5,
  },
} as const;
```

### Escala Tipográfica por Contexto

| Contexto | Estilo | Max linhas |
|----------|--------|------------|
| Título de lição | `heading1` | 2 |
| Enunciado exercício | `body` | Ilimitado |
| Explicação do tutor | `body` + `relaxed` | Ilimitado |
| Badge / chip | `caption` | 1 |
| Tab label | `label` | 1 |

---

## Espaçamento

Sistema baseado em múltiplos de **4 px**:

```typescript
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;
```

### Aplicação por Componente

| Elemento | Padding horizontal | Padding vertical | Gap interno |
|----------|-------------------|------------------|-------------|
| Screen | `spacing[4]` | `spacing[4]` | — |
| Card | `spacing[4]` | `spacing[4]` | `spacing[3]` |
| Button (md) | `spacing[6]` | `spacing[3]` | `spacing[2]` |
| List item | `spacing[4]` | `spacing[3]` | `spacing[3]` |
| Input | `spacing[4]` | `spacing[3]` | — |

### Safe Areas

```typescript
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function useScreenPadding() {
  const insets = useSafeAreaInsets();
  return {
    paddingTop: Math.max(insets.top, spacing[4]),
    paddingBottom: Math.max(insets.bottom, spacing[4]),
    paddingHorizontal: spacing[4],
  };
}
```

---

## Border Radius

```typescript
export const radii = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
} as const;
```

| Componente | Radius |
|------------|--------|
| Button | `radii.lg` |
| Card | `radii.xl` |
| Input | `radii.md` |
| Avatar | `radii.full` |
| Modal | `radii.xl` (top corners) |
| Chip | `radii.full` |

---

## Elevação e Sombras

```typescript
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
} as const;
```

Em dark mode, preferir **bordas subtis** (`border`) em vez de sombras pesadas.

---

## Dark Mode

### Implementação

```typescript
// apps/mobile/src/theme/ThemeProvider.tsx
type ColorScheme = 'light' | 'dark' | 'system';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const preference = useSettingsStore(s => s.colorScheme);
  const systemScheme = useColorScheme();
  const resolved = preference === 'system' ? systemScheme : preference;
  const colors = resolved === 'dark' ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ colors, scheme: resolved }}>
      <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}
```

### Persistência

- Preferência guardada em MMKV (`settings.colorScheme`).
- Transição entre modos sem remount de navegação.
- Imagens/ilustrações com variantes light/dark quando necessário.

### Checklist Dark Mode

- [ ] Contraste texto/fundo ≥ 4.5:1 (corpo) e ≥ 3:1 (grande)
- [ ] `primaryMuted` legível como fundo de badge
- [ ] Skeleton loaders com cores adaptadas
- [ ] Teclado iOS/Android respeita scheme (via `userInterfaceStyle` em app.json)

---

## Iconografia

| Biblioteca | Uso |
|------------|-----|
| @expo/vector-icons (Ionicons) | Navegação, acções comuns |
| SVG custom (`react-native-svg`) | Ícones pedagógicos (mastery, streak) |

**Tamanhos padrão**: 16 (inline), 20 (tab), 24 (header), 32 (empty state).

---

## Motion Tokens (referência para Parte 08)

```typescript
export const duration = {
  fast: 150,
  normal: 250,
  slow: 400,
} as const;

export const easing = {
  standard: Easing.bezier(0.4, 0, 0.2, 1),
  decelerate: Easing.bezier(0, 0, 0.2, 1),
  accelerate: Easing.bezier(0.4, 0, 1, 1),
} as const;
```

---

## Componentes Base do Tema

Todos em `apps/mobile/src/components/ui/`:

| Componente | Variantes |
|------------|-----------|
| `Text` | display, h1, h2, body, caption, label |
| `Button` | primary, secondary, ghost, danger; sm, md, lg |
| `Card` | flat, elevated, outlined |
| `Input` | default, error, disabled |
| `Badge` | success, warning, error, neutral |
| `ProgressBar` | mastery, download, indeterminate |

---

## Ferramentas de Desenvolvimento

- **Storybook** (opcional fase 2): catálogo visual de componentes.
- **eslint-plugin**: proibir literais de cor fora de `theme/`.
- **Figma**: ficheiro `CogniLearn-Design-System.fig` (referência externa).

---

## Próximo Documento

[03_Navigation.md](./03_Navigation.md) — estrutura de navegação com React Navigation.
