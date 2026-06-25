# M09 — Especificação de UI

> Módulo de engenharia da Fase 2 que transforma a Part 7 (Mobile UI) em especificação **implementável** para o Cursor e para equipas mobile.

---

## Objetivo do Módulo

O M09 define **como a interface do CogniLearn OS deve ser construída**: wireframes ASCII detalhados, tokens de design completos, navegação tipada, catálogo de componentes com props e padrões de UX para estados offline, loading e erros.

Este módulo **não** implementa código React Native — fornece contratos e decisões que `apps/mobile` e `sdk/react-native` devem seguir.

---

## Público-Alvo

| Papel | Documentos prioritários |
|-------|------------------------|
| Mobile Developer | 01, 03, 04, 05 |
| UI/UX Designer | 01, 02, 05 |
| QA | 01, 05 |
| Cursor Agent | **Todos** + M15 |

---

## Mapa de Documentos

| # | Documento | Conteúdo | Linhas alvo |
|---|-----------|----------|-------------|
| 00 | README (este) | Índice e convenções | — |
| 01 | [Wireframes](./01_Wireframes.md) | ASCII de todos os ecrãs MVP | 500+ |
| 02 | [Design Tokens](./02_Design_Tokens.md) | JSON completo de tokens | 450+ |
| 03 | [Navigation](./03_Navigation.md) | Stacks, tabs, deep links | 400+ |
| 04 | [Components](./04_Components.md) | Catálogo com props TypeScript | 500+ |
| 05 | [UX](./05_UX.md) | Offline, loading, erros, a11y | 450+ |

---

## Relação com Fase 1

| Fase 1 | Fase 2 M09 | Evolução |
|--------|------------|----------|
| Part 7 `05_Screens.md` | `01_Wireframes.md` | Todos os ecrãs + estados + variantes |
| Part 7 `02_Design_System.md` | `02_Design_Tokens.md` | JSON exportável, temas, motion |
| Part 7 `03_Navigation.md` | `03_Navigation.md` | Tipos React Navigation v6 |
| Part 7 `06_Component_Library.md` | `04_Components.md` | Props, variantes, acessibilidade |
| Part 7 `09_Offline_UX.md` | `05_UX.md` | Matriz completa de estados |

---

## Stack UI Confirmada

| Camada | Tecnologia | Versão mínima |
|--------|-----------|---------------|
| Framework | React Native | 0.76+ |
| Tooling | Expo SDK | 52+ |
| Navegação | React Navigation | 7.x |
| Estado servidor | TanStack Query | 5.x |
| Estado local | Zustand | 5.x |
| Forms | React Hook Form + Zod | — |
| Animações | Reanimated 3 | — |
| Gestos | Gesture Handler 2 | — |
| Listas | FlashList | — |
| Ícones | Lucide React Native | — |
| Tema | Tokens custom (sem UI kit externo) | — |

**Decisão**: não adoptar NativeWind/Tailwind no MVP — tokens TypeScript + StyleSheet para performance e consistência com monorepo.

---

## Princípios de Design (Invariantes)

### P1 — Conteúdo pedagógico em primeiro lugar

Durante sessões de estudo, o chrome da app (tabs, headers decorativos) deve ser **mínimo**. O utilizador foca no exercício, explicação ou chat do tutor.

### P2 — Feedback imediato, inferência assíncrona

A UI **nunca bloqueia** enquanto o LLM gera. Estados de loading são explícitos com estimativa de tempo e opção de cancelar quando aplicável.

### P3 — Offline é o estado normal

Todos os ecrãs assumem **ausência de rede** por defeito. Indicadores de conectividade são informativos, não alarmistas.

### P4 — Acessibilidade WCAG 2.1 AA

Contraste mínimo 4.5:1 (texto normal), 3:1 (texto grande). Todos os componentes interactivos têm `accessibilityLabel` e suporte a VoiceOver/TalkBack.

### P5 — Tokens, nunca valores mágicos

Proibido hardcode de cores, espaçamentos ou font sizes fora de `theme/`. ESLint rule `no-magic-theme-values` (futuro).

---

## Arquitectura de Pastas UI

```
apps/mobile/src/
├── app/                      # Expo Router (file-based) OU navigation/
│   ├── (auth)/
│   ├── (tabs)/
│   └── _layout.tsx
├── screens/                  # Ecrãs (container components)
│   ├── onboarding/
│   ├── dashboard/
│   ├── lesson/
│   ├── exercise/
│   ├── analytics/
│   ├── profile/
│   └── settings/
├── components/
│   ├── ui/                   # Primitivos (Button, Card, Input)
│   ├── pedagogy/             # MasteryBar, ExerciseCard, TutorBubble
│   ├── layout/               # Screen, Header, TabBar
│   └── feedback/             # Toast, ErrorBoundary, OfflineBanner
├── theme/
│   ├── tokens.json           # Fonte de verdade (gerado de 02_Design_Tokens)
│   ├── colors.ts
│   ├── typography.ts
│   ├── spacing.ts
│   └── index.ts
├── hooks/
│   ├── useTheme.ts
│   ├── useOfflineStatus.ts
│   └── useSession.ts
└── providers/
    ├── ThemeProvider.tsx
    ├── CogniLearnProvider.tsx  # SDK wrapper
    └── QueryProvider.tsx
```

---

## Fluxo de Dados UI ↔ Core

```mermaid
sequenceDiagram
    participant Screen as Screen Component
    participant Hook as useCogniLearn Hook
    participant SDK as sdk/react-native
    participant Core as core/learning-engine

    Screen->>Hook: startSession()
    Hook->>SDK: LearningEngine.startSession()
    SDK->>Core: StartSessionCommand
    Core-->>SDK: SessionState
    SDK-->>Hook: SessionDTO
    Hook-->>Screen: { session, isLoading, error }

    Note over Screen,Core: UI nunca importa core/ directamente
```

**Regra**: `apps/mobile` só importa de `@cognilearn/sdk-react-native` e `@cognilearn/ui-tokens` (futuro). Violação detectada por dependency-cruiser.

---

## Mapa de Ecrãs MVP

| ID | Ecrã | Stack | Tab | RF |
|----|------|-------|-----|-----|
| SCR-001 | Splash | Root | — | — |
| SCR-002 | Welcome | Onboarding | — | RF-001 |
| SCR-003 | Profile Setup | Onboarding | — | RF-001 |
| SCR-004 | PIN Setup | Onboarding | — | RF-002 |
| SCR-005 | Model Download | Onboarding | — | RF-003 |
| SCR-006 | Pack Selection | Onboarding | — | RF-010 |
| SCR-007 | Dashboard | Main | Home | RF-005 |
| SCR-008 | Lesson Intro | Session | — | RF-005 |
| SCR-009 | Tutor Chat | Session | — | RF-003 |
| SCR-010 | Exercise | Session | — | RF-006 |
| SCR-011 | Session Summary | Session | — | RF-008 |
| SCR-012 | Review List | Main | Review | RF-007 |
| SCR-013 | Review Session | Session | — | RF-007 |
| SCR-014 | Analytics | Main | Stats | RF-009 |
| SCR-015 | Profile | Main | Profile | RF-001 |
| SCR-016 | Settings | Settings | — | RF-002 |
| SCR-017 | Pack Manager | Settings | — | RF-010 |
| SCR-018 | Model Manager | Settings | — | RF-003 |
| SCR-019 | Backup/Export | Settings | — | M13 |
| SCR-020 | Lock Screen | Auth | — | RF-002 |

---

## Convenções de Nomenclatura

### Ecrãs

```
screens/{domain}/{ScreenName}Screen.tsx
Exemplo: screens/dashboard/DashboardScreen.tsx
```

### Componentes

```
components/{category}/{ComponentName}.tsx
Exemplo: components/pedagogy/MasteryBar.tsx
```

### Test IDs (E2E Maestro)

```
testID="screen.dashboard"
testID="button.start-session"
testID="exercise.option.0"
```

### Critérios de Aceite UI

```
AC-M09-{doc}-{nn}
Exemplo: AC-M09-01-07 = Wireframes, critério 7
```

---

## Breakpoints e Densidade

| Dispositivo | Largura lógica | Colunas conteúdo | Notas |
|-------------|----------------|------------------|-------|
| Phone small | 320–375 dp | 1 | iPhone SE |
| Phone standard | 376–428 dp | 1 | iPhone 15, Pixel |
| Phone large | 429–480 dp | 1 | Pro Max |
| Tablet | 600+ dp | 2 (futuro) | Fora do MVP |

**MVP**: optimizado para phone portrait. Landscape suportado mas não polido.

---

## Modos de Tema

| Modo | Comportamento |
|------|---------------|
| `system` | Segue OS (default) |
| `light` | Forçado claro |
| `dark` | Forçado escuro |

Persistido em MMKV (`settings.themeMode`). Transição suave 200ms via Reanimated.

---

## Integração com Multi-Agent (M08)

A UI reflecte o agente activo sem expor arquitectura interna:

| Agente | Indicador visual | Componente |
|--------|------------------|------------|
| Teacher | Avatar tutor + bolha azul/roxo | `TutorBubble` |
| Examiner | Badge "Prática" | `ExerciseHeader` |
| Reflection | Ecrã resumo pós-sessão | `SessionSummary` |
| Planner | Card "Próxima lição" | `NextLessonCard` |

O utilizador **não vê** nomes de agentes — apenas papéis pedagógicos.

---

## Performance UI (NFR)

| Métrica | Target | Verificação |
|---------|--------|-------------|
| Time to Interactive (cold) | < 3s | Sem modelo LLM |
| Frame rate durante scroll | 60 fps | FlashList |
| Re-render sessão | < 16ms | React.memo + selectors |
| Bundle JS inicial | < 5 MB | Metro analyse |
| Tamanho assets onboarding | < 2 MB | WebP |

---

## Checklist de Implementação por Ecrã

Para cada ecrã em `01_Wireframes.md`:

- [ ] Wireframe ASCII revisto
- [ ] Estados: loading, empty, error, success
- [ ] Props de navegação tipadas (`03_Navigation.md`)
- [ ] Componentes listados (`04_Components.md`)
- [ ] testIDs para E2E
- [ ] accessibilityLabel em todos os interactivos
- [ ] Suporte dark mode
- [ ] Comportamento offline documentado (`05_UX.md`)
- [ ] AC-M09-xx associados

---

## Critérios de Aceite do Módulo

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M09-00-01 | Todos os 20 ecrãs MVP têm wireframe | Revisão doc |
| AC-M09-00-02 | tokens.json válido e importável | Script validate-tokens |
| AC-M09-00-03 | Navegação type-safe sem `any` | tsc --noEmit |
| AC-M09-00-04 | Catálogo ≥ 40 componentes documentados | Contagem |
| AC-M09-00-05 | Matriz UX cobre 100% ecrãs | Revisão 05_UX |

---

## Referências Cruzadas

| Módulo | Ligação |
|--------|---------|
| M08 Multi-Agent | Mensagens do tutor na UI |
| M10 Knowledge Packs | Pack cards no onboarding |
| M11 Testing | E2E Maestro flows |
| M13 Segurança | Lock screen, export UI |
| M15 Cursor Guide | Prompts sprint F6 (UI) |

---

## Histórico de Versões

| Versão | Data | Alterações |
|--------|------|------------|
| 1.0.0 | 2025-06 | Versão inicial Fase 2 |

---

*Próximo passo: [01_Wireframes.md](./01_Wireframes.md)*
