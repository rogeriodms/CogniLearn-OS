# CogniLearn OS — Parte 7: Mobile UI

> Documentação de referência da camada de interface móvel do CogniLearn OS — React Native, Expo, design system, navegação, estado, ecrãs e experiência offline-first.

---

## Propósito desta Parte

A **Parte 7** define *como* o utilizador interage com o CogniLearn OS no dispositivo móvel. Enquanto a [Parte 2 — Arquitetura](../CogniLearnOS_Part2_Architecture/00_README.md) estabelece contentores e fronteiras entre engines, esta parte traduz esses contratos em decisões concretas de UI/UX: arquitetura de camadas na app, design system, navegação, gestão de estado, biblioteca de componentes, acessibilidade, animações e padrões de experiência offline.

O objetivo é que qualquer engenheiro mobile consiga responder, em menos de duas horas de leitura:

1. **Onde** vive cada ecrã, componente e hook de UI no monorepo.
2. **Como** a app comunica com engines sem violar Clean Architecture.
3. **Quais** padrões visuais e de interação são obrigatórios em todos os ecrãs.
4. **Como** garantir acessibilidade WCAG e UX offline consistente.

---

## Público-alvo

| Perfil | Uso recomendado |
|--------|-----------------|
| Engenheiro mobile / React Native | Leitura completa; foco em `01`, `03`, `04`, `10` |
| Designer / UX | Foco em `02`, `05`, `06`, `09` |
| Engenheiro de domínio | `01`, `04`, `10` para entender contratos UI ↔ engines |
| QA / Acessibilidade | `05`, `07`, `09` |
| Tech lead | `00`, `01`, `08` para decisões de stack e performance |

---

## Stack Tecnológica (UI)

| Camada | Tecnologia | Localização |
|--------|-----------|-------------|
| Framework | React Native 0.76+ | `apps/mobile` |
| Tooling | Expo SDK 52+ | `apps/mobile` |
| Navegação | React Navigation 7 (tabs + stack) | `apps/mobile/src/navigation` |
| Estado UI | Zustand | `apps/mobile/src/stores` |
| Dados locais | TanStack Query v5 | `apps/mobile/src/hooks/queries` |
| Design tokens | StyleSheet + tema central | `apps/mobile/src/theme` |
| Animações | Reanimated 3 + Moti | `apps/mobile/src/components/animated` |
| Gestos | react-native-gesture-handler | Integrado com navegação |
| Ícones | @expo/vector-icons + SVG custom | `apps/mobile/src/assets/icons` |
| Persistência leve | react-native-mmkv | Preferências, cache quente |
| Acessibilidade | APIs nativas RN + eslint-plugin | Regras em CI |

---

## Índice de Documentos

| # | Documento | Conteúdo principal |
|---|-----------|-------------------|
| 00 | **README** (este ficheiro) | Navegação, glossário, ligações cruzadas |
| 01 | [Mobile Architecture](./01_Mobile_Architecture.md) | Camadas, DI, módulos nativos llama.cpp |
| 02 | [Design System](./02_Design_System.md) | Cores, tipografia, espaçamento, dark mode |
| 03 | [Navigation](./03_Navigation.md) | React Navigation, tab bar, stacks aninhados |
| 04 | [State Management](./04_State_Management.md) | Zustand + TanStack Query, fronteiras |
| 05 | [Screens](./05_Screens.md) | Wireframes e fluxos de todos os ecrãs |
| 06 | [Component Library](./06_Component_Library.md) | Catálogo de componentes reutilizáveis |
| 07 | [Accessibility](./07_Accessibility.md) | WCAG 2.1 AA, VoiceOver, TalkBack |
| 08 | [Animations](./08_Animations.md) | Reanimated, transições, micro-interações |
| 09 | [Offline UX](./09_Offline_UX.md) | Estados de carregamento, download de modelos |
| 10 | [UI API](./10_UI_API.md) | Hooks públicos, facades, contratos TypeScript |

---

## Ordem de Leitura Recomendada

### Leitura rápida (45 min)

```
00 → 01 → 02 → 03 → 05
```

### Leitura completa para implementação

```
01 → 02 → 03 → 04 → 05 → 06 → 07 → 09 → 10
```

### Antes de abrir um PR de UI

```
02 → 06 → 07 → 10
```

---

## Relação com Outras Partes

```mermaid
flowchart LR
    P2[Parte 2<br/>Arquitetura] --> P7[Parte 7<br/>Mobile UI]
    P3[Parte 3<br/>Local AI] --> P7
    P4[Parte 4<br/>Memory Engine] --> P7
    P5[Parte 5<br/>Learning Engine] --> P7
    P8[Parte 8<br/>Data Layer] --> P7
    P7 --> P10[Parte 10<br/>Quality]
```

| Parte | Ligação com Mobile UI |
|-------|----------------------|
| Parte 2 | Contentor Mobile App, regras de dependência |
| Parte 3 | Estados de inferência LLM, progresso de download |
| Parte 4 | Ecrã Review, perfil Digital Twin |
| Parte 5 | Ecrãs Lesson, Exercise, Dashboard |
| Parte 8 | TanStack Query lê repositórios SQLite via hooks |
| Parte 10 | Testes de componentes, snapshots, a11y lint |

---

## Estrutura de Pastas (`apps/mobile`)

```
apps/mobile/
├── app.json                    # Config Expo
├── src/
│   ├── app/                    # Entry (Expo Router ou NavigationContainer)
│   ├── navigation/
│   │   ├── RootNavigator.tsx
│   │   ├── TabNavigator.tsx
│   │   ├── stacks/
│   │   └── linking.ts
│   ├── screens/
│   │   ├── splash/
│   │   ├── onboarding/
│   │   ├── dashboard/
│   │   ├── lesson/
│   │   ├── exercise/
│   │   ├── review/
│   │   ├── profile/
│   │   ├── analytics/
│   │   └── settings/
│   ├── components/
│   │   ├── ui/                 # Primitivos do design system
│   │   ├── learning/           # Componentes pedagógicos
│   │   └── layout/
│   ├── hooks/
│   │   ├── queries/            # TanStack Query
│   │   └── mutations/
│   ├── stores/                 # Zustand (estado efémero UI)
│   ├── theme/
│   │   ├── colors.ts
│   │   ├── typography.ts
│   │   ├── spacing.ts
│   │   └── ThemeProvider.tsx
│   ├── composition/            # DI / wiring de engines
│   └── types/
└── __tests__/
```

---

## Princípios de UI

| Princípio | Descrição |
|-----------|-----------|
| **Offline-first visual** | Nunca mostrar estados que impliquem rede obrigatória |
| **Feedback imediato** | Toda acção do utilizador tem resposta em < 100 ms |
| **Progressive disclosure** | Complexidade pedagógica revelada gradualmente |
| **Consistência** | Componentes do design system; sem estilos ad-hoc |
| **Acessibilidade por defeito** | Labels, contraste e foco em todos os componentes |
| **Performance perceptível** | Skeleton screens; animações a 60 fps |
| **Separação de concerns** | UI não contém lógica de domínio; apenas orquestra hooks |

---

## Glossário (UI)

| Termo | Definição |
|-------|-----------|
| **Screen** | Ecrã completo com rota própria na navegação |
| **Component** | Bloco reutilizável sem rota (botão, card, modal) |
| **Hook** | Função React que expõe dados ou acções à UI |
| **Store (Zustand)** | Estado efémero de UI (modais, tabs, wizard step) |
| **Query (TanStack)** | Cache reactivo de dados persistidos (SQLite) |
| **Facade** | Ponto único de entrada para engines a partir da UI |
| **Skeleton** | Placeholder animado durante carregamento |
| **Dev Client** | Build Expo com módulos nativos (llama.cpp) |

---

## Convenções de Código

- **Nomenclatura de ecrãs**: `PascalCase` + sufixo `Screen` (ex.: `DashboardScreen.tsx`).
- **Nomenclatura de hooks**: prefixo `use` (ex.: `useSession`, `useMasteryProgress`).
- **Estilos**: tokens do tema; proibido hardcode de cores fora de `theme/`.
- **Testes**: React Native Testing Library; cobertura mínima 70% em `components/ui`.
- **i18n**: strings em `src/i18n/pt.json` (MVP só português; estrutura pronta para EN).

---

## Marcos de Implementação (UI)

| Fase | Entregáveis UI |
|------|----------------|
| M1 | Splash, Onboarding, tema base, navegação root |
| M2 | Dashboard, Lesson, Exercise (fluxo mínimo) |
| M3 | Review, Profile, estados offline completos |
| M4 | Analytics, Settings, acessibilidade WCAG AA |
| M5 | Animações polidas, download modelo, polish |

---

## Próximo Documento

[01_Mobile_Architecture.md](./01_Mobile_Architecture.md) — camadas da app mobile e integração com módulos nativos.
