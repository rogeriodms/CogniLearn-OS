# M09-04 — Catálogo de Componentes

> Catálogo implementável de **40+ componentes** React Native com props TypeScript, variantes, tokens, acessibilidade e testIDs. Alinhado com `apps/mobile/src/components/`.

---

## 1. Objetivo e Organização

### 1.1 Estrutura de Pastas

```
apps/mobile/src/components/
├── ui/                 # Primitivos design system (15)
├── pedagogy/           # Componentes pedagógicos (12)
├── layout/             # Estruturas de página (8)
├── feedback/           # Loading, empty, error (9)
├── navigation/         # Header, TabBar custom (3)
└── forms/              # Inputs especializados (5)
```

### 1.2 Convenções

| Convenção | Regra |
|-----------|-------|
| Props | Interface exportada `{Name}Props` |
| testID | Prop opcional; default derivado |
| Tema | `useTheme()` — zero hex hardcoded |
| a11y | `accessibilityLabel` obrigatório em interactivos |
| Memo | `React.memo` em list items |

---

## 2. Primitivos UI (`components/ui/`)

### 2.1 Text

```typescript
import type { AccessibilityRole } from 'react-native';
import type { TextVariant, ThemeColorKey } from '../../theme';

export interface TextProps {
  variant?: TextVariant;
  color?: ThemeColorKey;
  children: React.ReactNode;
  numberOfLines?: number;
  ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  testID?: string;
  style?: never; // proibido — usar tokens
}
```

| Variante | Uso | Token fontSize |
|----------|-----|----------------|
| `display` | Onboarding títulos | 4xl |
| `h1` | Título ecrã | 2xl |
| `h2` | Secção | xl |
| `body` | Conteúdo pedagógico | base |
| `caption` | Metadados | xs |

**AC-M09-04-01**: Todas variantes usam `resolveTextVariant`.

---

### 2.2 Button

```typescript
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  leftIcon?: LucideIcon;
  rightIcon?: LucideIcon;
  onPress: () => void;
  children: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}
```

| Estado | Visual |
|--------|--------|
| default | variant colors |
| pressed | opacity 0.85 |
| disabled | opacity 0.5 |
| loading | spinner, label hidden |

**AC-M09-04-02**: Altura mínima `size.button.md` = 44pt.

---

### 2.3 IconButton

```typescript
export interface IconButtonProps {
  icon: LucideIcon;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'ghost' | 'filled';
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
  testID?: string;
}
```

---

### 2.4 Card

```typescript
export type CardVariant = 'flat' | 'elevated' | 'outlined';

export interface CardProps {
  variant?: CardVariant;
  onPress?: () => void;
  children: React.ReactNode;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'none';
  testID?: string;
  padding?: keyof Theme['spacing'];
}
```

---

### 2.5 Input

```typescript
export interface InputProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  hint?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  multiline?: boolean;
  maxLength?: number;
  disabled?: boolean;
  accessibilityLabel: string;
  testID?: string;
  onSubmitEditing?: () => void;
}
```

---

### 2.6 TextArea

```typescript
export interface TextAreaProps extends Omit<InputProps, 'multiline'> {
  minHeight?: number;
  maxHeight?: number;
}
```

---

### 2.7 Badge

```typescript
export type BadgeVariant = 'success' | 'warning' | 'error' | 'neutral' | 'primary';

export interface BadgeProps {
  variant: BadgeVariant;
  children: string;
  size?: 'sm' | 'md';
  testID?: string;
}
```

---

### 2.8 Chip

```typescript
export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}
```

---

### 2.9 ProgressBar

```typescript
export type ProgressVariant = 'default' | 'mastery' | 'download';

export interface ProgressBarProps {
  progress: number; // 0-1 clamped
  variant?: ProgressVariant;
  label?: string;
  showPercentage?: boolean;
  bytesLabel?: string; // download: "1.5 / 2.4 GB"
  accessibilityLabel: string;
  testID?: string;
}
```

---

### 2.10 Avatar

```typescript
export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  name: string;
  imageUri?: string;
  size?: AvatarSize;
  testID?: string;
}
```

---

### 2.11 Divider

```typescript
export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  spacing?: keyof Theme['spacing'];
  testID?: string;
}
```

---

### 2.12 Icon

```typescript
export type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface IconProps {
  icon: LucideIcon;
  size?: IconSize;
  color?: ThemeColorKey;
  accessibilityLabel?: string;
  testID?: string;
}
```

---

### 2.13 Switch

```typescript
export interface SwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label?: string;
  disabled?: boolean;
  accessibilityLabel: string;
  testID?: string;
}
```

---

### 2.14 Select

```typescript
export interface SelectOption<T extends string = string> {
  label: string;
  value: T;
}

export interface SelectProps<T extends string = string> {
  label?: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  accessibilityLabel: string;
  testID?: string;
}
```

---

### 2.15 Slider

```typescript
export interface SliderProps {
  value: number;
  minimumValue: number;
  maximumValue: number;
  step?: number;
  onValueChange: (value: number) => void;
  label?: string;
  formatValue?: (v: number) => string;
  accessibilityLabel: string;
  testID?: string;
}
```

---

## 3. Layout (`components/layout/`)

### 3.1 Screen

```typescript
export interface ScreenProps {
  children: React.ReactNode;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  backgroundColor?: ThemeColorKey;
  testID?: string;
  scroll?: boolean;
  refreshControl?: React.ReactElement;
}
```

---

### 3.2 ScreenHeader

```typescript
export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  leftAction?: HeaderAction;
  rightActions?: HeaderAction[];
  showBack?: boolean;
  onBackPress?: () => void;
  testID?: string;
}

export interface HeaderAction {
  icon: LucideIcon;
  onPress: () => void;
  accessibilityLabel: string;
}
```

---

### 3.3 Section

```typescript
export interface SectionProps {
  title?: string;
  action?: { label: string; onPress: () => void };
  children: React.ReactNode;
  testID?: string;
}
```

---

### 3.4 Stack

```typescript
export interface StackProps {
  direction?: 'vertical' | 'horizontal';
  gap?: keyof Theme['spacing'];
  align?: 'start' | 'center' | 'end' | 'stretch';
  children: React.ReactNode;
}
```

---

### 3.5 Grid

```typescript
export interface GridProps {
  columns?: 1 | 2;
  gap?: keyof Theme['spacing'];
  children: React.ReactNode;
}
```

---

### 3.6 KeyboardAvoidingContainer

```typescript
export interface KeyboardAvoidingContainerProps {
  children: React.ReactNode;
  offset?: number;
}
```

---

### 3.7 BottomSheet

```typescript
export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  snapPoints?: (string | number)[];
  children: React.ReactNode;
  testID?: string;
}
```

---

### 3.8 Modal

```typescript
export interface ModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  primaryAction?: { label: string; onPress: () => void };
  secondaryAction?: { label: string; onPress: () => void };
  testID?: string;
}
```

---

## 4. Feedback (`components/feedback/`)

### 4.1 LoadingIndicator

```typescript
export type LoadingVariant = 'inline' | 'fullscreen' | 'overlay';

export interface LoadingIndicatorProps {
  variant?: LoadingVariant;
  message?: string;
  testID?: string;
}
```

---

### 4.2 Skeleton

```typescript
export interface SkeletonProps {
  width: number | `${number}%`;
  height: number;
  borderRadius?: keyof Theme['radius'];
  testID?: string;
}
```

---

### 4.3 SkeletonText

```typescript
export interface SkeletonTextProps {
  lines?: number;
  lastLineWidth?: `${number}%`;
}
```

---

### 4.4 SkeletonCard

```typescript
export interface SkeletonCardProps {
  height?: number;
  showAvatar?: boolean;
}
```

---

### 4.5 DashboardSkeleton

```typescript
export interface DashboardSkeletonProps {
  testID?: string;
}
```

---

### 4.6 LessonSkeleton

```typescript
export interface LessonSkeletonProps {
  testID?: string;
}
```

---

### 4.7 EmptyState

```typescript
export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void; testID?: string };
  testID?: string;
}
```

---

### 4.8 ErrorState

```typescript
export interface UiError {
  code: string;
  message: string;
  recoverable?: boolean;
}

export interface ErrorStateProps {
  error: UiError | Error;
  title?: string;
  onRetry?: () => void;
  secondaryAction?: { label: string; onPress: () => void };
  testID?: string;
}
```

---

### 4.9 Toast / Snackbar

```typescript
export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface ToastConfig {
  variant: ToastVariant;
  message: string;
  duration?: number;
  action?: { label: string; onPress: () => void };
}

export interface ToastProviderProps {
  children: React.ReactNode;
}

export function showToast(config: ToastConfig): void;
```

---

## 5. Pedagogia (`components/pedagogy/`)

### 5.1 MasteryBar

```typescript
export interface MasteryBarProps {
  value: number; // 0-100
  label?: string;
  showValue?: boolean;
  size?: 'sm' | 'md' | 'lg';
  accessibilityLabel: string;
  testID?: string;
}
```

---

### 5.2 StreakBadge

```typescript
export interface StreakBadgeProps {
  days: number;
  testID?: string;
}
```

---

### 5.3 NextLessonCard

```typescript
export interface NextLessonCardProps {
  lessonTitle: string;
  progress: number;
  packName: string;
  onContinue: () => void;
  loading?: boolean;
  testID?: string;
}
```

---

### 5.4 KpiCard

```typescript
export interface KpiCardProps {
  value: string | number;
  label: string;
  icon?: LucideIcon;
  trend?: 'up' | 'down' | 'neutral';
  testID?: string;
}
```

---

### 5.5 LessonContent

```typescript
export interface LessonContentProps {
  content: string; // Markdown
  onTermPress?: (term: string) => void;
  testID?: string;
}
```

---

### 5.6 ExerciseHeader

```typescript
export interface ExerciseHeaderProps {
  current: number;
  total: number;
  title?: string;
  mode?: 'practice' | 'review';
  testID?: string;
}
```

---

### 5.7 MultipleChoiceExercise

```typescript
export interface ExerciseOption {
  id: string;
  text: string;
}

export interface MultipleChoiceExerciseProps {
  question: string;
  options: ExerciseOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  result?: 'correct' | 'incorrect' | null;
  disabled?: boolean;
  testID?: string;
}
```

---

### 5.8 FillBlankExercise

```typescript
export interface FillBlankExerciseProps {
  template: string; // "She ___ to school"
  value: string;
  onChange: (value: string) => void;
  result?: 'correct' | 'incorrect' | null;
  hint?: string;
  testID?: string;
}
```

---

### 5.9 ExerciseFeedback

```typescript
export interface ExerciseFeedbackProps {
  correct: boolean;
  explanation: string;
  onNext: () => void;
  onAskTutor?: () => void;
  onRetry?: () => void;
  testID?: string;
}
```

---

### 5.10 TutorBubble

```typescript
export type TutorRole = 'user' | 'assistant' | 'system';

export interface TutorBubbleProps {
  role: TutorRole;
  content: string;
  timestamp?: Date;
  isStreaming?: boolean;
  testID?: string;
}
```

---

### 5.11 TutorInput

```typescript
export interface TutorInputProps {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  loading?: boolean;
  onCancel?: () => void;
  placeholder?: string;
  testID?: string;
}
```

---

### 5.12 Flashcard

```typescript
export interface FlashcardProps {
  front: string;
  back?: string;
  revealed: boolean;
  onReveal: () => void;
  onRate?: (quality: 1 | 2 | 3 | 4 | 5) => void;
  testID?: string;
}
```

---

### 5.13 ReviewListItem

```typescript
export interface ReviewListItemProps {
  title: string;
  dueLabel: string;
  priority: 'high' | 'medium' | 'low';
  onPress: () => void;
  testID?: string;
}
```

---

### 5.14 SessionSummaryStats

```typescript
export interface SessionSummaryStatsProps {
  accuracy: number;
  correctCount: number;
  totalCount: number;
  durationMin: number;
  masteryDelta: Record<string, number>;
  reviewsScheduled: number;
  testID?: string;
}
```

---

### 5.15 PackCard

```typescript
export interface PackCardProps {
  packId: string;
  name: string;
  level: string;
  sizeMb: number;
  selected?: boolean;
  installed?: boolean;
  onPress: () => void;
  testID?: string;
}
```

---

### 5.16 DigitalTwinSummary

```typescript
export interface DigitalTwinSummaryProps {
  strongTopics: string[];
  weakTopics: string[];
  learningStyle: string;
  loading?: boolean;
  testID?: string;
}
```

---

## 6. Forms (`components/forms/`)

### 6.1 PinPad

```typescript
export interface PinPadProps {
  length?: number;
  value: string;
  onChange: (pin: string) => void;
  onComplete?: (pin: string) => void;
  error?: string;
  disabled?: boolean;
  testID?: string;
}
```

---

### 6.2 ProfileForm

```typescript
export interface ProfileFormValues {
  name: string;
  goal: 'english' | 'programming' | 'aws' | 'other';
  dailyGoalMin: number;
}

export interface ProfileFormProps {
  initialValues?: Partial<ProfileFormValues>;
  onSubmit: (values: ProfileFormValues) => Promise<void>;
  loading?: boolean;
  testID?: string;
}
```

---

### 6.3 GoalSlider

```typescript
export interface GoalSliderProps {
  value: number;
  onChange: (minutes: number) => void;
  min?: number;
  max?: number;
  testID?: string;
}
```

---

### 6.4 RadioGroup

```typescript
export interface RadioOption<T extends string> {
  label: string;
  value: T;
  description?: string;
}

export interface RadioGroupProps<T extends string> {
  label?: string;
  value: T;
  options: RadioOption<T>[];
  onChange: (value: T) => void;
  accessibilityLabel: string;
  testID?: string;
}
```

---

### 6.5 FormField

```typescript
export interface FormFieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}
```

---

## 7. Navigation UI (`components/navigation/`)

### 7.1 TabBarIcon

```typescript
export interface TabBarIconProps {
  name: 'home' | 'review' | 'library' | 'more';
  color: string;
  size: number;
  focused: boolean;
}
```

---

### 7.2 StepIndicator

```typescript
export interface StepIndicatorProps {
  current: number;
  total: number;
  testID?: string;
}
```

---

### 7.3 OfflineBanner

```typescript
export interface OfflineBannerProps {
  visible: boolean;
  message?: string;
}
```

---

## 8. Animated (`components/animated/`)

### 8.1 FadeIn

```typescript
export interface FadeInProps {
  duration?: number;
  delay?: number;
  children: React.ReactNode;
}
```

---

### 8.2 Shimmer

```typescript
export interface ShimmerProps {
  children: React.ReactNode;
  enabled?: boolean;
}
```

---

## 9. Matriz Componente → Ecrã

| Componente | Ecrãs principais |
|------------|------------------|
| `NextLessonCard` | SCR-007 |
| `LessonContent` | SCR-008 |
| `TutorBubble`, `TutorInput` | SCR-009 |
| `MultipleChoiceExercise` | SCR-010 |
| `SessionSummaryStats` | SCR-011 |
| `ReviewListItem`, `Flashcard` | SCR-012, SCR-013 |
| `KpiCard`, charts wrapper | SCR-014 |
| `DigitalTwinSummary` | SCR-015 |
| `PinPad` | SCR-004, SCR-020 |
| `PackCard` | SCR-006, SCR-017 |
| `ProgressBar` download | SCR-005, SCR-018 |
| `EmptyState` | múltiplos |

---

## 10. Padrões de Composição

### 10.1 Screen + States

```typescript
export function DashboardScreen() {
  const { data, isLoading, isError, refetch } = useDashboard();

  if (isLoading) return <DashboardSkeleton testID="screen.dashboard.loading" />;
  if (isError) return <ErrorState error={isError} onRetry={refetch} testID="screen.dashboard.error" />;
  if (!data.hasPack) return <EmptyState icon={PackageIcon} title="..." action={...} />;

  return (
    <Screen testID="screen.dashboard">
      {/* success UI */}
    </Screen>
  );
}
```

### 10.2 Lista com FlashList

```typescript
<FlashList
  data={reviews}
  renderItem={({ item }) => (
    <ReviewListItem {...item} testID={`review.item.${item.id}`} />
  )}
  estimatedItemSize={72}
/>
```

---

## 11. Acessibilidade por Componente

| Componente | Role | Notas |
|------------|------|-------|
| `Button` | button | label = children |
| `MultipleChoiceExercise` | radiogroup | cada opção radio |
| `ProgressBar` | progressbar | value min/max |
| `Switch` | switch | state checked |
| `Flashcard` | button | "Revelar resposta" |
| `MasteryBar` | progressbar | percentagem no label |

---

## 12. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M09-04-00 | ≥ 40 componentes documentados | contagem §2–§8 |
| AC-M09-04-01 | Text sem style prop | ESLint |
| AC-M09-04-02 | Button min 44pt | teste snapshot |
| AC-M09-04-03 | Todos interactivos com a11y label | audit |
| AC-M09-04-04 | Exercise option testID indexado | E2E |
| AC-M09-04-05 | TutorBubble roles user/assistant | visual + a11y |
| AC-M09-04-06 | Skeleton presets para dashboard/lesson | wireframes |
| AC-M09-04-07 | EmptyState com action opcional | Storybook/test |

---

## 13. Referências

| Documento | Ligação |
|-----------|---------|
| M09 `02_Design_Tokens.md` | Tokens consumidos |
| M09 `01_Wireframes.md` | Layout |
| Part 7 `06_Component_Library.md` | Origem Fase 1 |

---

*Versão 1.0.0 — Junho 2025*
