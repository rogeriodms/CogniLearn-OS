# Biblioteca de Componentes

## Objetivo

Catalogar os **componentes reutilizáveis** da app CogniLearn OS: primitivos UI, componentes pedagógicos, layouts e padrões de composição.

---

## Organização de Pastas

```
apps/mobile/src/components/
├── ui/                 # Primitivos do design system
├── learning/           # Componentes pedagógicos
├── layout/             # Estruturas de página
├── feedback/           # Estados loading/empty/error
└── animated/           # Wrappers Reanimated
```

---

## Primitivos UI (`components/ui/`)

### Text

```typescript
interface TextProps {
  variant?: 'display' | 'h1' | 'h2' | 'body' | 'bodySmall' | 'caption' | 'label';
  color?: keyof ThemeColors;
  children: React.ReactNode;
  numberOfLines?: number;
  accessibilityRole?: AccessibilityRole;
}
```

| Variante | Uso |
|----------|-----|
| `display` | Títulos de onboarding |
| `h1` / `h2` | Títulos de ecrã e secção |
| `body` | Conteúdo pedagógico |
| `caption` | Metadados, timestamps |

### Button

```typescript
interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: IconName;
  rightIcon?: IconName;
  onPress: () => void;
  children: string;
  accessibilityLabel?: string;
}
```

**Estados visuais**: default, pressed, disabled, loading (spinner substitui label).

### Card

```typescript
interface CardProps {
  variant?: 'flat' | 'elevated' | 'outlined';
  onPress?: () => void;
  children: React.ReactNode;
  accessibilityLabel?: string;
}
```

### Input

```typescript
interface InputProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  secureTextEntry?: boolean;
  accessibilityLabel: string;
}
```

### Badge

```typescript
interface BadgeProps {
  variant: 'success' | 'warning' | 'error' | 'neutral' | 'primary';
  children: string;
}
```

### ProgressBar

```typescript
interface ProgressBarProps {
  progress: number; // 0-1
  variant?: 'default' | 'mastery' | 'download';
  label?: string;
  showPercentage?: boolean;
  accessibilityLabel: string;
}
```

| Variante | Cor |
|----------|-----|
| `default` | `primary` |
| `mastery` | Gradiente `masteryLow` → `masteryHigh` |
| `download` | `info` com bytes opcionais |

### Chip

Seleção múltipla ou filtros; radius `full`.

### Avatar

Iniciais do nome do aprendiz; tamanhos `sm`, `md`, `lg`.

### Divider

Horizontal com cor `border`; margem configurável.

### Icon

Wrapper sobre `@expo/vector-icons` com tamanhos padronizados.

---

## Componentes de Feedback (`components/feedback/`)

### LoadingIndicator

Spinner centralizado; variantes `inline` e `fullscreen`.

### Skeleton

```typescript
interface SkeletonProps {
  width: number | `${number}%`;
  height: number;
  borderRadius?: number;
}
```

**Presets**: `SkeletonText`, `SkeletonCard`, `LessonSkeleton`, `DashboardSkeleton`.

### EmptyState

```typescript
interface EmptyStateProps {
  icon: IconName;
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void };
}
```

### ErrorState

```typescript
interface ErrorStateProps {
  error: UiError | Error;
  onRetry?: () => void;
}
```

### Toast

Notificações temporárias via `react-native-toast-message` ou implementação custom com Reanimated.

---

## Componentes Pedagógicos (`components/learning/`)

### LessonContent

Renderiza markdown pedagógico (títulos, listas, blocos de código).

```typescript
interface LessonContentProps {
  content: string; // Markdown
  onTermPress?: (term: string) => void;
}
```

### ExerciseCard

Container para qualquer tipo de exercício; gere header de progresso.

### MultipleChoiceExercise

```typescript
interface MultipleChoiceExerciseProps {
  question: string;
  options: { id: string; text: string }[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  result?: 'correct' | 'incorrect' | null;
  correctId?: string;
}
```

### FillBlankExercise

Input inline na frase com validação.

### FlashCard

Frente/verso com animação flip (Reanimated); usado em Review.

```typescript
interface FlashCardProps {
  front: string;
  back: string;
  revealed: boolean;
  onReveal: () => void;
}
```

### QualityRating

Botões 1-5 para SM-2; labels acessíveis ("Muito mal" … "Perfeito").

### TutorPanel

Bottom sheet com histórico de mensagens e input.

```typescript
interface TutorPanelProps {
  messages: TutorMessage[];
  isLoading: boolean;
  onSend: (question: string) => void;
  onClose: () => void;
}
```

### MasteryBar

Barra horizontal com label de tópico e percentagem.

### StreakBadge

Ícone fogo + contagem de dias consecutivos.

### SessionProgress

Indicador "3/8" + barra no header de Lesson/Exercise.

### PackCard

Card na biblioteca: título, tamanho, estado instalado/available.

---

## Layouts (`components/layout/`)

### ScreenContainer

Safe area + padding horizontal padrão.

```typescript
function ScreenContainer({ children, scrollable }: ScreenContainerProps) {
  const padding = useScreenPadding();
  const Wrapper = scrollable ? ScrollView : View;
  return <Wrapper style={padding}>{children}</Wrapper>;
}
```

### Section

Título de secção + children; espaçamento consistente.

### Header

Logo, título, acções direita (streak, settings).

### BottomSheet

Wrapper `@gorhom/bottom-sheet` com tema aplicado.

### TabBarBackground

Fundo blur (iOS) ou sólido (Android).

---

## Componentes Animados (`components/animated/`)

| Componente | Animação |
|------------|----------|
| `FadeIn` | Opacity 0→1 on mount |
| `SlideUp` | TranslateY para modais |
| `PressableScale` | Scale 0.97 on press |
| `FlipCard` | Rotação Y 0→180° |
| `ConfettiBurst` | Celebração SessionSummary |

---

## Padrões de Composição

### Compound Components (Card de Dashboard)

```typescript
<ContinueCard>
  <ContinueCard.Title>Lição 3: Past Simple</ContinueCard.Title>
  <ContinueCard.Progress value={0.8} />
  <ContinueCard.Action onPress={onContinue}>Continuar</ContinueCard.Action>
</ContinueCard>
```

### Render Props para Exercícios

```typescript
<ExerciseRenderer
  exercise={exercise}
  renderMultipleChoice={(props) => <MultipleChoiceExercise {...props} />}
  renderFillBlank={(props) => <FillBlankExercise {...props} />}
/>
```

---

## Tabela de Componentes × Ecrãs

| Componente | Splash | Onb | Dash | Lesson | Exerc | Review | Profile | Analytics | Settings |
|------------|--------|-----|------|--------|-------|--------|---------|-----------|----------|
| Button | | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | | ✓ |
| ProgressBar | | ✓ | ✓ | ✓ | ✓ | | | ✓ | |
| FlashCard | | | | | | ✓ | | | |
| TutorPanel | | | | ✓ | ✓ | | | | |
| MasteryBar | | | ✓ | | | | ✓ | ✓ | |
| PackCard | | ✓ | | | | | | | |
| Skeleton | ✓ | | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | |

---

## Convenções de API

1. Todos os componentes aceitam `testID` para E2E.
2. `accessibilityLabel` obrigatório em interactives sem texto visível.
3. Cores apenas via `useTheme().colors`.
4. Sem lógica de fetch dentro de componentes — dados via props.

---

## Storybook (Fase 2)

```typescript
// Button.stories.tsx
export default {
  title: 'UI/Button',
  component: Button,
};

export const Primary = () => (
  <Button variant="primary" onPress={() => {}}>Continuar</Button>
);
```

---

## Testes de Componentes

```typescript
it('Button mostra loading e desactiva press', () => {
  const onPress = jest.fn();
  const { getByLabelText } = render(
    <Button loading onPress={onPress} accessibilityLabel="Submeter">
      Submeter
    </Button>,
  );
  fireEvent.press(getByLabelText('Submeter'));
  expect(onPress).not.toHaveBeenCalled();
});
```

---

## Próximo Documento

[07_Accessibility.md](./07_Accessibility.md) — WCAG 2.1 AA na app mobile.
