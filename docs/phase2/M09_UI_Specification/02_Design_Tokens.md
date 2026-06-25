# M09-02 — Design Tokens

> Fonte de verdade para cores, tipografia, espaçamento, elevação, motion e semântica pedagógica. Exportável como **JSON** e **TypeScript** para `apps/mobile/src/theme/` e `@cognilearn/ui-tokens`.

---

## 1. Objetivo e Escopo

### 1.1 Objetivo

Centralizar todos os valores visuais do CogniLearn OS MVP, eliminando magic numbers e garantindo WCAG 2.1 AA em light/dark mode.

### 1.2 Princípios

| ID | Princípio |
|----|-----------|
| P-T01 | Tokens semânticos, não primitivos expostos na UI |
| P-T02 | Contraste validado em CI |
| P-T03 | JSON é fonte; TS é gerado ou espelhado |
| P-T04 | Motion reduzida respeita `prefers-reduced-motion` |

### 1.3 Estrutura de Ficheiros

```
apps/mobile/src/theme/
├── tokens.json              # Fonte de verdade
├── colors.ts                # Re-export tipado
├── typography.ts
├── spacing.ts
├── radius.ts
├── elevation.ts
├── motion.ts
├── breakpoints.ts
└── index.ts                 # Theme object completo
```

---

## 2. Schema JSON (tokens.json)

### 2.1 Estrutura Raiz

```json
{
  "$schema": "./tokens.schema.json",
  "version": "1.0.0",
  "meta": {
    "name": "CogniLearn OS",
    "platform": "react-native",
    "minExpoSdk": 52
  },
  "color": {},
  "typography": {},
  "spacing": {},
  "radius": {},
  "elevation": {},
  "motion": {},
  "size": {},
  "opacity": {},
  "zIndex": {}
}
```

---

## 3. Tokens de Cor — JSON Completo

```json
{
  "color": {
    "light": {
      "brand": {
        "primary": "#2563EB",
        "primaryHover": "#1D4ED8",
        "primaryPressed": "#1E40AF",
        "primaryMuted": "#DBEAFE",
        "secondary": "#7C3AED",
        "secondaryHover": "#6D28D9",
        "secondaryMuted": "#EDE9FE"
      },
      "feedback": {
        "success": "#059669",
        "successMuted": "#D1FAE5",
        "successBorder": "#34D399",
        "warning": "#D97706",
        "warningMuted": "#FEF3C7",
        "warningBorder": "#FBBF24",
        "error": "#DC2626",
        "errorMuted": "#FEE2E2",
        "errorBorder": "#F87171",
        "info": "#0284C7",
        "infoMuted": "#E0F2FE"
      },
      "neutral": {
        "background": "#FFFFFF",
        "backgroundSecondary": "#F8FAFC",
        "backgroundTertiary": "#F1F5F9",
        "surface": "#FFFFFF",
        "surfaceElevated": "#FFFFFF",
        "surfaceSunken": "#F1F5F9",
        "border": "#E2E8F0",
        "borderStrong": "#CBD5E1",
        "borderFocus": "#2563EB",
        "divider": "#E2E8F0"
      },
      "text": {
        "primary": "#0F172A",
        "secondary": "#475569",
        "tertiary": "#94A3B8",
        "disabled": "#CBD5E1",
        "inverse": "#FFFFFF",
        "link": "#2563EB",
        "linkHover": "#1D4ED8"
      },
      "pedagogy": {
        "masteryLow": "#F87171",
        "masteryMid": "#FBBF24",
        "masteryHigh": "#34D399",
        "masteryTrack": "#E2E8F0",
        "streak": "#F59E0B",
        "streakMuted": "#FEF3C7",
        "tutorUser": "#F1F5F9",
        "tutorAssistant": "#EDE9FE",
        "tutorBorderUser": "#E2E8F0",
        "tutorBorderAssistant": "#C4B5FD",
        "exerciseCorrect": "#059669",
        "exerciseIncorrect": "#DC2626",
        "exerciseNeutral": "#FFFFFF",
        "exerciseSelected": "#DBEAFE"
      },
      "overlay": {
        "scrim": "rgba(15, 23, 42, 0.7)",
        "modal": "rgba(15, 23, 42, 0.5)",
        "tooltip": "rgba(15, 23, 42, 0.85)",
        "skeletonBase": "#E2E8F0",
        "skeletonHighlight": "#F8FAFC"
      },
      "navigation": {
        "tabBarBackground": "#FFFFFF",
        "tabBarBorder": "#E2E8F0",
        "tabActive": "#2563EB",
        "tabInactive": "#94A3B8",
        "headerBackground": "#FFFFFF",
        "headerText": "#0F172A"
      }
    },
    "dark": {
      "brand": {
        "primary": "#3B82F6",
        "primaryHover": "#60A5FA",
        "primaryPressed": "#2563EB",
        "primaryMuted": "#1E3A5F",
        "secondary": "#8B5CF6",
        "secondaryHover": "#A78BFA",
        "secondaryMuted": "#2E1065"
      },
      "feedback": {
        "success": "#10B981",
        "successMuted": "#064E3B",
        "successBorder": "#34D399",
        "warning": "#F59E0B",
        "warningMuted": "#78350F",
        "warningBorder": "#FBBF24",
        "error": "#EF4444",
        "errorMuted": "#7F1D1D",
        "errorBorder": "#F87171",
        "info": "#38BDF8",
        "infoMuted": "#0C4A6E"
      },
      "neutral": {
        "background": "#0F172A",
        "backgroundSecondary": "#1E293B",
        "backgroundTertiary": "#334155",
        "surface": "#1E293B",
        "surfaceElevated": "#334155",
        "surfaceSunken": "#0F172A",
        "border": "#334155",
        "borderStrong": "#475569",
        "borderFocus": "#3B82F6",
        "divider": "#334155"
      },
      "text": {
        "primary": "#F8FAFC",
        "secondary": "#CBD5E1",
        "tertiary": "#64748B",
        "disabled": "#475569",
        "inverse": "#0F172A",
        "link": "#60A5FA",
        "linkHover": "#93C5FD"
      },
      "pedagogy": {
        "masteryLow": "#FCA5A5",
        "masteryMid": "#FCD34D",
        "masteryHigh": "#6EE7B7",
        "masteryTrack": "#334155",
        "streak": "#FBBF24",
        "streakMuted": "#78350F",
        "tutorUser": "#334155",
        "tutorAssistant": "#2E1065",
        "tutorBorderUser": "#475569",
        "tutorBorderAssistant": "#6D28D9",
        "exerciseCorrect": "#10B981",
        "exerciseIncorrect": "#EF4444",
        "exerciseNeutral": "#1E293B",
        "exerciseSelected": "#1E3A5F"
      },
      "overlay": {
        "scrim": "rgba(0, 0, 0, 0.8)",
        "modal": "rgba(0, 0, 0, 0.6)",
        "tooltip": "rgba(0, 0, 0, 0.9)",
        "skeletonBase": "#334155",
        "skeletonHighlight": "#475569"
      },
      "navigation": {
        "tabBarBackground": "#1E293B",
        "tabBarBorder": "#334155",
        "tabActive": "#3B82F6",
        "tabInactive": "#64748B",
        "headerBackground": "#1E293B",
        "headerText": "#F8FAFC"
      }
    }
  }
}
```

---

## 4. Tipografia — JSON

```json
{
  "typography": {
    "fontFamily": {
      "regular": { "ios": "System", "android": "Roboto", "default": "System" },
      "medium": { "ios": "System", "android": "Roboto-Medium", "default": "System" },
      "semibold": { "ios": "System", "android": "Roboto-Medium", "default": "System" },
      "bold": { "ios": "System", "android": "Roboto-Bold", "default": "System" },
      "mono": { "ios": "Menlo", "android": "monospace", "default": "monospace" }
    },
    "fontSize": {
      "xs": 12,
      "sm": 14,
      "base": 16,
      "lg": 18,
      "xl": 20,
      "2xl": 24,
      "3xl": 30,
      "4xl": 36
    },
    "lineHeight": {
      "xs": 16,
      "sm": 20,
      "base": 24,
      "lg": 28,
      "xl": 28,
      "2xl": 32,
      "3xl": 36,
      "4xl": 40
    },
    "fontWeight": {
      "regular": "400",
      "medium": "500",
      "semibold": "600",
      "bold": "700"
    },
    "letterSpacing": {
      "tight": -0.5,
      "normal": 0,
      "wide": 0.5,
      "wider": 1
    },
    "variants": {
      "display": { "fontSize": "4xl", "lineHeight": "4xl", "fontWeight": "bold", "letterSpacing": "tight" },
      "h1": { "fontSize": "2xl", "lineHeight": "2xl", "fontWeight": "bold" },
      "h2": { "fontSize": "xl", "lineHeight": "xl", "fontWeight": "semibold" },
      "h3": { "fontSize": "lg", "lineHeight": "lg", "fontWeight": "semibold" },
      "body": { "fontSize": "base", "lineHeight": "base", "fontWeight": "regular" },
      "bodySmall": { "fontSize": "sm", "lineHeight": "sm", "fontWeight": "regular" },
      "caption": { "fontSize": "xs", "lineHeight": "xs", "fontWeight": "regular" },
      "label": { "fontSize": "sm", "lineHeight": "sm", "fontWeight": "medium", "letterSpacing": "wide" },
      "button": { "fontSize": "base", "lineHeight": "base", "fontWeight": "semibold" },
      "mono": { "fontSize": "sm", "lineHeight": "sm", "fontFamily": "mono" }
    }
  }
}
```

---

## 5. Espaçamento — JSON

```json
{
  "spacing": {
    "0": 0,
    "px": 1,
    "0.5": 2,
    "1": 4,
    "1.5": 6,
    "2": 8,
    "2.5": 10,
    "3": 12,
    "3.5": 14,
    "4": 16,
    "5": 20,
    "6": 24,
    "7": 28,
    "8": 32,
    "9": 36,
    "10": 40,
    "11": 44,
    "12": 48,
    "14": 56,
    "16": 64,
    "20": 80,
    "24": 96,
    "screenPaddingHorizontal": 16,
    "screenPaddingVertical": 16,
    "sectionGap": 24,
    "cardPadding": 16,
    "listItemGap": 12,
    "inputPaddingHorizontal": 12,
    "inputPaddingVertical": 10,
    "buttonPaddingHorizontal": 16,
    "buttonPaddingVertical": 12,
    "tabBarHeight": 56,
    "headerHeight": 56,
    "hitSlop": 8,
    "minTouchTarget": 44
  }
}
```

---

## 6. Radius — JSON

```json
{
  "radius": {
    "none": 0,
    "sm": 4,
    "md": 8,
    "lg": 12,
    "xl": 16,
    "2xl": 20,
    "3xl": 24,
    "full": 9999,
    "button": 8,
    "card": 12,
    "input": 8,
    "chip": 9999,
    "modal": 16,
    "avatar": 9999,
    "bubble": 16
  }
}
```

---

## 7. Elevação — JSON

```json
{
  "elevation": {
    "none": { "shadowOpacity": 0, "shadowRadius": 0, "shadowOffset": { "width": 0, "height": 0 }, "elevation": 0 },
    "sm": { "shadowOpacity": 0.05, "shadowRadius": 2, "shadowOffset": { "width": 0, "height": 1 }, "elevation": 1 },
    "md": { "shadowOpacity": 0.08, "shadowRadius": 4, "shadowOffset": { "width": 0, "height": 2 }, "elevation": 2 },
    "lg": { "shadowOpacity": 0.1, "shadowRadius": 8, "shadowOffset": { "width": 0, "height": 4 }, "elevation": 4 },
    "xl": { "shadowOpacity": 0.12, "shadowRadius": 16, "shadowOffset": { "width": 0, "height": 8 }, "elevation": 8 },
    "card": "sm",
    "modal": "xl",
    "fab": "lg",
    "tabBar": "sm"
  }
}
```

---

## 8. Motion — JSON

```json
{
  "motion": {
    "duration": {
      "instant": 0,
      "fast": 100,
      "normal": 200,
      "slow": 300,
      "slower": 500,
      "themeTransition": 200,
      "sheetOpen": 300,
      "toast": 250
    },
    "easing": {
      "linear": "linear",
      "easeIn": "ease-in",
      "easeOut": "ease-out",
      "easeInOut": "ease-in-out",
      "spring": { "damping": 15, "stiffness": 150, "mass": 1 }
    },
    "opacity": {
      "disabled": 0.5,
      "pressed": 0.85,
      "overlay": 0.7,
      "skeletonMin": 0.3,
      "skeletonMax": 0.7
    }
  }
}
```

---

## 9. Size e Z-Index — JSON

```json
{
  "size": {
    "icon": { "xs": 16, "sm": 20, "md": 24, "lg": 32, "xl": 40 },
    "avatar": { "sm": 32, "md": 48, "lg": 64, "xl": 96 },
    "progressBar": { "sm": 4, "md": 8, "lg": 12 },
    "input": { "height": 48, "multilineMin": 96 },
    "button": { "sm": 36, "md": 44, "lg": 52 },
    "pinDot": { "size": 12, "gap": 16 }
  },
  "zIndex": {
    "base": 0,
    "dropdown": 10,
    "sticky": 20,
    "overlay": 30,
    "modal": 40,
    "toast": 50,
    "tooltip": 60
  }
}
```

---

## 10. Export TypeScript — colors.ts

```typescript
// apps/mobile/src/theme/colors.ts

import tokens from './tokens.json';

export type ColorMode = 'light' | 'dark';

export type ColorPalette = typeof tokens.color.light;
export type ThemeColors = ColorPalette['brand'] &
  ColorPalette['feedback'] &
  ColorPalette['neutral'] &
  ColorPalette['text'] &
  ColorPalette['pedagogy'] &
  ColorPalette['overlay'] &
  ColorPalette['navigation'];

export const lightColors = flattenColorPalette(tokens.color.light);
export const darkColors = flattenColorPalette(tokens.color.dark);

function flattenColorPalette(palette: ColorPalette): ThemeColors {
  return {
    ...palette.brand,
    ...palette.feedback,
    ...palette.neutral,
    ...palette.text,
    ...palette.pedagogy,
    ...palette.overlay,
    ...palette.navigation,
  } as ThemeColors;
}

export type ThemeColorKey = keyof ThemeColors;

export function getColors(mode: ColorMode): ThemeColors {
  return mode === 'dark' ? darkColors : lightColors;
}
```

---

## 11. Export TypeScript — typography.ts

```typescript
// apps/mobile/src/theme/typography.ts

import { Platform } from 'react-native';
import tokens from './tokens.json';

type FontFamilyKey = keyof typeof tokens.typography.fontFamily;
type FontSizeKey = keyof typeof tokens.typography.fontSize;
type TextVariant = keyof typeof tokens.typography.variants;

export const fontFamily = Object.fromEntries(
  Object.entries(tokens.typography.fontFamily).map(([key, value]) => [
    key,
    Platform.select(value as Record<string, string>) ?? value.default,
  ])
) as Record<FontFamilyKey, string>;

export const fontSize = tokens.typography.fontSize;
export const lineHeight = tokens.typography.lineHeight;
export const fontWeight = tokens.typography.fontWeight;
export const letterSpacing = tokens.typography.letterSpacing;

export interface TextStyleToken {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700';
  letterSpacing?: number;
}

export function resolveTextVariant(variant: TextVariant): TextStyleToken {
  const def = tokens.typography.variants[variant];
  const familyKey = (def as { fontFamily?: FontFamilyKey }).fontFamily ?? 'regular';
  return {
    fontFamily: fontFamily[familyKey],
    fontSize: fontSize[def.fontSize as FontSizeKey],
    lineHeight: lineHeight[def.lineHeight as FontSizeKey],
    fontWeight: fontWeight[def.fontWeight as keyof typeof fontWeight] as TextStyleToken['fontWeight'],
    letterSpacing: def.letterSpacing
      ? letterSpacing[def.letterSpacing as keyof typeof letterSpacing]
      : undefined,
  };
}

export type { TextVariant };
```

---

## 12. Export TypeScript — spacing.ts

```typescript
// apps/mobile/src/theme/spacing.ts

import tokens from './tokens.json';

export const spacing = tokens.spacing;
export type SpacingKey = keyof typeof spacing;

export function space(key: SpacingKey): number {
  return spacing[key] as number;
}
```

---

## 13. Export TypeScript — index.ts (Theme Object)

```typescript
// apps/mobile/src/theme/index.ts

import tokens from './tokens.json';
import { getColors, type ColorMode, type ThemeColors, type ThemeColorKey } from './colors';
import { resolveTextVariant, type TextVariant } from './typography';
import { spacing, type SpacingKey } from './spacing';

export interface Theme {
  mode: ColorMode;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof tokens.radius;
  elevation: typeof tokens.elevation;
  motion: typeof tokens.motion;
  size: typeof tokens.size;
  zIndex: typeof tokens.zIndex;
  typography: {
    resolve: typeof resolveTextVariant;
    variants: typeof tokens.typography.variants;
  };
}

export function createTheme(mode: ColorMode): Theme {
  return {
    mode,
    colors: getColors(mode),
    spacing: tokens.spacing,
    radius: tokens.radius,
    elevation: tokens.elevation,
    motion: tokens.motion,
    size: tokens.size,
    zIndex: tokens.zIndex,
    typography: {
      resolve: resolveTextVariant,
      variants: tokens.typography.variants,
    },
  };
}

export type { ColorMode, ThemeColors, ThemeColorKey, TextVariant, SpacingKey };
export { getColors, resolveTextVariant, spacing };
```

---

## 14. ThemeProvider

```typescript
// apps/mobile/src/providers/ThemeProvider.tsx

import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useSettingsStore } from '../stores/settings';
import { createTheme, type Theme, type ColorMode } from '../theme';

interface ThemeContextValue {
  theme: Theme;
  mode: ColorMode;
  setMode: (mode: ColorMode | 'system') => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const themeMode = useSettingsStore(s => s.themeMode);
  const setThemeMode = useSettingsStore(s => s.setThemeMode);

  const resolvedMode: ColorMode =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode;

  const theme = useMemo(() => createTheme(resolvedMode), [resolvedMode]);

  return (
    <ThemeContext.Provider value={{ theme, mode: resolvedMode, setMode: setThemeMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
```

---

## 15. Navigation Theme Mapping

```typescript
// apps/mobile/src/theme/navigationTheme.ts

import { DefaultTheme, DarkTheme, Theme as NavTheme } from '@react-navigation/native';
import type { Theme } from './index';

export function toNavigationTheme(theme: Theme): NavTheme {
  const base = theme.mode === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.textPrimary,
      border: theme.colors.border,
      notification: theme.colors.error,
    },
  };
}
```

---

## 16. Tabela de Contraste WCAG

| Par (light) | Ratio | AA |
|-------------|-------|-----|
| text.primary / background | 15.8:1 | ✓ |
| text.secondary / background | 7.2:1 | ✓ |
| primary / background | 4.6:1 | ✓ |
| error / background | 5.1:1 | ✓ |
| text.tertiary / background | 3.2:1 | Large only |

| Par (dark) | Ratio | AA |
|------------|-------|-----|
| text.primary / background | 14.2:1 | ✓ |
| text.secondary / background | 6.8:1 | ✓ |
| primary / background | 5.4:1 | ✓ |

---

## 17. Regras de Uso Semântico

| Token | Uso permitido | Proibido |
|-------|---------------|----------|
| `primary` | CTA, tab activa, links | Parágrafos longos |
| `secondary` | Tutor, insights IA | Erros |
| `error` | Respostas erradas, falhas | Decoração |
| `masteryLow/Mid/High` | Barras mastery | Botões |
| `streak` | Badge streak | Texto corpo |
| `tutorAssistant` | Bolhas tutor | Fundo ecrã |

---

## 18. Script de Validação

```typescript
// tooling/scripts/validate-tokens.ts

import tokens from '../../apps/mobile/src/theme/tokens.json';
import { getColors } from '../../apps/mobile/src/theme/colors';

const REQUIRED_SECTIONS = ['color', 'typography', 'spacing', 'radius', 'elevation', 'motion'];

for (const section of REQUIRED_SECTIONS) {
  if (!(section in tokens)) throw new Error(`Missing section: ${section}`);
}

for (const mode of ['light', 'dark'] as const) {
  getColors(mode); // flatten must not throw
}

console.log('✓ tokens.json valid');
```

---

## 19. Mapeamento Componente → Token

| Componente | Tokens principais |
|------------|-------------------|
| `Button` primary | `primary`, `text.inverse`, `radius.button` |
| `Button` ghost | `text.link`, `spacing.buttonPadding*` |
| `Card` | `surface`, `border`, `radius.card`, `elevation.card` |
| `Input` | `border`, `borderFocus`, `radius.input`, `size.input.height` |
| `MasteryBar` | `masteryLow/Mid/High`, `masteryTrack` |
| `TutorBubble` user | `tutorUser`, `tutorBorderUser` |
| `TutorBubble` assistant | `tutorAssistant`, `tutorBorderAssistant` |
| `TabBar` | `navigation.tabBar*`, `elevation.tabBar` |
| `Skeleton` | `overlay.skeletonBase/Highlight` |
| `ProgressBar` download | `info`, `size.progressBar.md` |

---

## 20. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M09-02-01 | tokens.json parseável | validate-tokens |
| AC-M09-02-02 | Light + dark completos | diff secciones |
| AC-M09-02-03 | Nenhum hex hardcoded em components/ | ESLint grep |
| AC-M09-02-04 | Contraste AA text.primary | script CI |
| AC-M09-02-05 | ThemeProvider expõe useTheme | teste unitário |
| AC-M09-02-06 | Transição tema 200ms | motion.themeTransition |
| AC-M09-02-07 | Variantes typography 10 definidas | contagem |
| AC-M09-02-08 | minTouchTarget = 44 | spacing token |

---

## 21. Referências

| Documento | Ligação |
|-----------|---------|
| Part 7 `02_Design_System.md` | Origem Fase 1 |
| M09 `04_Components.md` | Consumo tokens |
| M09 `05_UX.md` | Skeleton/motion |
| M09 `07_Accessibility` (Part 7) | Contraste |

---

*Versão 1.0.0 — Junho 2025*
