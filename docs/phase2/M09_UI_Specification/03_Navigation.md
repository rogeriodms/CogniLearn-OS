# M09-03 — Navegação (React Navigation v7)

> Arquitectura de navegação **type-safe** para CogniLearn OS MVP: root stack, onboarding, tabs, stacks aninhados, modals, deep links e integração com auth lock.

---

## 1. Objetivo e Escopo

### 1.1 Objetivo

Especificar navegadores, param lists TypeScript, comportamento do back stack, deep linking e regras de visibilidade da tab bar — implementável em `apps/mobile/src/navigation/`.

### 1.2 Stack Confirmada

| Pacote | Versão |
|--------|--------|
| `@react-navigation/native` | 7.x |
| `@react-navigation/native-stack` | 7.x |
| `@react-navigation/bottom-tabs` | 7.x |
| `react-native-screens` | 4.x |
| `react-native-safe-area-context` | 5.x |

### 1.3 Decisão: Expo Router vs Navigation Manual

**MVP**: React Navigation manual em `src/navigation/` para controlo total de tipos e testes. Expo Router avaliado pós-MVP.

---

## 2. Hierarquia de Navegadores

```mermaid
flowchart TB
    Root[RootStackNavigator]
    Root --> Splash[SplashScreen]
    Root --> Lock[LockScreen SCR-020]
    Root --> Onboarding[OnboardingStackNavigator]
    Root --> Main[MainTabNavigator]

    Onboarding --> W[Welcome SCR-002]
    Onboarding --> PS[ProfileSetup SCR-003]
    Onboarding --> PIN[PinSetup SCR-004]
    Onboarding --> MD[ModelDownload SCR-005]
    Onboarding --> PK[PackSelection SCR-006]

    Main --> HomeTab[HomeStackNavigator]
    Main --> ReviewTab[ReviewStackNavigator]
    Main --> LibraryTab[LibraryStackNavigator]
    Main --> MoreTab[MoreStackNavigator]

    HomeTab --> Dash[Dashboard SCR-007]
    HomeTab --> Lesson[Lesson SCR-008]
    HomeTab --> Exercise[Exercise SCR-010]
    HomeTab --> Summary[SessionSummary SCR-011]

    ReviewTab --> RList[ReviewList SCR-012]
    ReviewTab --> RSession[ReviewSession SCR-013]

    MoreTab --> Profile[Profile SCR-015]
    MoreTab --> Analytics[Analytics SCR-014]
    MoreTab --> Settings[Settings SCR-016]

    Settings --> PackMgr[PackManager SCR-017]
    Settings --> ModelMgr[ModelManager SCR-018]
    Settings --> Backup[BackupExport SCR-019]

    Lesson -. modal .-> Tutor[TutorChat SCR-009]
```

---

## 3. Param Lists TypeScript Completos

```typescript
// apps/mobile/src/navigation/types.ts

import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';

/** Root — SCR-001, SCR-020, onboarding vs main */
export type RootStackParamList = {
  Splash: undefined;
  Lock: { reason?: 'timeout' | 'cold_start' | 'manual' };
  Onboarding: NavigatorScreenParams<OnboardingStackParamList>;
  Main: NavigatorScreenParams<MainTabParamList>;
};

/** Onboarding — SCR-002 a SCR-006 */
export type OnboardingStackParamList = {
  Welcome: undefined;
  ProfileSetup: undefined;
  PinSetup: { skipAllowed?: boolean };
  ModelDownload: { modelId?: string; resumeDownload?: boolean };
  PackSelection: { preselectedPackId?: string };
};

/** Bottom tabs */
export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList>;
  ReviewTab: NavigatorScreenParams<ReviewStackParamList>;
  LibraryTab: NavigatorScreenParams<LibraryStackParamList>;
  MoreTab: NavigatorScreenParams<MoreStackParamList>;
};

/** Home pedagogical flow — SCR-007 a SCR-011 */
export type HomeStackParamList = {
  Dashboard: undefined;
  Lesson: {
    lessonId: string;
    sessionId?: string;
    packId?: string;
  };
  Exercise: {
    exerciseId: string;
    sessionId: string;
    lessonId: string;
  };
  SessionSummary: {
    sessionId: string;
  };
  TutorChat: {
    sessionId: string;
    lessonId: string;
    initialQuestion?: string;
  };
};

/** Review — SCR-012, SCR-013 */
export type ReviewStackParamList = {
  ReviewList: undefined;
  ReviewSession: {
    reviewIds: string[];
    mode?: 'due' | 'custom';
  };
};

/** Library (packs browse) */
export type LibraryStackParamList = {
  PackList: undefined;
  PackDetail: { packId: string };
};

/** More — SCR-014, SCR-015, SCR-016 + settings sub-stack */
export type MoreStackParamList = {
  Profile: undefined;
  Analytics: { period?: AnalyticsPeriod; topic?: string };
  Settings: undefined;
  PackManager: undefined;
  ModelManager: undefined;
  BackupExport: undefined;
};

export type AnalyticsPeriod = 'week' | 'month' | 'year';

/** Global augmentation — type-safe navigate() */
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
```

---

## 4. Screen Props Helpers

```typescript
// apps/mobile/src/navigation/screenProps.ts

export type RootStackScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;

export type OnboardingScreenProps<T extends keyof OnboardingStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<OnboardingStackParamList, T>,
    RootStackScreenProps<keyof RootStackParamList>
  >;

export type HomeScreenProps<T extends keyof HomeStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<HomeStackParamList, T>,
    BottomTabScreenProps<MainTabParamList, 'HomeTab'>
  >;

export type ReviewScreenProps<T extends keyof ReviewStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<ReviewStackParamList, T>,
    BottomTabScreenProps<MainTabParamList, 'ReviewTab'>
  >;

export type MoreScreenProps<T extends keyof MoreStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<MoreStackParamList, T>,
    BottomTabScreenProps<MainTabParamList, 'MoreTab'>
  >;
```

---

## 5. RootNavigator

```typescript
// apps/mobile/src/navigation/RootNavigator.tsx

import { NavigationContainer, NavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useRef, useEffect } from 'react';
import { useAppStore } from '../stores/app';
import { useSettingsStore } from '../stores/settings';
import { useAuthStore } from '../stores/auth';
import { linking } from './linking';
import { toNavigationTheme } from '../theme/navigationTheme';
import { useTheme } from '../providers/ThemeProvider';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);
  const { theme } = useTheme();
  const isBootstrapped = useAppStore(s => s.isBootstrapped);
  const onboardingComplete = useSettingsStore(s => s.onboardingComplete);
  const isLocked = useAuthStore(s => s.isLocked);

  if (!isBootstrapped) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      theme={toNavigationTheme(theme)}
      onReady={() => useAppStore.getState().setNavigationReady(true)}
    >
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
        {isLocked ? (
          <Stack.Screen name="Lock" component={LockScreen} />
        ) : !onboardingComplete ? (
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

## 6. OnboardingStackNavigator

```typescript
// apps/mobile/src/navigation/OnboardingNavigator.tsx

const OnboardingStack = createNativeStackNavigator<OnboardingStackParamList>();

export function OnboardingNavigator() {
  return (
    <OnboardingStack.Navigator
      screenOptions={{
        headerShown: true,
        headerBackTitle: 'Voltar',
        animation: 'slide_from_right',
      }}
    >
      <OnboardingStack.Screen
        name="Welcome"
        component={WelcomeScreen}
        options={{ headerShown: false }}
      />
      <OnboardingStack.Screen name="ProfileSetup" component={ProfileSetupScreen} options={{ title: 'Perfil' }} />
      <OnboardingStack.Screen name="PinSetup" component={PinSetupScreen} options={{ title: 'Segurança' }} />
      <OnboardingStack.Screen name="ModelDownload" component={ModelDownloadScreen} options={{ title: 'Modelo IA' }} />
      <OnboardingStack.Screen
        name="PackSelection"
        component={PackSelectionScreen}
        options={{ title: 'Pacotes', gestureEnabled: false }}
      />
    </OnboardingStack.Navigator>
  );
}
```

---

## 7. MainTabNavigator

```typescript
// apps/mobile/src/navigation/MainTabNavigator.tsx

const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_BAR_HIDDEN_ROUTES: Partial<Record<keyof MainTabParamList, string[]>> = {
  HomeTab: ['Lesson', 'Exercise', 'SessionSummary', 'TutorChat'],
  ReviewTab: ['ReviewSession'],
};

export function MainTabNavigator() {
  const { theme } = useTheme();
  const dueCount = useDueReviewCount();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.tabActive,
        tabBarInactiveTintColor: theme.colors.tabInactive,
        tabBarStyle: {
          backgroundColor: theme.colors.tabBarBackground,
          borderTopColor: theme.colors.tabBarBorder,
          height: theme.spacing.tabBarHeight + bottomInset,
          display: shouldHideTabBar(route) ? 'none' : 'flex',
        },
      })}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeStackNavigator}
        options={{
          tabBarLabel: 'Início',
          tabBarIcon: ({ color, size }) => <HomeIcon color={color} size={size} />,
          tabBarTestID: 'tab.home',
        }}
      />
      <Tab.Screen
        name="ReviewTab"
        component={ReviewStackNavigator}
        options={{
          tabBarLabel: 'Revisar',
          tabBarBadge: dueCount > 0 ? dueCount : undefined,
          tabBarIcon: ({ color, size }) => <RefreshIcon color={color} size={size} />,
          tabBarTestID: 'tab.review',
        }}
      />
      <Tab.Screen
        name="LibraryTab"
        component={LibraryStackNavigator}
        options={{
          tabBarLabel: 'Biblioteca',
          tabBarIcon: ({ color, size }) => <LibraryIcon color={color} size={size} />,
          tabBarTestID: 'tab.library',
        }}
      />
      <Tab.Screen
        name="MoreTab"
        component={MoreStackNavigator}
        options={{
          tabBarLabel: 'Mais',
          tabBarIcon: ({ color, size }) => <MenuIcon color={color} size={size} />,
          tabBarTestID: 'tab.more',
        }}
      />
    </Tab.Navigator>
  );
}
```

---

## 8. HomeStackNavigator

```typescript
const HomeStack = createNativeStackNavigator<HomeStackParamList>();

export function HomeStackNavigator() {
  return (
    <HomeStack.Navigator>
      <HomeStack.Screen name="Dashboard" component={DashboardScreen} options={{ headerShown: false }} />
      <HomeStack.Screen
        name="Lesson"
        component={LessonScreen}
        options={({ route }) => ({
          title: 'Lição',
          headerBackTitle: 'Início',
          animation: 'slide_from_right',
        })}
      />
      <HomeStack.Screen
        name="Exercise"
        component={ExerciseScreen}
        options={{ title: 'Exercício', gestureEnabled: false }}
      />
      <HomeStack.Screen
        name="SessionSummary"
        component={SessionSummaryScreen}
        options={{ title: 'Resumo', headerBackVisible: false, gestureEnabled: false }}
      />
      <HomeStack.Group screenOptions={{ presentation: 'modal' }}>
        <HomeStack.Screen
          name="TutorChat"
          component={TutorChatScreen}
          options={{ title: 'Tutor IA', presentation: 'modal' }}
        />
      </HomeStack.Group>
    </HomeStack.Navigator>
  );
}
```

---

## 9. Typed Navigation Hooks

```typescript
// apps/mobile/src/navigation/hooks.ts

import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList, RootStackParamList } from './types';

export function useHomeNavigation() {
  return useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
}

export function useHomeRoute<T extends keyof HomeStackParamList>() {
  return useRoute<RouteProp<HomeStackParamList, T>>();
}

/** Exemplo uso type-safe */
export function navigateToLesson(lessonId: string, sessionId?: string) {
  const navigation = useHomeNavigation();
  navigation.navigate('Lesson', { lessonId, sessionId });
}

/** Proibido: navigation.navigate('Lesson' as any, ...) */
```

---

## 10. Deep Linking

### 10.1 Configuração

```typescript
// apps/mobile/src/navigation/linking.ts

import type { LinkingOptions } from '@react-navigation/native';
import * as Linking from 'expo-linking';
import type { RootStackParamList } from './types';

const prefix = Linking.createURL('/');

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [prefix, 'cognilearn://', 'https://app.cognilearn.os'],
  config: {
    screens: {
      Lock: 'lock',
      Onboarding: {
        screens: {
          Welcome: 'onboarding',
          ProfileSetup: 'onboarding/profile',
          PinSetup: 'onboarding/pin',
          ModelDownload: 'onboarding/model',
          PackSelection: 'onboarding/pack',
        },
      },
      Main: {
        screens: {
          HomeTab: {
            screens: {
              Dashboard: 'home',
              Lesson: 'lesson/:lessonId',
              Exercise: 'exercise/:exerciseId',
              SessionSummary: 'session/:sessionId/summary',
              TutorChat: 'session/:sessionId/tutor',
            },
          },
          ReviewTab: {
            screens: {
              ReviewList: 'review',
              ReviewSession: 'review/session',
            },
          },
          LibraryTab: {
            screens: {
              PackList: 'library',
              PackDetail: 'library/:packId',
            },
          },
          MoreTab: {
            screens: {
              Profile: 'profile',
              Analytics: 'analytics',
              Settings: 'settings',
              PackManager: 'settings/packs',
              ModelManager: 'settings/models',
              BackupExport: 'settings/backup',
            },
          },
        },
      },
    },
  },
};
```

### 10.2 Exemplos de URLs

| URL | Destino |
|-----|---------|
| `cognilearn://home` | Dashboard |
| `cognilearn://lesson/L002-past-simple` | Lesson SCR-008 |
| `cognilearn://review` | Review List |
| `cognilearn://analytics?period=month` | Analytics |
| `cognilearn://settings/backup` | Backup SCR-019 |

### 10.3 Parsing de Query Params

```typescript
export function parseAnalyticsParams(
  params: MoreStackParamList['Analytics']
): { period: AnalyticsPeriod; topic?: string } {
  return {
    period: params.period ?? 'week',
    topic: params.topic,
  };
}
```

---

## 11. Auth Lock Integration

```typescript
// apps/mobile/src/navigation/authNavigation.ts

import { AppState, AppStateStatus } from 'react-native';
import { useAuthStore } from '../stores/auth';
import { useSettingsStore } from '../stores/settings';

export function useAuthLockNavigation() {
  const lockTimeoutMin = useSettingsStore(s => s.lockTimeoutMin);
  const setLocked = useAuthStore(s => s.setLocked);

  useEffect(() => {
    let backgroundAt: number | null = null;

    const handler = (state: AppStateStatus) => {
      if (state === 'background') {
        backgroundAt = Date.now();
      }
      if (state === 'active' && backgroundAt) {
        const elapsed = Date.now() - backgroundAt;
        if (elapsed > lockTimeoutMin * 60 * 1000) {
          setLocked(true, 'timeout');
        }
        backgroundAt = null;
      }
    };

    const sub = AppState.addEventListener('change', handler);
    return () => sub.remove();
  }, [lockTimeoutMin, setLocked]);
}
```

**Fluxo**: `Main` → (background timeout) → `Lock` → PIN OK → `Main` (preserva stack).

---

## 12. Back Stack Behaviour

| Ecrã | Back | Gesture |
|------|------|---------|
| Dashboard | — | — |
| Lesson | → Dashboard | ✓ |
| Exercise | → Lesson (confirm) | ✗ |
| SessionSummary | Reset → Dashboard | ✗ |
| TutorChat | Dismiss modal | ✓ swipe down |
| ReviewSession | → ReviewList | ✓ |
| PackManager | → Settings | ✓ |
| Onboarding PackSelection | ✗ (gesture disabled) | ✗ |

### 12.1 Confirm Exit Session

```typescript
export function useConfirmExitSession(navigation: HomeNavigationProp) {
  return () => {
    Alert.alert(
      'Sair da lição?',
      'O progresso desta sessão será guardado.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sair', onPress: () => navigation.popToTop() },
      ]
    );
  };
}
```

---

## 13. Navigation State Persistence

```typescript
// apps/mobile/src/navigation/statePersistence.ts

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NavigationState } from '@react-navigation/native';

const PERSIST_KEY = 'NAVIGATION_STATE_V1';

export async function persistNavigationState(state: NavigationState | undefined) {
  if (state) await AsyncStorage.setItem(PERSIST_KEY, JSON.stringify(state));
}

export async function restoreNavigationState(): Promise<NavigationState | undefined> {
  const raw = await AsyncStorage.getItem(PERSIST_KEY);
  return raw ? JSON.parse(raw) : undefined;
}
```

**Regra**: não persistir durante onboarding incompleto ou lock activo.

---

## 14. Mapeamento SCR → Route Name

| SCR | Route Name | Navigator |
|-----|------------|-----------|
| SCR-001 | (fora nav) Splash | — |
| SCR-002 | Welcome | Onboarding |
| SCR-003 | ProfileSetup | Onboarding |
| SCR-004 | PinSetup | Onboarding |
| SCR-005 | ModelDownload | Onboarding |
| SCR-006 | PackSelection | Onboarding |
| SCR-007 | Dashboard | HomeTab |
| SCR-008 | Lesson | HomeTab |
| SCR-009 | TutorChat | HomeTab (modal) |
| SCR-010 | Exercise | HomeTab |
| SCR-011 | SessionSummary | HomeTab |
| SCR-012 | ReviewList | ReviewTab |
| SCR-013 | ReviewSession | ReviewTab |
| SCR-014 | Analytics | MoreTab |
| SCR-015 | Profile | MoreTab |
| SCR-016 | Settings | MoreTab |
| SCR-017 | PackManager | MoreTab |
| SCR-018 | ModelManager | MoreTab |
| SCR-019 | BackupExport | MoreTab |
| SCR-020 | Lock | Root |

---

## 15. Test IDs de Navegação

| Elemento | testID |
|----------|--------|
| Tab Início | `tab.home` |
| Tab Revisar | `tab.review` |
| Tab Biblioteca | `tab.library` |
| Tab Mais | `tab.more` |
| Header back | `header.back` |

---

## 16. Maestro E2E Flows

```yaml
# .maestro/flows/start-lesson.yaml
appId: com.cognilearn.mobile
---
- tapOn:
    id: tab.home
- tapOn:
    id: button.start-session
- assertVisible:
    id: screen.lesson
```

---

## 17. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M09-03-01 | Zero `any` em navigation/types.ts | tsc --noEmit |
| AC-M09-03-02 | Tab bar oculta em Lesson/Exercise | teste E2E |
| AC-M09-03-03 | Deep link lesson/:id funciona | Maestro |
| AC-M09-03-04 | Lock interrompe Main | teste auth |
| AC-M09-03-05 | SessionSummary sem back | opções stack |
| AC-M09-03-06 | Global RootParamList augmentado | tsc |
| AC-M09-03-07 | Badge review sincronizado | integração query |
| AC-M09-03-08 | 20 SCR mapeados | tabela §14 |

---

## 18. Referências

| Documento | Ligação |
|-----------|---------|
| M09 `01_Wireframes.md` | Layout ecrãs |
| Part 7 `03_Navigation.md` | Origem Fase 1 |
| M13 Segurança | Lock screen |
| React Navigation v7 docs | API oficial |

---

*Versão 1.0.0 — Junho 2025*
