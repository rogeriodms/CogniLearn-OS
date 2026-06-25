# Navegação

## Objetivo

Especificar a **arquitectura de navegação** da app CogniLearn OS com React Navigation 7: navegadores root, tab bar, stacks aninhados, deep linking e gestão do back stack.

---

## Visão Geral da Hierarquia

```
RootNavigator (Native Stack)
├── SplashScreen
├── OnboardingStack
│   ├── WelcomeScreen
│   ├── ProfileSetupScreen
│   ├── ModelDownloadScreen
│   └── PackSelectionScreen
└── MainTabs (Bottom Tab Navigator)
    ├── HomeStack
    │   ├── DashboardScreen
    │   ├── LessonScreen
    │   ├── ExerciseScreen
    │   └── SessionSummaryScreen
    ├── ReviewStack
    │   ├── ReviewListScreen
    │   └── ReviewSessionScreen
    ├── LibraryStack
    │   ├── PackListScreen
    │   └── PackDetailScreen
    └── MoreStack
        ├── ProfileScreen
        ├── AnalyticsScreen
        └── SettingsScreen
```

---

## Configuração Root

```typescript
// apps/mobile/src/navigation/RootNavigator.tsx
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const isBootstrapped = useAppStore(s => s.isBootstrapped);
  const hasCompletedOnboarding = useSettingsStore(s => s.onboardingComplete);

  if (!isBootstrapped) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer linking={linking} theme={navigationTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!hasCompletedOnboarding ? (
          <Stack.Screen name="Onboarding" component={OnboardingNavigator} />
        ) : (
          <Stack.Screen name="Main" component={MainTabNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
```

---

## Tipos de Navegação (TypeScript)

```typescript
// apps/mobile/src/navigation/types.ts
export type RootStackParamList = {
  Onboarding: undefined;
  Main: undefined;
};

export type OnboardingStackParamList = {
  Welcome: undefined;
  ProfileSetup: undefined;
  ModelDownload: { modelId?: string };
  PackSelection: undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  ReviewTab: undefined;
  LibraryTab: undefined;
  MoreTab: undefined;
};

export type HomeStackParamList = {
  Dashboard: undefined;
  Lesson: { lessonId: string; sessionId?: string };
  Exercise: { exerciseId: string; sessionId: string };
  SessionSummary: { sessionId: string };
};

export type ReviewStackParamList = {
  ReviewList: undefined;
  ReviewSession: { reviewIds: string[] };
};

export type MoreStackParamList = {
  Profile: undefined;
  Analytics: { period?: 'week' | 'month' | 'year' };
  Settings: undefined;
};
```

**Regra**: todos os `navigate()` devem ser type-safe via `NativeStackNavigationProp` e `RouteProp`.

---

## Tab Navigator

```typescript
// apps/mobile/src/navigation/TabNavigator.tsx
const Tab = createBottomTabNavigator<MainTabParamList>();

export function MainTabNavigator() {
  const { colors } = useTheme();
  const dueReviewCount = useDueReviewCount();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 56 + bottomInset,
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeStackNavigator}
        options={{
          tabBarLabel: 'Início',
          tabBarIcon: ({ color, size }) => <Icon name="home" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="ReviewTab"
        component={ReviewStackNavigator}
        options={{
          tabBarLabel: 'Revisar',
          tabBarBadge: dueReviewCount > 0 ? dueReviewCount : undefined,
          tabBarIcon: ({ color, size }) => <Icon name="refresh" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="LibraryTab"
        component={LibraryStackNavigator}
        options={{
          tabBarLabel: 'Biblioteca',
          tabBarIcon: ({ color, size }) => <Icon name="library" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="MoreTab"
        component={MoreStackNavigator}
        options={{
          tabBarLabel: 'Mais',
          tabBarIcon: ({ color, size }) => <Icon name="menu" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}
```

### Comportamento da Tab Bar

| Regra | Comportamento |
|-------|---------------|
| Sessão activa | Tab bar **oculta** em Lesson e Exercise |
| Deep link | Respeita tab correcta + stack |
| Badge Review | Actualizado via TanStack Query |
| Haptic | Feedback leve ao mudar tab (opcional) |

---

## Stacks Aninhados

### Home Stack (fluxo pedagógico principal)

```typescript
function HomeStackNavigator() {
  return (
    <HomeStack.Navigator>
      <HomeStack.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: 'Início' }}
      />
      <HomeStack.Screen
        name="Lesson"
        component={LessonScreen}
        options={({ route }) => ({
          title: 'Lição',
          gestureEnabled: false, // evitar saída acidental
        })}
      />
      <HomeStack.Screen
        name="Exercise"
        component={ExerciseScreen}
        options={{ headerShown: false }}
      />
      <HomeStack.Screen
        name="SessionSummary"
        component={SessionSummaryScreen}
        options={{
          title: 'Resumo',
          headerLeft: () => null, // forçar CTA para Dashboard
        }}
      />
    </HomeStack.Navigator>
  );
}
```

### Padrão de Header

| Ecrã | Header | Back |
|------|--------|------|
| Dashboard | Logo + streak | — |
| Lesson | Título + progresso | Confirmar saída |
| Exercise | Barra progresso inline | Confirmar saída |
| Settings | Título | Voltar |
| Analytics | Título + selector período | Voltar |

---

## Deep Linking

```typescript
// apps/mobile/src/navigation/linking.ts
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['cognilearn://', 'https://app.cognilearn.os'],
  config: {
    screens: {
      Main: {
        screens: {
          HomeTab: {
            screens: {
              Dashboard: 'home',
              Lesson: 'lesson/:lessonId',
              SessionSummary: 'session/:sessionId/summary',
            },
          },
          ReviewTab: {
            screens: {
              ReviewList: 'review',
              ReviewSession: 'review/session',
            },
          },
          MoreTab: {
            screens: {
              Settings: 'settings',
              Analytics: 'analytics',
            },
          },
        },
      },
      Onboarding: {
        screens: {
          Welcome: 'onboarding',
        },
      },
    },
  },
};
```

### Casos de Uso

| URL | Destino |
|-----|---------|
| `cognilearn://home` | Dashboard |
| `cognilearn://lesson/abc123` | LessonScreen (se pack instalado) |
| `cognilearn://review` | ReviewList com itens due |
| `cognilearn://settings` | Settings |

---

## Gestão do Back Stack

### Confirmação de Saída (Sessão Activa)

```typescript
function useLessonExitGuard(sessionId: string | undefined) {
  const navigation = useNavigation();

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!sessionId) return;

      e.preventDefault();
      Alert.alert(
        'Sair da lição?',
        'O progresso será guardado, mas a sessão ficará incompleta.',
        [
          { text: 'Continuar', style: 'cancel' },
          {
            text: 'Sair',
            style: 'destructive',
            onPress: () => navigation.dispatch(e.data.action),
          },
        ],
      );
    });
    return unsubscribe;
  }, [navigation, sessionId]);
}
```

### Reset após Onboarding

```typescript
navigation.reset({
  index: 0,
  routes: [{ name: 'Main' }],
});
```

---

## Navegação e Estado

| Dado | Onde passa | Exemplo |
|------|------------|---------|
| IDs de entidade | Route params | `lessonId`, `sessionId` |
| Estado complexo | Query cache / SQLite | Conteúdo da lição |
| Flags UI | Zustand | Wizard step onboarding |

**Anti-pattern**: passar objectos grandes nos params de rota.

---

## Tema de Navegação

```typescript
export function createNavigationTheme(colors: ThemeColors): Theme {
  return {
    dark: colors.background === darkColors.background,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.textPrimary,
      border: colors.border,
      notification: colors.error,
    },
  };
}
```

---

## Acessibilidade na Navegação

- Tab bar: `accessibilityRole="tab"`, `accessibilityState={{ selected }}`.
- Headers: `accessibilityRole="header"`.
- Anúncio VoiceOver ao mudar de tab: `AccessibilityInfo.announceForAccessibility`.
- Ordem de foco lógica em modais sobre stack.

---

## Performance

| Técnica | Benefício |
|---------|-----------|
| `lazy` nos tabs | Não monta stacks inactivos |
| `detachInactiveScreens` | Liberta memória de stacks |
| `freezeOnBlur` (react-native-screens) | Pausa re-renders |
| Memoização de `screenOptions` | Evita re-renders da tab bar |

---

## Testes de Navegação

```typescript
import { render, fireEvent } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';

it('navega de Dashboard para Lesson', async () => {
  const { getByText } = render(
    <NavigationContainer>
      <HomeStackNavigator />
    </NavigationContainer>,
  );

  fireEvent.press(getByText('Continuar lição'));
  expect(getByText('Lição')).toBeTruthy();
});
```

---

## Próximo Documento

[04_State_Management.md](./04_State_Management.md) — Zustand e TanStack Query.
