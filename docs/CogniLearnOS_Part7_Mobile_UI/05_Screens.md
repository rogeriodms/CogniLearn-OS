# Ecrãs (Screens)

## Objetivo

Documentar todos os **ecrãs da app mobile** com descrições de wireframe, conteúdo, acções do utilizador, estados (loading/empty/error) e ligações à navegação.

---

## Mapa de Ecrãs

```mermaid
flowchart TD
    Splash --> Onboarding
    Onboarding --> Dashboard
    Dashboard --> Lesson
    Lesson --> Exercise
    Exercise --> SessionSummary
    SessionSummary --> Dashboard
    Dashboard --> ReviewList
    ReviewList --> ReviewSession
    Dashboard --> Profile
    Dashboard --> Analytics
    Dashboard --> Settings
```

---

## 1. Splash Screen

### Propósito

Ecrã de arranque enquanto a app inicializa SQLite, executa migrações e carrega preferências MMKV.

### Wireframe (ASCII)

```
┌─────────────────────────────┐
│                             │
│         [Logo CogniLearn]   │
│                             │
│     Sistema de Aprendizagem │
│         Personalizada       │
│                             │
│      ○ ○ ○  (spinner)       │
│     A preparar...           │
│                             │
└─────────────────────────────┘
```

### Elementos

| Zona | Componente | Dados |
|------|------------|-------|
| Centro | Logo + tagline | Estático |
| Inferior | `LoadingIndicator` + mensagem | Fase bootstrap |

### Estados

| Estado | UI |
|--------|-----|
| Loading | Spinner + "A preparar base de dados..." |
| Error | Mensagem + botão "Tentar novamente" + "Exportar logs" |
| Success | Navega para Onboarding ou Dashboard (sem animação longa) |

### Duração máxima

5 segundos até primeira navegação (sem download de modelo).

---

## 2. Onboarding (Stack)

### 2.1 Welcome

```
┌─────────────────────────────┐
│  Ilustração: estudante + IA │
│                             │
│  Aprende no teu ritmo,      │
│  100% no teu dispositivo    │
│                             │
│  • Privacidade total        │
│  • Funciona offline         │
│  • Tutor IA local           │
│                             │
│  [ Começar ]                │
└─────────────────────────────┘
```

### 2.2 Profile Setup

```
┌─────────────────────────────┐
│  Como te chamas?            │
│  ┌─────────────────────┐  │
│  │ Nome                │  │
│  └─────────────────────┘  │
│                             │
│  Objectivo principal        │
│  ( ) Inglês                 │
│  ( ) Programação            │
│  ( ) Certificação AWS       │
│  ( ) Outro                  │
│                             │
│  Meta diária: [15] min      │
│  ────●─────────             │
│                             │
│  [ Continuar ]              │
└─────────────────────────────┘
```

**Persistência**: cria registo `learners` + `goals` + `settings` iniciais.

### 2.3 Model Download

```
┌─────────────────────────────┐
│  Modelo de IA local         │
│                             │
│  Qwen3 4B (~2.4 GB)         │
│  Necessário para o tutor    │
│                             │
│  ████████░░░░░░  62%        │
│  1.5 GB / 2.4 GB            │
│                             │
│  ⓘ Só precisas de fazer     │
│    isto uma vez             │
│                             │
│  [ Pausar ]  [ Continuar ]  │
│  [ Saltar (modo limitado) ] │
└─────────────────────────────┘
```

Ver [09_Offline_UX.md](./09_Offline_UX.md) para detalhes de download.

### 2.4 Pack Selection

```
┌─────────────────────────────┐
│  Escolhe o teu primeiro     │
│  pacote de conhecimento     │
│                             │
│  ┌─────────┐ ┌─────────┐   │
│  │ Inglês  │ │ Node.js │   │
│  │ B1      │ │ Básico  │   │
│  │ 45 MB   │ │ 32 MB   │   │
│  └─────────┘ └─────────┘   │
│                             │
│  [ Instalar e começar ]     │
└─────────────────────────────┘
```

---

## 3. Dashboard (Home)

### Propósito

Hub principal: progresso do dia, próxima acção, revisões pendentes, streak.

### Wireframe

```
┌─────────────────────────────┐
│ ☰  CogniLearn    🔥 7 dias │
├─────────────────────────────┤
│  Olá, Maria!                │
│                             │
│  ┌─ Continuar ────────────┐ │
│  │ Lição 3: Past Simple   │ │
│  │ ████████░░  80%        │ │
│  │ [ Continuar ]          │ │
│  └────────────────────────┘ │
│                             │
│  Hoje                       │
│  ┌────┐ ┌────┐ ┌────┐      │
│  │ 12 │ │ 3  │ │ 85%│      │
│  │ min│ │rev.│ │acc.│      │
│  └────┘ └────┘ └────┘      │
│                             │
│  Revisões pendentes (3)     │
│  • Vocabulary: travel       │
│  • Grammar: articles        │
│  [ Ver todas ]              │
│                             │
│  Objectivo diário           │
│  ██████████░░  12/15 min    │
└─────────────────────────────┘
```

### Secções

| Secção | Fonte de dados |
|--------|----------------|
| Saudação | `learners` + hora do dia |
| Continuar | `sessions` activa ou `lessons` próxima |
| KPIs hoje | `analytics_events` agregados |
| Revisões | `reviews` due |
| Objectivo | `goals` + tempo sessões hoje |

### Acções

- Tap "Continuar" → `LessonScreen`
- Tap revisão → `ReviewSessionScreen`
- Pull-to-refresh → invalida queries (dados locais)

### Estados Empty

- Sem pack: CTA "Ir à Biblioteca"
- Sem sessão: CTA "Começar primeira lição"

---

## 4. Lesson Screen

### Propósito

Apresentar conteúdo da lição, conceitos e transição para exercícios.

### Wireframe

```
┌─────────────────────────────┐
│ ←  Lição 3        ●●○○ 3/8 │
├─────────────────────────────┤
│  Past Simple                │
│  ─────────────────          │
│                             │
│  O Past Simple usa-se para  │
│  acções completas no        │
│  passado...                 │
│                             │
│  [Bloco de conteúdo MD]     │
│                             │
│  💡 Exemplo                 │
│  "I visited London"         │
│                             │
├─────────────────────────────┤
│  [ 💬 Perguntar ao tutor ]  │
│  [ Próximo exercício → ]    │
└─────────────────────────────┘
```

### Painel Tutor (slide-up)

```
┌─────────────────────────────┐
│  Tutor IA              [ X ]│
├─────────────────────────────┤
│  P: Quando uso "did"?       │
│                             │
│  R: Usa "did" + base form   │
│  para perguntas e negativas │
│  no Past Simple...          │
│                             │
│  [ input: nova pergunta ]   │
└─────────────────────────────┘
```

### Estados

| Estado | UI |
|--------|-----|
| Loading | `LessonSkeleton` |
| LLM inferindo | Typing indicator no tutor |
| Offline | Funciona normalmente (local) |

---

## 5. Exercise Screen

### Propósito

Avaliar compreensão: múltipla escolha, preencher lacunas, ordenar, etc.

### Wireframe (Múltipla Escolha)

```
┌─────────────────────────────┐
│  Exercício 3/8              │
│  ████████░░░░░░░░           │
├─────────────────────────────┤
│  Completa a frase:          │
│                             │
│  She ___ to school          │
│  yesterday.                 │
│                             │
│  ┌─────────────────────┐    │
│  │ A) go               │    │
│  └─────────────────────┘    │
│  ┌─────────────────────┐    │
│  │ B) went         ✓   │    │  ← seleccionado
│  └─────────────────────┘    │
│  ┌─────────────────────┐    │
│  │ C) goes             │    │
│  └─────────────────────┘    │
│                             │
│  [ Verificar ]              │
└─────────────────────────────┘
```

### Pós-resposta

```
│  ✓ Correcto!                │
│  "Went" é o passado de "go".│
│                             │
│  [ Próximo ]                │
```

ou

```
│  ✗ Incorrecto               │
│  A forma correcta é "went".   │
│  [ Explicação do tutor ]    │
│  [ Tentar similar ]         │
```

### Persistência

Cada tentativa → `exercise_attempts`; actualiza `mastery_scores` e `memories` (tipo error se falhou).

---

## 6. Review Screen

### 6.1 Review List

```
┌─────────────────────────────┐
│  Revisões                   │
├─────────────────────────────┤
│  Hoje (3)                   │
│  ┌─────────────────────────┐│
│  │ Travel vocabulary  Alta ││
│  │ Due: hoje               ││
│  └─────────────────────────┘│
│  ┌─────────────────────────┐│
│  │ Articles a/an/the       ││
│  └─────────────────────────┘│
│                             │
│  Esta semana (5)            │
│  ...                        │
│                             │
│  [ Iniciar sessão (3) ]     │
└─────────────────────────────┘
```

### 6.2 Review Session (flashcard)

```
┌─────────────────────────────┐
│  1 / 3                      │
├─────────────────────────────┤
│                             │
│      "To embark"            │
│                             │
│      [ Revelar ]            │
│                             │
│  ─── após revelar ───       │
│                             │
│      Embarcar, iniciar      │
│                             │
│  Quão bem te lembraste?     │
│  [1] [2] [3] [4] [5]        │
└─────────────────────────────┘
```

Qualidade 1-5 alimenta algoritmo SM-2 em `reviews`.

---

## 7. Profile Screen

```
┌─────────────────────────────┐
│  Perfil                     │
├─────────────────────────────┤
│       ( Avatar )            │
│       Maria                 │
│       Aprendiz desde Jan 25 │
│                             │
│  Digital Twin (resumo)      │
│  ┌─────────────────────────┐│
│  │ Forte em: vocabulary    ││
│  │ A melhorar: grammar     ││
│  │ Estilo: visual + prática││
│  └─────────────────────────┘│
│                             │
│  Estatísticas               │
│  • 45 lições completas      │
│  • 12 dias de streak        │
│  • 320 exercícios           │
│                             │
│  [ Editar perfil ]          │
└─────────────────────────────┘
```

**Fonte**: `learners`, `digital_twins`, agregados `analytics_events`.

---

## 8. Analytics Screen

```
┌─────────────────────────────┐
│ ←  Progresso    [ Semana ▼]│
├─────────────────────────────┤
│  Tempo de estudo            │
│  ┌─────────────────────────┐│
│  │    [Gráfico barras]     ││
│  │  M  T  W  T  F  S  S    ││
│  └─────────────────────────┘│
│                             │
│  Mastery por tópico         │
│  Grammar      ████████ 78%  │
│  Vocabulary   ██████░░ 65%  │
│  Listening    ████░░░░ 45%  │
│                             │
│  Actividade recente         │
│  • Lição 3 completa — hoje  │
│  • 5 revisões — ontem       │
└─────────────────────────────┘
```

**Períodos**: semana, mês, ano. Dados 100% locais.

---

## 9. Settings Screen

```
┌─────────────────────────────┐
│ ←  Definições               │
├─────────────────────────────┤
│  Aparência                  │
│  Tema          [ Sistema ▼] │
│                             │
│  Estudo                     │
│  Meta diária   [ 15 min  ]  │
│  Lembretes     [ ON ]       │
│                             │
│  Modelo IA                  │
│  Estado: ✓ Carregado        │
│  [ Descarregar modelo ]     │
│                             │
│  Dados                      │
│  Espaço usado: 3.2 GB       │
│  [ Backup ]  [ Restaurar ]  │
│                             │
│  Sobre                      │
│  Versão 1.0.0               │
│  [ Licenças ]               │
└─────────────────────────────┘
```

---

## 10. Session Summary (bonus)

Aparece após completar lição:

```
┌─────────────────────────────┐
│  🎉 Lição completa!         │
│                             │
│  Precisão: 85% (6/7)        │
│  Tempo: 12 min              │
│  +5% mastery em Grammar     │
│                             │
│  3 revisões agendadas       │
│                             │
│  [ Voltar ao início ]       │
│  [ Próxima lição ]          │
└─────────────────────────────┘
```

---

## Tabela Resumo

| Ecrã | Rota | Tab bar visível |
|------|------|-----------------|
| Splash | — | — |
| Onboarding | `Onboarding/*` | — |
| Dashboard | `HomeTab/Dashboard` | ✓ |
| Lesson | `HomeTab/Lesson` | ✗ |
| Exercise | `HomeTab/Exercise` | ✗ |
| Review List | `ReviewTab/ReviewList` | ✓ |
| Review Session | `ReviewTab/ReviewSession` | ✗ |
| Profile | `MoreTab/Profile` | ✓ |
| Analytics | `MoreTab/Analytics` | ✓ |
| Settings | `MoreTab/Settings` | ✓ |

---

## Próximo Documento

[06_Component_Library.md](./06_Component_Library.md) — catálogo de componentes reutilizáveis.
