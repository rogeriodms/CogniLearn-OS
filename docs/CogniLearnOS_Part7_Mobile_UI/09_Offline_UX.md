# Experiência Offline (Offline UX)

## Objetivo

Definir os **padrões de UX offline-first** na app mobile: estados de carregamento, download de modelos e packs, indicadores de progresso, mensagens ao utilizador e recuperação de erros — sem dependência de rede.

---

## Princípio Fundamental

> O utilizador nunca deve sentir que a app "não funciona" por falta de internet.

A rede é **opcional** no MVP. Toda a copy evita referências a "ligar à internet" excepto no download inicial de modelos/packs.

---

## Tipos de Carregamento

| Tipo | Duração típica | Padrão UI |
|------|----------------|-----------|
| Bootstrap DB | 0.5–2 s | Splash fullscreen |
| Query cache hit | < 16 ms | Conteúdo imediato |
| Query SQLite | 50–200 ms | Skeleton |
| Load LLM | 5–15 s | Overlay com progresso |
| Inferência tutor | 1–5 s | Typing indicator |
| Download GGUF | minutos | Ecrã dedicado + background |
| Instalar pack | 10–60 s | Progress bar + cancelável |

---

## Hierarquia de Estados

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Loading: fetch local
    Loading --> Success: data ready
    Loading --> Empty: no records
    Loading --> Error: DB/IO fail
    Success --> Refreshing: pull-to-refresh
    Refreshing --> Success
    Error --> Loading: retry
```

**Nota**: não existe estado `Offline` separado — a app assume sempre modo local.

---

## Skeleton Screens

Preferir skeleton a spinners para conteúdo estruturado.

### Dashboard Skeleton

```
┌─────────────────────────────┐
│  ████████████               │
│  ┌─────────────────────────┐│
│  │ ████████████████        ││
│  │ ████████░░░░░░░░        ││
│  └─────────────────────────┘│
│  ┌───┐ ┌───┐ ┌───┐         │
│  │░░░│ │░░░│ │░░░│         │
│  └───┘ └───┘ └───┘         │
└─────────────────────────────┘
```

### Lesson Skeleton

Três blocos de texto + retângulo de exemplo.

**Implementação**: `Skeleton` com `react-native-reanimated` shimmer (opacity 0.3↔0.7).

---

## Download do Modelo LLM

### Fluxo UX

```mermaid
sequenceDiagram
    participant U as Utilizador
    participant UI as ModelDownloadScreen
    participant FS as FileSystem
    participant Store as Zustand

    U->>UI: Inicia download
    UI->>FS: downloadAsync(url, path, callback)
    loop Progress
        FS-->>UI: bytesWritten/total
        UI->>Store: setProgress(pct)
    end
    FS-->>UI: complete
    UI->>U: Navega próximo passo
```

### UI de Progresso

```typescript
interface ModelDownloadState {
  status: 'idle' | 'downloading' | 'paused' | 'complete' | 'error';
  bytesDownloaded: number;
  totalBytes: number;
  progress: number; // 0-1
  error: string | null;
  canResume: boolean;
}
```

| Elemento | Descrição |
|----------|-----------|
| Barra | `ProgressBar variant="download"` |
| Texto | "1.5 GB / 2.4 GB" |
| ETA | Estimativa baseada em velocidade média |
| Pausar | Guarda estado em MMKV para resume |
| Saltar | Modo limitado sem tutor IA |

### Download em Background

- iOS: `expo-file-system` com `resumable`;
- Android: notificação de progresso (fase 2);
- Ao retomar app: restaurar progresso de MMKV.

### Erros de Download

| Erro | Mensagem | Acção |
|------|----------|-------|
| Espaço insuficiente | "Precisas de X GB livres" | Abrir Settings armazenamento |
| Ficheiro corrupto | "Download incompleto" | Reiniciar download |
| Interrompido | "Download pausado" | Botão Continuar |

---

## Instalação de Knowledge Packs

Similar ao modelo, mas menor (10–100 MB):

```
┌─────────────────────────────┐
│  A instalar: Inglês B1      │
│  ████████████░░░░  75%       │
│  A indexar conteúdo...      │
│                             │
│  ⓘ Podes usar a app quando  │
│    terminar                 │
└─────────────────────────────┘
```

Fases:
1. Download assets (FileSystem)
2. Ingestão chunks (SQLite)
3. Geração embeddings (barra secundária)
4. Complete → invalidate `queryKeys.packs.installed`

---

## Inferência LLM — Estados UX

| Estado `ModelStatus` | UI |
|---------------------|-----|
| `idle` | Botão tutor desactivado + hint "Modelo não carregado" |
| `loading` | Spinner no botão tutor |
| `ready` | Botão activo |
| `inferring` | Typing indicator; input desactivado |
| `error` | Toast + "Tentar novamente" |

### Carregamento Lazy do Modelo

Primeira pergunta ao tutor dispara load:

```
┌─────────────────────────────┐
│  A preparar o tutor IA...   │
│  ○ ○ ○                      │
│  Isto pode demorar ~10 s    │
│  na primeira vez            │
└─────────────────────────────┘
```

---

## Pull-to-Refresh

Em Dashboard e Review List — **refresh local** (re-query SQLite):

```typescript
<RefreshControl
  refreshing={isRefetching}
  onRefresh={refetch}
  tintColor={colors.primary}
/>
```

Sem mensagem "sem ligação" — apenas actualiza dados locais.

---

## Empty States Offline-Aware

| Contexto | Mensagem |
|----------|----------|
| Sem packs | "Instala um pacote para começar" |
| Sem revisões due | "Estás em dia! 🎉" |
| Sem sessão activa | "Começa uma nova lição" |
| Sem analytics | "Estuda hoje para ver progresso" |

Nunca: "Verifica a tua ligação à internet".

---

## Gestão de Armazenamento

Settings → Dados:

```
Espaço utilizado: 3.2 GB
├── Modelo IA: 2.4 GB
├── Packs: 0.6 GB
├── Base de dados: 0.15 GB
└── Cache: 0.05 GB

[ Limpar cache ]
[ Remover modelo ]
```

Alerta quando > 80% do espaço livre do dispositivo.

---

## Sincronização Futura (Placeholder)

No MVP, **não há UI de sync**. Reservar em Settings:

```
Sincronização na nuvem
  Em breve — os teus dados continuam
  seguros neste dispositivo.
```

Evita confusão do utilizador à procura de login.

---

## Resiliência e Recuperação

| Cenário | UX |
|---------|-----|
| Crash durante exercício | Ao reabrir: retoma sessão activa |
| DB locked | Retry automático 3×; depois erro |
| LLM OOM | Dialog: "Reiniciar tutor" / "Modo só texto" |
| Pack incompleto | Card com estado "Instalação falhou" |

### Snackbar de Recuperação

```typescript
<Toast
  type="info"
  message="Sessão restaurada onde paraste"
  duration={3000}
/>
```

---

## Indicadores Discretos

| Indicador | Onde | Quando |
|-----------|------|--------|
| Dot verde no tutor | Lesson | Modelo ready |
| Badge tab Review | Tab bar | Itens due > 0 |
| Banner amarelo | Settings | Espaço < 1 GB |
| Spinner inline | Button | Mutation em curso |

**Sem** ícone global de "offline" — redundante em app offline-first.

---

## Copy Guidelines

| Evitar | Preferir |
|--------|----------|
| "Sem internet" | "A preparar conteúdo local" |
| "Sincronizar" | "Actualizar" |
| "Servidor" | "Dispositivo" / "App" |
| "Cloud" | "Este dispositivo" |

---

## Métricas UX (Analytics Local)

Eventos `analytics_events`:

- `download_model_started` / `completed` / `failed`
- `pack_install_started` / `completed`
- `llm_first_inference_ms`
- `skeleton_shown_ms` (tempo até conteúdo)

---

## Próximo Documento

[10_UI_API.md](./10_UI_API.md) — hooks e interfaces públicas da camada UI.
