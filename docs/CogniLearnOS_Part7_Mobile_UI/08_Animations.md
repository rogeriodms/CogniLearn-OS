# Animações

## Objetivo

Especificar o **sistema de animações** da app CogniLearn OS: bibliotecas, tokens de motion, padrões por ecrã e regras de performance.

---

## Stack de Animação

| Biblioteca | Uso |
|------------|-----|
| react-native-reanimated 3 | Animações UI thread (60 fps) |
| react-native-gesture-handler | Gestos + animações ligadas |
| Moti | API declarativa para entradas/saídas |
| @gorhom/bottom-sheet | Tutor panel, modais |
| Lottie (opcional) | Ilustrações onboarding, celebração |

**Regra**: animações de layout críticas em **UI thread** via Reanimated worklets — nunca `Animated` legacy para paths quentes.

---

## Tokens de Motion

```typescript
// apps/mobile/src/theme/motion.ts
export const duration = {
  instant: 100,
  fast: 150,
  normal: 250,
  slow: 400,
  celebratory: 800,
} as const;

export const spring = {
  gentle: { damping: 20, stiffness: 150 },
  snappy: { damping: 15, stiffness: 200 },
  bouncy: { damping: 10, stiffness: 180 },
} as const;
```

| Token | Duração | Uso |
|-------|---------|-----|
| `instant` | 100 ms | Feedback press |
| `fast` | 150 ms | Fade chips, toggles |
| `normal` | 250 ms | Transições de conteúdo |
| `slow` | 400 ms | Bottom sheet, modais |
| `celebratory` | 800 ms | Confetti, sucesso lição |

---

## Padrões de Animação

### 1. Press Feedback (PressableScale)

```typescript
function PressableScale({ children, onPress }: PressableScaleProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      onPressIn={() => { scale.value = withSpring(0.97, spring.snappy); }}
      onPressOut={() => { scale.value = withSpring(1, spring.snappy); }}
      onPress={onPress}
    >
      <Animated.View style={animatedStyle}>{children}</Animated.View>
    </Pressable>
  );
}
```

Aplicado em: `Button`, `Card` pressable, opções de exercício.

### 2. Entrada de Ecrã (FadeIn + SlideUp)

```typescript
function ScreenEnter({ children }: { children: React.ReactNode }) {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) return <>{children}</>;

  return (
    <MotiView
      from={{ opacity: 0, translateY: 12 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: 'timing', duration: duration.normal }}
    >
      {children}
    </MotiView>
  );
}
```

### 3. Stagger em Listas (Dashboard)

Cards aparecem com delay incremental de 50 ms:

```typescript
<MotiView
  from={{ opacity: 0, translateY: 8 }}
  animate={{ opacity: 1, translateY: 0 }}
  transition={{ delay: index * 50, duration: duration.fast }}
>
  <DashboardCard {...item} />
</MotiView>
```

### 4. Flip Card (Review)

```typescript
const rotateY = useSharedValue(0);

const frontStyle = useAnimatedStyle(() => ({
  transform: [{ rotateY: `${rotateY.value}deg` }],
  opacity: rotateY.value < 90 ? 1 : 0,
}));

const backStyle = useAnimatedStyle(() => ({
  transform: [{ rotateY: `${rotateY.value + 180}deg` }],
  opacity: rotateY.value >= 90 ? 1 : 0,
}));

function reveal() {
  rotateY.value = withTiming(180, { duration: duration.normal });
}
```

### 5. Progresso Animado

```typescript
const width = useSharedValue(0);

useEffect(() => {
  width.value = withTiming(progress, { duration: duration.slow });
}, [progress]);

const barStyle = useAnimatedStyle(() => ({
  width: `${width.value * 100}%`,
}));
```

### 6. Bottom Sheet (Tutor)

- Snap points: `['50%', '90%']`
- Animate on mount: `enablePanDownToClose`
- Keyboard aware: `keyboardBehavior="interactive"`

### 7. Typing Indicator (Tutor IA)

Três dots com oscilação vertical em loop:

```typescript
// Cada dot: translateY 0 → -4 → 0, delay escalonado
```

### 8. Celebração (Session Summary)

- Scale do ícone 🎉 com `spring.bouncy`
- Confetti particles (Reanimated) ou Lottie
- Desactivado com `useReducedMotion()`

---

## Animações por Ecrã

| Ecrã | Animações |
|------|-----------|
| Splash | Logo fade-in; spinner rotation |
| Onboarding | Slide horizontal entre passos |
| Dashboard | Stagger cards; streak pulse subtil |
| Lesson | Fade conteúdo por bloco |
| Exercise | Shake horizontal em resposta errada |
| Review | Flip card; slide entre cartões |
| Session Summary | Confetti + contadores animados |
| Settings | Toggle nativo (sem custom) |
| Download modelo | Progress bar suave; pulse no ícone |

### Shake em Resposta Errada

```typescript
const translateX = useSharedValue(0);

function triggerShake() {
  translateX.value = withSequence(
    withTiming(-8, { duration: 50 }),
    withTiming(8, { duration: 50 }),
    withTiming(-4, { duration: 50 }),
    withTiming(0, { duration: 50 }),
  );
}
```

---

## Navegação e Transições

```typescript
// Native Stack screen options
screenOptions={{
  animation: 'slide_from_right',
  animationDuration: duration.normal,
}}
```

| Transição | Animação |
|-----------|----------|
| Push stack | slide_from_right |
| Modal tutor | slide_from_bottom |
| Tab switch | fade (default RN) |
| Reset pós-onboarding | fade |

---

## Performance

### Regras

1. Animar apenas `transform` e `opacity` quando possível.
2. Evitar animar `height`/`width` em listas longas.
3. `runOnUI` para worklets; não bloquear JS thread.
4. Cancelar animações em unmount (`cancelAnimation`).

### Budget

| Contexto | Frame budget |
|----------|--------------|
| Exercício activo | Máx. 2 animações simultâneas |
| Inferência LLM | Sem animações pesadas em background |
| Lista > 20 items | Sem stagger individual |

### Profiling

- React DevTools Profiler em Dashboard.
- Flipper Reanimated plugin para frame drops.
- Meta: 60 fps em iPhone SE 2ª geração equivalente.

---

## Reduced Motion

```typescript
export function useMotionConfig() {
  const reduced = useReducedMotion();
  return {
    duration: reduced ? 0 : duration.normal,
    enableStagger: !reduced,
    enableConfetti: !reduced,
    enableFlip: !reduced, // instant reveal instead
  };
}
```

| Animação | Com reduced motion |
|----------|-------------------|
| Flip card | Troca texto instantânea |
| Confetti | Apenas mensagem estática |
| Stagger listas | Aparece tudo de uma vez |
| Shake erro | Flash de cor breve |

---

## Lottie (Opcional)

```typescript
// assets/animations/onboarding-welcome.json
<LottieView
  source={require('../assets/animations/onboarding-welcome.json')}
  autoPlay
  loop={false}
  style={{ width: 200, height: 200 }}
/>
```

Usar com moderação — ficheiros < 100 KB; cache de composição.

---

## Gestos

| Gesto | Acção | Ecrã |
|-------|-------|------|
| Swipe left | Próximo flashcard | Review |
| Swipe down | Fechar tutor panel | Lesson |
| Pull down | Refresh | Dashboard |
| Long press | — (reservado) | — |

Implementados com `GestureDetector` + `Gesture.Pan()`.

---

## Testes

Animações não são assertadas em snapshots estáticos. Testar:

- Presença de conteúdo final após `waitFor`.
- `useReducedMotion` mock retorna `true` → sem `Animated.View` wrapper.

---

## Anti-Patterns

1. `setInterval` para animar progresso (usar `withTiming`).
2. Animações em componentes que re-renderizam a cada token LLM.
3. Lottie fullscreen em ecrãs de exercício (distração).
4. Ignorar `prefers-reduced-motion`.

---

## Próximo Documento

[09_Offline_UX.md](./09_Offline_UX.md) — experiência offline e estados de carregamento.
