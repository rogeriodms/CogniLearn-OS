# M09-01 — Wireframes ASCII (MVP)

> Wireframes detalhados para **todos os 20 ecrãs MVP** (SCR-001 a SCR-020), incluindo estados **loading**, **empty**, **error** e **success**. Documento implementável para `apps/mobile/src/screens/`.

---

## 1. Objetivo e Escopo

### 1.1 Objetivo

Fornecer referência visual unificada para implementação mobile: layout, hierarquia, componentes e transições de estado — sem dependência de Figma no MVP.

### 1.2 Convenções

| Símbolo | Significado |
|---------|-------------|
| `[ Botão ]` | Acção primária ou secundária |
| `┌─┐` | Contentor / card |
| `████` | Barra de progresso preenchida |
| `░░░░` | Barra vazia / skeleton |
| `←` | Back navigation |
| `●○○` | Indicador de passo |
| `ⓘ` | Informação auxiliar |
| `✓` / `✗` | Feedback correcto / incorrecto |

### 1.3 Dimensões de Referência

- Viewport: **375 × 812 dp** (iPhone 15 base)
- Safe area top: 47 dp | bottom: 34 dp
- Tab bar height: 56 dp + inset

---

## 2. Mapa de Navegação dos Ecrãs

```mermaid
flowchart TD
    SCR001[SCR-001 Splash] --> SCR002[SCR-002 Welcome]
    SCR002 --> SCR003[SCR-003 Profile Setup]
    SCR003 --> SCR004[SCR-004 PIN Setup]
    SCR004 --> SCR005[SCR-005 Model Download]
    SCR005 --> SCR006[SCR-006 Pack Selection]
    SCR006 --> SCR007[SCR-007 Dashboard]
    SCR007 --> SCR008[SCR-008 Lesson Intro]
    SCR008 --> SCR009[SCR-009 Tutor Chat]
    SCR008 --> SCR010[SCR-010 Exercise]
    SCR010 --> SCR011[SCR-011 Session Summary]
    SCR007 --> SCR012[SCR-012 Review List]
    SCR012 --> SCR013[SCR-013 Review Session]
    SCR007 --> SCR014[SCR-014 Analytics]
    SCR007 --> SCR015[SCR-015 Profile]
    SCR015 --> SCR016[SCR-016 Settings]
    SCR016 --> SCR017[SCR-017 Pack Manager]
    SCR016 --> SCR018[SCR-018 Model Manager]
    SCR016 --> SCR019[SCR-019 Backup Export]
    SCR001 --> SCR020[SCR-020 Lock Screen]
    SCR020 --> SCR007
```

---

## 3. SCR-001 — Splash

**Rota**: `Root/Splash` | **Stack**: Root | **RF**: —

### 3.1 Propósito

Bootstrap: SQLite, migrações Drizzle, MMKV, verificação onboarding.

### 3.2 Wireframe — Loading (default)

```
┌─────────────────────────────┐
│                             │
│                             │
│      ┌───────────────┐      │
│      │   ◉ CogniLearn │      │
│      │      OS        │      │
│      └───────────────┘      │
│                             │
│   Sistema de Aprendizagem   │
│        Personalizada        │
│                             │
│         ○ ○ ○               │
│    A preparar ambiente...   │
│                             │
│                             │
└─────────────────────────────┘
```

### 3.3 Wireframe — Error

```
┌─────────────────────────────┐
│                             │
│      ┌───────────────┐      │
│      │   ◉ CogniLearn │      │
│      └───────────────┘      │
│                             │
│   ⚠ Não foi possível        │
│   inicializar a base        │
│   de dados local.           │
│                             │
│   [ Tentar novamente ]      │
│   [ Exportar logs ]         │
│                             │
└─────────────────────────────┘
```

### 3.4 Wireframe — Success (transição)

Fade 200ms → Onboarding ou Main (sem animação longa).

### 3.5 Componentes

| Componente | testID |
|------------|--------|
| `LoadingIndicator` | `splash.loading` |
| `Button` retry | `button.splash.retry` |
| Logo | `splash.logo` |

### 3.6 AC

| ID | Critério |
|----|----------|
| AC-M09-01-01 | Splash navega em ≤ 5s sem download LLM |
| AC-M09-01-02 | Error mostra retry + export logs |
| AC-M09-01-03 | Não exibe tab bar |

---

## 4. SCR-002 — Welcome

**Rota**: `Onboarding/Welcome` | **RF**: RF-001

### 4.1 Wireframe — Success (default)

```
┌─────────────────────────────┐
│                    ●○○○○    │
│                             │
│   ┌─────────────────────┐   │
│   │  Ilustração:        │   │
│   │  estudante + tutor  │   │
│   │  IA offline         │   │
│   └─────────────────────┘   │
│                             │
│   Aprende no teu ritmo,     │
│   100% no teu dispositivo   │
│                             │
│   ✓ Privacidade total       │
│   ✓ Funciona offline        │
│   ✓ Tutor IA local          │
│                             │
│   [ Começar ]               │
│                             │
│   Já tens conta? Entrar     │
└─────────────────────────────┘
```

### 4.2 Wireframe — Loading

Ilustração substituída por `Skeleton` 240×180 dp; botão disabled.

### 4.3 Wireframe — Empty

N/A — ecrã estático.

### 4.4 AC

| ID | Critério |
|----|----------|
| AC-M09-01-04 | CTA "Começar" navega para Profile Setup |
| AC-M09-01-05 | Indicador passo 1/5 visível |

---

## 5. SCR-003 — Profile Setup

**Rota**: `Onboarding/ProfileSetup` | **RF**: RF-001

### 5.1 Wireframe — Success (formulário)

```
┌─────────────────────────────┐
│ ←                ●●○○○      │
│                             │
│   Como te chamas?           │
│   ┌─────────────────────┐   │
│   │ Maria               │   │
│   └─────────────────────┘   │
│                             │
│   Objectivo principal       │
│   (●) Inglês                │
│   ( ) Programação           │
│   ( ) Certificação AWS      │
│   ( ) Outro                 │
│                             │
│   Meta diária               │
│   15 min                    │
│   ────────●──────────       │
│                             │
│   [ Continuar ]             │
└─────────────────────────────┘
```

### 5.2 Wireframe — Error (validação)

```
│   Como te chamas?           │
│   ┌─────────────────────┐   │
│   │                     │   │
│   └─────────────────────┘   │
│   ⚠ Indica o teu nome       │
```

### 5.3 Wireframe — Loading (submit)

Botão `[ Continuar ]` → `[ ○ A guardar... ]` disabled.

### 5.4 Persistência

Cria `learners`, `goals`, `settings` iniciais via SDK.

### 5.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-06 | Nome obrigatório min 2 chars |
| AC-M09-01-07 | Meta diária 5–120 min |

---

## 6. SCR-004 — PIN Setup

**Rota**: `Onboarding/PinSetup` | **RF**: RF-002

### 6.1 Wireframe — Success

```
┌─────────────────────────────┐
│ ←                ●●●○○      │
│                             │
│   Protege a tua conta       │
│   com um PIN de 4 dígitos   │
│                             │
│         ○ ○ ○ ○             │
│         ● ● ○ ○             │
│                             │
│   ┌───┬───┬───┐             │
│   │ 1 │ 2 │ 3 │             │
│   ├───┼───┼───┤             │
│   │ 4 │ 5 │ 6 │             │
│   ├───┼───┼───┤             │
│   │ 7 │ 8 │ 9 │             │
│   ├───┼───┼───┤             │
│   │   │ 0 │ ⌫ │             │
│   └───┴───┴───┘             │
│                             │
│   [ Saltar por agora ]      │
└─────────────────────────────┘
```

### 6.2 Wireframe — Confirm PIN (passo 2)

```
│   Confirma o PIN            │
│         ● ● ● ●             │
│   ⚠ Os PINs não coincidem   │
```

### 6.3 Wireframe — Error

```
│   ⚠ Não foi possível        │
│   guardar o PIN             │
│   [ Tentar novamente ]      │
```

### 6.4 AC

| ID | Critério |
|----|----------|
| AC-M09-01-08 | PIN 4 dígitos ou skip |
| AC-M09-01-09 | Teclado numérico custom 44×44 pt |

---

## 7. SCR-005 — Model Download

**Rota**: `Onboarding/ModelDownload` | **RF**: RF-003

### 7.1 Wireframe — Idle

```
┌─────────────────────────────┐
│ ←                ●●●●○      │
│                             │
│   Modelo de IA local        │
│                             │
│   ┌─────────────────────┐   │
│   │ Qwen3 4B Instruct   │   │
│   │ ~2.4 GB · Q4_K_M    │   │
│   │ Recomendado         │   │
│   └─────────────────────┘   │
│                             │
│   Necessário para o tutor   │
│   personalizado offline.    │
│                             │
│   [ Descarregar ]           │
│   [ Saltar (modo limitado)] │
└─────────────────────────────┘
```

### 7.2 Wireframe — Loading (downloading)

```
│   A descarregar modelo...   │
│   ████████░░░░░░░░  62%     │
│   1.5 GB / 2.4 GB           │
│   ~3 min restantes          │
│                             │
│   [ Pausar ]                │
```

### 7.3 Wireframe — Paused

```
│   Download pausado          │
│   ████████░░░░░░░░  62%     │
│   [ Continuar ]             │
│   [ Cancelar ]              │
```

### 7.4 Wireframe — Error

```
│   ⚠ Espaço insuficiente     │
│   Precisas de 2.5 GB livres │
│   [ Abrir definições ]      │
│   [ Tentar novamente ]      │
```

### 7.5 Wireframe — Success

```
│   ✓ Modelo instalado        │
│   [ Continuar ]             │
```

### 7.6 AC

| ID | Critério |
|----|----------|
| AC-M09-01-10 | Progresso bytes exactos |
| AC-M09-01-11 | Resume após kill app |
| AC-M09-01-12 | Skip activa modo sem tutor LLM |

---

## 8. SCR-006 — Pack Selection

**Rota**: `Onboarding/PackSelection` | **RF**: RF-010

### 8.1 Wireframe — Success

```
┌─────────────────────────────┐
│                  ●●●●●      │
│                             │
│   Escolhe o teu primeiro    │
│   pacote de conhecimento    │
│                             │
│   ┌─────────┐ ┌─────────┐   │
│   │ 🇬🇧     │ │ 📦      │   │
│   │ Inglês  │ │ Node.js │   │
│   │ B1      │ │ Básico  │   │
│   │ 45 MB   │ │ 32 MB   │   │
│   │   ✓     │ │         │   │
│   └─────────┘ └─────────┘   │
│   ┌─────────┐ ┌─────────┐   │
│   │ AWS     │ │ AI      │   │
│   │ Cloud   │ │ Basics  │   │
│   └─────────┘ └─────────┘   │
│                             │
│   [ Instalar e começar ]    │
└─────────────────────────────┘
```

### 8.2 Wireframe — Loading (install)

```
│   A instalar: Inglês B1     │
│   ████████████░░░░  75%     │
│   A indexar conteúdo...     │
```

### 8.3 Wireframe — Empty

```
│   Nenhum pack disponível    │
│   Verifica a instalação.    │
│   [ Tentar novamente ]      │
```

### 8.4 Wireframe — Error

```
│   ⚠ Falha ao instalar pack  │
│   Checksum inválido         │
│   [ Tentar novamente ]      │
```

### 8.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-13 | Selecção single-select |
| AC-M09-01-14 | Instalação dispara RAG index |

---

## 9. SCR-007 — Dashboard

**Rota**: `HomeTab/Dashboard` | **Tab**: Home | **RF**: RF-005

### 9.1 Wireframe — Success

```
┌─────────────────────────────┐
│ ☰  CogniLearn    🔥 7 dias  │
├─────────────────────────────┤
│   Olá, Maria!               │
│                             │
│   ┌─ Continuar ───────────┐ │
│   │ Lição 3: Past Simple  │ │
│   │ ████████░░  80%       │ │
│   │ [ Continuar ]         │ │
│   └───────────────────────┘ │
│                             │
│   Hoje                      │
│   ┌────┐ ┌────┐ ┌────┐     │
│   │ 12 │ │ 3  │ │ 85%│     │
│   │ min│ │rev.│ │acc.│     │
│   └────┘ └────┘ └────┘     │
│                             │
│   Revisões pendentes (3)    │
│   • Travel vocabulary       │
│   • Grammar: articles       │
│   [ Ver todas ]             │
│                             │
│   Objectivo diário          │
│   ██████████░░  12/15 min   │
├─────────────────────────────┤
│ 🏠    🔄    📚    ☰         │
└─────────────────────────────┘
```

### 9.2 Wireframe — Loading

```
│   ████████████              │
│   ┌─────────────────────┐   │
│   │ ████████████████    │   │
│   │ ████████░░░░░░░░    │   │
│   └─────────────────────┘   │
│   ┌───┐ ┌───┐ ┌───┐         │
│   │░░░│ │░░░│ │░░░│         │
```

### 9.3 Wireframe — Empty (sem pack)

```
│   📦                        │
│   Ainda não tens packs      │
│   Instala o teu primeiro    │
│   pacote de conhecimento.   │
│   [ Ir à Biblioteca ]       │
```

### 9.4 Wireframe — Empty (sem sessão)

```
│   🎯                        │
│   Pronto para começar?      │
│   [ Começar primeira lição ]│
```

### 9.5 Wireframe — Error

```
│   ⚠ Não foi possível        │
│   carregar o dashboard      │
│   [ Tentar novamente ]      │
```

### 9.6 AC

| ID | Critério |
|----|----------|
| AC-M09-01-15 | Pull-to-refresh invalida queries |
| AC-M09-01-16 | Streak badge visível |
| AC-M09-01-17 | KPI cards acessíveis |

---

## 10. SCR-008 — Lesson Intro

**Rota**: `HomeTab/Lesson` | **RF**: RF-005

### 10.1 Wireframe — Success

```
┌─────────────────────────────┐
│ ←  Lição 3        ●●○○ 3/8  │
├─────────────────────────────┤
│   Past Simple               │
│   ─────────────────         │
│                             │
│   O Past Simple usa-se para │
│   acções completas no       │
│   passado...                │
│                             │
│   [Bloco markdown]          │
│                             │
│   💡 Exemplo                │
│   "I visited London"        │
│                             │
├─────────────────────────────┤
│   [ 💬 Perguntar ao tutor ] │
│   [ Próximo exercício → ]   │
└─────────────────────────────┘
```

### 10.2 Wireframe — Loading

`LessonSkeleton`: 3 blocos texto + card exemplo.

### 10.3 Wireframe — Error

```
│   ⚠ Lição não encontrada    │
│   [ Voltar ao início ]      │
```

### 10.4 Tab bar

**Oculta** durante sessão activa.

### 10.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-18 | Progress dots 3/8 |
| AC-M09-01-19 | Markdown renderiza listas e código |

---

## 11. SCR-009 — Tutor Chat

**Rota**: `HomeTab/TutorChat` (modal/sheet) | **RF**: RF-003

### 11.1 Wireframe — Success (conversa)

```
┌─────────────────────────────┐
│   Tutor IA             [ X ]│
├─────────────────────────────┤
│                             │
│   ┌─────────────────────┐   │
│   │ Quando uso "did"?   │   │  ← user
│   └─────────────────────┘   │
│                             │
│   ┌─────────────────────┐   │
│   │ Usa "did" + base    │   │  ← tutor
│   │ form para perguntas │   │
│   │ e negativas...      │   │
│   └─────────────────────┘   │
│                             │
├─────────────────────────────┤
│ ┌───────────────────┐ [ ➤ ] │
│ │ Nova pergunta...  │       │
│ └───────────────────┘       │
└─────────────────────────────┘
```

### 11.2 Wireframe — Loading (inferência)

```
│   ┌─────────────────────┐   │
│   │ ● ● ● a pensar...   │   │
│   └─────────────────────┘   │
│   [ Cancelar geração ]      │
```

### 11.3 Wireframe — Error (modelo não carregado)

```
│   ⚠ Tutor indisponível      │
│   Instala o modelo de IA    │
│   [ Ir ao gestor de modelos]│
```

### 11.4 Wireframe — Empty

```
│   Pergunta o que quiseres   │
│   sobre esta lição.         │
```

### 11.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-20 | Typing indicator durante LLM |
| AC-M09-01-21 | Cancelar aborta stream |

---

## 12. SCR-010 — Exercise

**Rota**: `HomeTab/Exercise` | **RF**: RF-006

### 12.1 Wireframe — Success (múltipla escolha)

```
┌─────────────────────────────┐
│   Exercício 3/8             │
│   ████████░░░░░░░░          │
├─────────────────────────────┤
│   Completa a frase:         │
│                             │
│   She ___ to school         │
│   yesterday.                │
│                             │
│   ┌─────────────────────┐   │
│   │ A) go               │   │
│   └─────────────────────┘   │
│   ┌─────────────────────┐   │
│   │ B) went             │   │  ← selected
│   └─────────────────────┘   │
│   ┌─────────────────────┐   │
│   │ C) goes             │   │
│   └─────────────────────┘   │
│                             │
│   [ Verificar ]             │
└─────────────────────────────┘
```

### 12.2 Wireframe — Feedback correcto

```
│   ✓ Correcto!               │
│   "Went" é o passado de go. │
│   [ Próximo ]               │
```

### 12.3 Wireframe — Feedback incorrecto

```
│   ✗ Incorrecto              │
│   A forma correcta é went.  │
│   [ Explicação do tutor ]   │
│   [ Tentar similar ]        │
```

### 12.4 Wireframe — Loading

Skeleton opções × 3 + barra progresso animada.

### 12.5 Wireframe — Error

```
│   ⚠ Exercício indisponível  │
│   [ Saltar ] [ Tentar ]     │
```

### 12.6 AC

| ID | Critério |
|----|----------|
| AC-M09-01-22 | Opções min 44pt altura |
| AC-M09-01-23 | Anuncia correcto/incorrecto a11y |

---

## 13. SCR-011 — Session Summary

**Rota**: `HomeTab/SessionSummary` | **RF**: RF-008

### 13.1 Wireframe — Success

```
┌─────────────────────────────┐
│                             │
│   🎉 Lição completa!        │
│                             │
│   Precisão: 85% (6/7)       │
│   Tempo: 12 min             │
│   +5% mastery em Grammar    │
│                             │
│   ┌─────────────────────┐   │
│   │ 💭 Reflexão         │   │
│   │ O que foi mais      │   │
│   │ difícil hoje?       │   │
│   └─────────────────────┘   │
│                             │
│   3 revisões agendadas      │
│                             │
│   [ Voltar ao início ]      │
│   [ Próxima lição ]          │
└─────────────────────────────┘
```

### 13.2 Wireframe — Loading

```
│         ○ ○ ○               │
│   A calcular resultados...    │
```

### 13.3 Wireframe — Error

```
│   ⚠ Resumo parcial          │
│   Os teus resultados foram  │
│   guardados localmente.     │
│   [ Voltar ao início ]      │
```

### 13.4 AC

| ID | Critério |
|----|----------|
| AC-M09-01-24 | Mostra mastery delta |
| AC-M09-01-25 | Agenda revisões visível |

---

## 14. SCR-012 — Review List

**Rota**: `ReviewTab/ReviewList` | **Tab**: Review | **RF**: RF-007

### 14.1 Wireframe — Success

```
┌─────────────────────────────┐
│   Revisões                  │
├─────────────────────────────┤
│   Hoje (3)                  │
│   ┌─────────────────────────┐│
│   │ Travel vocabulary  Alta ││
│   │ Due: hoje               ││
│   └─────────────────────────┘│
│   ┌─────────────────────────┐│
│   │ Articles a/an/the       ││
│   │ Due: hoje               ││
│   └─────────────────────────┘│
│                             │
│   Esta semana (5)           │
│   ...                       │
│                             │
│   [ Iniciar sessão (3) ]    │
├─────────────────────────────┤
│ 🏠    🔄    📚    ☰         │
└─────────────────────────────┘
```

### 14.2 Wireframe — Empty

```
│   ✨                        │
│   Estás em dia!             │
│   Nenhuma revisão pendente. │
│   [ Estudar nova lição ]    │
```

### 14.3 Wireframe — Loading

Lista de 3 `SkeletonCard`.

### 14.4 Wireframe — Error

```
│   ⚠ Erro ao carregar        │
│   [ Tentar novamente ]      │
```

### 14.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-26 | Badge tab = count due |
| AC-M09-01-27 | Secções Hoje / Semana |

---

## 15. SCR-013 — Review Session

**Rota**: `ReviewTab/ReviewSession` | **RF**: RF-007

### 15.1 Wireframe — Front (flashcard)

```
┌─────────────────────────────┐
│ ←  Revisão        1 / 3     │
├─────────────────────────────┤
│                             │
│                             │
│       "To embark"           │
│                             │
│                             │
│       [ Revelar ]           │
│                             │
│                             │
└─────────────────────────────┘
```

### 15.2 Wireframe — Back (avaliação)

```
│       Embarcar, iniciar     │
│                             │
│   Quão bem te lembraste?    │
│                             │
│   [1] [2] [3] [4] [5]       │
│   Difícil    Fácil          │
```

### 15.3 Wireframe — Loading

Card central skeleton 280×160.

### 15.4 Wireframe — Success (fim)

```
│   ✓ Sessão completa!        │
│   3/3 revisadas             │
│   [ Voltar ]                │
```

### 15.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-28 | Quality 1-5 actualiza SM-2 |
| AC-M09-01-29 | Gestos swipe opcional futuro |

---

## 16. SCR-014 — Analytics

**Rota**: `MoreTab/Analytics` | **Tab**: Stats | **RF**: RF-009

### 16.1 Wireframe — Success

```
┌─────────────────────────────┐
│ ←  Progresso    [ Semana ▼]│
├─────────────────────────────┤
│   Tempo de estudo           │
│   ┌─────────────────────────┐│
│   │  ▂▄▆█▃▅▂▄              ││
│   │  M T W T F S S          ││
│   └─────────────────────────┘│
│                             │
│   Mastery por tópico        │
│   Grammar     ████████ 78%  │
│   Vocabulary  ██████░░ 65%  │
│   Listening   ████░░░░ 45%  │
│                             │
│   Actividade recente        │
│   • Lição 3 — hoje          │
│   • 5 revisões — ontem      │
├─────────────────────────────┤
│ 🏠    🔄    📚    ☰         │
└─────────────────────────────┘
```

### 16.2 Wireframe — Empty

```
│   📊                        │
│   Ainda não há dados        │
│   Completa a primeira lição │
│   [ Ir ao início ]          │
```

### 16.3 Wireframe — Loading

Gráfico skeleton + 3 barras mastery.

### 16.4 Wireframe — Error

```
│   ⚠ Dados indisponíveis     │
│   [ Tentar novamente ]      │
```

### 16.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-30 | Períodos semana/mês/ano |
| AC-M09-01-31 | 100% dados locais |

---

## 17. SCR-015 — Profile

**Rota**: `MoreTab/Profile` | **RF**: RF-001

### 17.1 Wireframe — Success

```
┌─────────────────────────────┐
│   Perfil                    │
├─────────────────────────────┤
│        ( Avatar )           │
│        Maria                │
│        Aprendiz desde Jan 25│
│                             │
│   Digital Twin (resumo)     │
│   ┌─────────────────────────┐│
│   │ Forte: vocabulary       ││
│   │ Melhorar: grammar       ││
│   │ Estilo: visual+prática  ││
│   └─────────────────────────┘│
│                             │
│   Estatísticas              │
│   • 45 lições completas     │
│   • 12 dias streak          │
│   • 320 exercícios          │
│                             │
│   [ Editar perfil ]         │
├─────────────────────────────┤
│ 🏠    🔄    📚    ☰         │
└─────────────────────────────┘
```

### 17.2 Wireframe — Loading

Avatar skeleton + 2 cards.

### 17.3 Wireframe — Error

```
│   ⚠ Perfil indisponível     │
│   [ Tentar novamente ]      │
```

### 17.4 AC

| ID | Critério |
|----|----------|
| AC-M09-01-32 | Twin summary do SDK |
| AC-M09-01-33 | Editar navega Profile Setup modal |

---

## 18. SCR-016 — Settings

**Rota**: `MoreTab/Settings` | **RF**: RF-002

### 18.1 Wireframe — Success

```
┌─────────────────────────────┐
│ ←  Definições               │
├─────────────────────────────┤
│   Aparência                 │
│   Tema           [ Sistema ▼]│
│                             │
│   Estudo                    │
│   Meta diária    [ 15 min ] │
│   Lembretes      [ ON  ]    │
│                             │
│   Segurança                 │
│   PIN            [ Alterar ]│
│   Bloqueio auto  [ 5 min ▼]│
│                             │
│   Modelo IA                 │
│   Estado: ✓ Carregado       │
│   [ Gestor de modelos → ]   │
│                             │
│   Dados                     │
│   Espaço: 3.2 GB            │
│   [ Backup ] [ Restaurar ]  │
│                             │
│   Sobre                     │
│   Versão 1.0.0              │
│   [ Licenças ]              │
└─────────────────────────────┘
```

### 18.2 Wireframe — Loading

Lista settings skeleton × 8 rows.

### 18.3 AC

| ID | Critério |
|----|----------|
| AC-M09-01-34 | Tema persiste MMKV |
| AC-M09-01-35 | Links para SCR-017/018/019 |

---

## 19. SCR-017 — Pack Manager

**Rota**: `Settings/PackManager` | **RF**: RF-010

### 19.1 Wireframe — Success

```
┌─────────────────────────────┐
│ ←  Pacotes instalados       │
├─────────────────────────────┤
│   ┌─────────────────────────┐│
│   │ 🇬🇧 Inglês B1    ✓ Activo││
│   │ 45 MB · v1.2.0          ││
│   │ [ Desactivar ] [ Remover]││
│   └─────────────────────────┘│
│   ┌─────────────────────────┐│
│   │ Node.js Básico           ││
│   │ 32 MB · v1.0.0           ││
│   │ [ Activar ]              ││
│   └─────────────────────────┘│
│                             │
│   [ + Adicionar pack ]      │
└─────────────────────────────┘
```

### 19.2 Wireframe — Empty

```
│   Nenhum pack instalado     │
│   [ Explorar packs ]        │
```

### 19.3 Wireframe — Loading (remove)

Row com spinner inline.

### 19.4 Wireframe — Error

```
│   ⚠ Falha ao remover pack   │
│   [ Tentar novamente ]      │
```

### 19.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-36 | Confirm dialog antes remove |
| AC-M09-01-37 | Um pack activo por domínio MVP |

---

## 20. SCR-018 — Model Manager

**Rota**: `Settings/ModelManager` | **RF**: RF-003

### 20.1 Wireframe — Success

```
┌─────────────────────────────┐
│ ←  Modelos de IA            │
├─────────────────────────────┤
│   Instalado                 │
│   ┌─────────────────────────┐│
│   │ Qwen3 4B Instruct       ││
│   │ 2.4 GB · ✓ Carregado    ││
│   │ [ Descarregar ]         ││
│   └─────────────────────────┘│
│                             │
│   Disponível                │
│   ┌─────────────────────────┐│
│   │ Qwen3 4B Q5 (maior)     ││
│   │ 3.1 GB                  ││
│   │ [ Descarregar ]         ││
│   └─────────────────────────┘│
└─────────────────────────────┘
```

### 20.2 Wireframe — Loading (load model)

```
│   A carregar modelo...      │
│   ████████░░░░░░  60%       │
│   ~8 segundos               │
```

### 20.3 Wireframe — Empty

```
│   Nenhum modelo instalado   │
│   [ Descarregar Qwen3 4B ]  │
```

### 20.4 Wireframe — Error

```
│   ⚠ Falha ao carregar       │
│   Memória insuficiente      │
│   [ Tentar novamente ]      │
```

### 20.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-38 | Unload liberta RAM |
| AC-M09-01-39 | Progress load overlay |

---

## 21. SCR-019 — Backup / Export

**Rota**: `Settings/BackupExport` | **RF**: M13

### 21.1 Wireframe — Success

```
┌─────────────────────────────┐
│ ←  Backup e exportação      │
├─────────────────────────────┤
│   Último backup             │
│   12 Jun 2025 · 156 MB      │
│                             │
│   [ Criar backup ]          │
│                             │
│   Restaurar                 │
│   ┌─────────────────────────┐│
│   │ Seleccionar ficheiro... ││
│   └─────────────────────────┘│
│   [ Restaurar ]             │
│                             │
│   Exportar dados (CSV)        │
│   [ Exportar analytics ]    │
│                             │
│   ⚠ Restaurar substitui     │
│   todos os dados locais     │
└─────────────────────────────┘
```

### 21.2 Wireframe — Loading (backup)

```
│   A criar backup...         │
│   ████████████░░░░  80%     │
│   A encriptar...            │
```

### 21.3 Wireframe — Success (complete)

```
│   ✓ Backup criado           │
│   cognilearn-backup.enc     │
│   [ Partilhar ]             │
```

### 21.4 Wireframe — Error

```
│   ⚠ Backup falhou           │
│   Espaço insuficiente       │
│   [ Tentar novamente ]      │
```

### 21.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-40 | Backup AES-256 |
| AC-M09-01-41 | Confirm antes restore |

---

## 22. SCR-020 — Lock Screen

**Rota**: `Auth/Lock` | **RF**: RF-002

### 22.1 Wireframe — Success (locked)

```
┌─────────────────────────────┐
│                             │
│      ┌───────────────┐      │
│      │   ◉ CogniLearn │      │
│      └───────────────┘      │
│                             │
│   Introduz o PIN            │
│         ○ ○ ○ ○             │
│                             │
│   ┌───┬───┬───┐             │
│   │ 1 │ 2 │ 3 │             │
│   ├───┼───┼───┤             │
│   │ 4 │ 5 │ 6 │             │
│   ├───┼───┼───┤             │
│   │ 7 │ 8 │ 9 │             │
│   ├───┼───┼───┤             │
│   │   │ 0 │ ⌫ │             │
│   └───┴───┴───┘             │
│                             │
│   [ Usar biometria 👆 ]     │
└─────────────────────────────┘
```

### 22.2 Wireframe — Error (PIN wrong)

```
│         ○ ○ ○ ○             │
│   ⚠ PIN incorrecto          │
│   2 tentativas restantes    │
```

### 22.3 Wireframe — Loading (unlock)

```
│         ● ● ● ○             │
│   A desbloquear...          │
```

### 22.4 Wireframe — Error (locked out)

```
│   ⚠ Conta bloqueada         │
│   Aguarda 30 segundos       │
│   ou reinicia a app         │
```

### 22.5 AC

| ID | Critério |
|----|----------|
| AC-M09-01-42 | Biometria se disponível |
| AC-M09-01-43 | Lock após background timeout |
| AC-M09-01-44 | 5 falhas → cooldown 30s |

---

## 23. Matriz Resumo de Estados

| Ecrã | Loading | Empty | Error | Success |
|------|---------|-------|-------|---------|
| SCR-001 | ✓ default | — | ✓ | transição |
| SCR-002 | ✓ skeleton | — | — | ✓ |
| SCR-003 | ✓ submit | — | ✓ validação | ✓ |
| SCR-004 | ✓ save | — | ✓ | ✓ |
| SCR-005 | ✓ download | — | ✓ | ✓ |
| SCR-006 | ✓ install | ✓ | ✓ | ✓ |
| SCR-007 | ✓ skeleton | ✓×2 | ✓ | ✓ |
| SCR-008 | ✓ skeleton | — | ✓ | ✓ |
| SCR-009 | ✓ typing | ✓ | ✓ | ✓ |
| SCR-010 | ✓ skeleton | — | ✓ | ✓ feedback |
| SCR-011 | ✓ calc | — | ✓ | ✓ |
| SCR-012 | ✓ list | ✓ | ✓ | ✓ |
| SCR-013 | ✓ card | — | — | ✓ fim |
| SCR-014 | ✓ chart | ✓ | ✓ | ✓ |
| SCR-015 | ✓ | — | ✓ | ✓ |
| SCR-016 | ✓ | — | — | ✓ |
| SCR-017 | ✓ inline | ✓ | ✓ | ✓ |
| SCR-018 | ✓ load | ✓ | ✓ | ✓ |
| SCR-019 | ✓ backup | — | ✓ | ✓ |
| SCR-020 | ✓ unlock | — | ✓×2 | ✓ |

---

## 24. Critérios de Aceite do Documento

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M09-01-00 | 20 ecrãs documentados | Contagem SCR-001–020 |
| AC-M09-01-00b | Cada ecrã tem ≥ 3 estados | Matriz §23 |
| AC-M09-01-00c | testIDs referenciados | §3–§22 |
| AC-M09-01-00d | Diagrama navegação Mermaid | §2 |

---

## 25. Referências

| Documento | Ligação |
|-----------|---------|
| M09 `03_Navigation.md` | Rotas tipadas |
| M09 `04_Components.md` | Componentes usados |
| M09 `05_UX.md` | Padrões de estado |
| Part 7 `05_Screens.md` | Origem Fase 1 |

---

*Versão 1.0.0 — Junho 2025*
