# Acessibilidade (WCAG)

## Objetivo

Definir os requisitos e práticas de **acessibilidade** na app CogniLearn OS mobile, alinhados com **WCAG 2.1 nível AA**, VoiceOver (iOS) e TalkBack (Android).

---

## Compromisso

A app deve ser utilizável por aprendizes com:

- Deficiência visual (leitores de ecrã, zoom).
- Deficiência motora (navegação sem gestos precisos).
- Deficiência auditiva (conteúdo não depende só de áudio no MVP).
- Dificuldades cognitivas (linguagem clara, baixa carga visual).

**Meta de conformidade**: WCAG 2.1 AA em todos os ecrãs do MVP.

---

## Mapeamento WCAG → Mobile

| Critério WCAG | Requisito | Implementação RN |
|---------------|-----------|------------------|
| 1.1.1 Non-text Content | Alternativas textuais | `accessibilityLabel` em ícones |
| 1.3.1 Info and Relationships | Estrutura semântica | `accessibilityRole` |
| 1.4.3 Contrast (Minimum) | 4.5:1 texto normal | Tokens `theme/colors` validados |
| 1.4.11 Non-text Contrast | 3:1 UI components | Bordas de input, ícones |
| 2.1.1 Keyboard | Operável sem touch | Focus order (Android external keyboard) |
| 2.4.4 Link Purpose | Links descritivos | Labels em botões |
| 2.5.5 Target Size | Mínimo 44×44 pt | `hitSlop`, padding em chips |
| 3.3.2 Labels or Instructions | Labels em inputs | `Input` com `label` visível |
| 4.1.2 Name, Role, Value | Estados expostos | `accessibilityState` |

---

## Contraste de Cores

### Validação (Light Mode)

| Par | Ratio | Passa AA |
|-----|-------|----------|
| `textPrimary` / `background` | 15.8:1 | ✓ |
| `textSecondary` / `background` | 7.2:1 | ✓ |
| `primary` / `background` | 4.6:1 | ✓ |
| `error` / `background` | 5.1:1 | ✓ |

### Validação (Dark Mode)

| Par | Ratio | Passa AA |
|-----|-------|----------|
| `textPrimary` / `background` | 14.2:1 | ✓ |
| `textSecondary` / `background` | 6.8:1 | ✓ |

**Ferramenta**: script CI `scripts/a11y-contrast-check.ts` sobre tokens.

### Regras

- Nunca comunicar estado **apenas** por cor (usar ícone + texto).
- Respostas correctas/incorrectas: ✓/✗ + cor + anúncio TalkBack.

---

## Leitores de Ecrã

### VoiceOver / TalkBack — Boas Práticas

```typescript
<Pressable
  accessibilityRole="button"
  accessibilityLabel="Continuar lição Past Simple"
  accessibilityHint="Abre a lição onde paraste"
  accessibilityState={{ disabled: isLoading }}
  onPress={onContinue}
>
  <Text>Continuar</Text>
</Pressable>
```

### Roles Comuns

| Elemento | `accessibilityRole` |
|----------|----------------------|
| Botão | `button` |
| Link | `link` |
| Tab | `tab` |
| Cabeçalho | `header` |
| Barra de progresso | `progressbar` |
| Opção de exercício | `radio` (grupo) |
| Switch settings | `switch` |

### Anúncios Dinâmicos

```typescript
import { AccessibilityInfo } from 'react-native';

function announceResult(correct: boolean) {
  AccessibilityInfo.announceForAccessibility(
    correct ? 'Resposta correcta' : 'Resposta incorrecta',
  );
}
```

### Ordem de Leitura

1. Título do ecrã (header).
2. Conteúdo principal (top → bottom).
3. Acções primárias.
4. Navegação (tab bar por último).

`importantForAccessibility="no-hide-descendants"` em overlays inactivos.

---

## Tamanho de Alvos Tácteis

**Mínimo**: 44×44 pontos (Apple HIG / WCAG 2.5.5).

```typescript
const MIN_TOUCH_TARGET = 44;

<Pressable
  style={{ minHeight: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET }}
  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
>
```

| Componente | Tamanho mínimo |
|------------|----------------|
| Button md | 48×48 effective |
| Tab bar item | 48 height |
| Chip opção exercício | 48 height |
| Quality rating 1-5 | 44×44 cada |

---

## Tipografia e Zoom

- Suportar **Dynamic Type** (iOS) e **font scale** (Android).
- Layouts com `ScrollView` — não truncar texto pedagógico.
- Testar com font scale 200% nos ecrãs Lesson e Exercise.

```typescript
<Text
  style={textStyles.body}
  maxFontSizeMultiplier={2}
>
  {content}
</Text>
```

---

## Exercícios Acessíveis

### Múltipla Escolha

```typescript
<View accessibilityRole="radiogroup" accessibilityLabel="Opções de resposta">
  {options.map((opt) => (
    <Pressable
      key={opt.id}
      accessibilityRole="radio"
      accessibilityState={{ selected: selectedId === opt.id }}
      accessibilityLabel={`Opção ${opt.label}: ${opt.text}`}
    >
      ...
    </Pressable>
  ))}
</View>
```

### Flashcard (Review)

- Frente: `accessibilityLabel={`Cartão: ${front}. Toque duas vezes para revelar.`}`
- Após revelar: anunciar resposta automaticamente.

### Barra de Progresso

```typescript
<ProgressBar
  progress={0.6}
  accessibilityRole="progressbar"
  accessibilityLabel="Progresso da lição"
  accessibilityValue={{ min: 0, max: 100, now: 60 }}
/>
```

---

## Movimento e Animações

WCAG 2.3.3 — respeitar `prefers-reduced-motion`:

```typescript
import { useReducedMotion } from 'react-native-reanimated';

function AnimatedCard({ children }) {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) {
    return <View>{children}</View>;
  }
  return <FadeIn>{children}</FadeIn>;
}
```

- Confetti em SessionSummary desactivado com reduced motion.
- Transições de navegação: fade simples em vez de slide.

---

## Focus e Navegação por Teclado

- Ordem de tab lógica em formulários (Onboarding, Settings).
- `returnKeyType="next"` / `"done"` em inputs encadeados.
- Escape de modais: botão fechar sempre visível e focável.

---

## Conteúdo Pedagógico

| Requisito | Implementação |
|-----------|---------------|
| Linguagem clara | Revisão de copy UX |
| Hierarquia de headings | Markdown → `accessibilityRole="header"` |
| Imagens em lições | `alt` obrigatório em packs |
| Timeout | Sem limite de tempo em exercícios (MVP) |

---

## Testes de Acessibilidade

### Automatizados (CI)

```bash
# eslint-plugin-react-native-a11y
npm run lint:a11y
```

Regras activas:
- `has-accessibility-label`
- `no-nested-touchables`
- `has-valid-accessibility-role`

### Manuais (checklist por release)

- [ ] Percorrer onboarding com VoiceOver ligado
- [ ] Completar exercício só com TalkBack
- [ ] Settings com font scale 200%
- [ ] Dark mode + leitor de ecrã
- [ ] Verificar contraste com ferramenta

### Dispositivos de Teste

| SO | Leitor | Versão mínima |
|----|--------|---------------|
| iOS | VoiceOver | iOS 16+ |
| Android | TalkBack | Android 12+ |

---

## Declaração de Acessibilidade (Produto)

Texto em Settings → Sobre:

> O CogniLearn OS foi desenhado para ser acessível a todos os aprendizes. Se encontrares barreiras de acessibilidade, contacta-nos em a11y@cognilearn.os.

---

## Roadmap A11y (Pós-MVP)

| Item | Prioridade |
|------|------------|
| Legendas para conteúdo áudio | Alta |
| Modo alto contraste | Média |
| Suporte completo Switch Control | Média |
| Localização EN com strings a11y | Média |

---

## Próximo Documento

[08_Animations.md](./08_Animations.md) — animações e micro-interações.
