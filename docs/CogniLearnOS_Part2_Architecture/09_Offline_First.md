# Estratégia Offline-First

## Introdução

O **offline-first** não é apenas "funciona sem internet" — é uma **filosofia de design** que inverte a premissa tradicional de aplicações cloud-centric: em vez de tratar o dispositivo como um cliente fino que cacheia dados do servidor, o CogniLearn OS trata o **dispositivo como a fonte de verdade** e a rede como um canal opcional de conveniência.

Este documento detalha a estratégia offline-first: princípios, arquitectura de dados, gestão de conectividade, sincronização futura, UX offline e padrões de resiliência. Decisão formal: **ADR-001**.

---

## Princípios Offline-First

| # | Princípio | Implicação prática |
|---|-----------|-------------------|
| P1 | **Local é primário** | SQLite e filesystem são source of truth |
| P2 | **Rede é optimização** | Download de modelo/packs melhora setup, não bloqueia estudo |
| P3 | **Falha de rede é não-evento** | Sem erros, toasts ou estados "sem ligação" no fluxo core |
| P4 | **Dados do aprendiz nunca saem** | Sem telemetria obrigatória; export opt-in futuro |
| P5 | **Idempotência** | Operações repetíveis sem duplicar estado |
| P6 | **Degradação graciosa** | Se LLM não carregado, UI oferece modo revisão (não crash) |

```mermaid
flowchart LR
    subgraph traditional [Cloud-First]
        C[Cloud API] --> Cache[Cache local]
        Cache --> UI1[UI]
    end

    subgraph offline [Offline-First CogniLearn]
        DB[(SQLite)] --> ENG[Engines]
        ENG --> UI2[UI]
        NET[Rede] -.->|opcional| DB
    end
```

---

## Arquitectura de Dados Offline

### Camadas de Persistência

```mermaid
flowchart TB
    subgraph hot [Camada Quente — Acesso frequente]
        MMKV[MMKV<br/>prefs, flags, cache UI]
        MEM[In-memory<br/>sessão activa, modelo carregado]
    end

    subgraph warm [Camada Morna — Estruturada]
        SQL[(SQLite + Drizzle<br/>domínio, eventos, índices)]
    end

    subgraph cold [Camada Fria — Blobs]
        FS[File System<br/>GGUF, packs, backups]
    end

    ENG[Engines] --> MEM
    ENG --> SQL
    ENG --> FS
    UI[Mobile UI] --> MMKV
```

| Camada | Tecnologia | Dados | TTL |
|--------|-----------|-------|-----|
| Quente | MMKV | Tema, último pack, onboarding done | Permanente |
| Quente | In-memory | Sessão activa, LRU de chunks | Ciclo de vida app |
| Morna | SQLite | Mastery, sessões, eventos, embeddings index | Permanente |
| Fria | File system | Modelo GGUF (~2,5 GB), packs (~100–500 MB) | Até delete manual |

### Transacções e Consistência

| Operação | Transacção | Rollback |
|----------|-----------|----------|
| Submit answer | SQLite BEGIN → session + attempt + event | ROLLBACK em falha |
| Import pack | BEGIN → metadata + chunks + embeddings | Delete parcial + ROLLBACK |
| Consolidate memory | BEGIN → mastery updates + episódios | ROLLBACK |
| Analytics append | INSERT único (append-only) | Log erro; não bloqueia UX |

**WAL mode** activado para permitir leituras (dashboard) durante escritas (sessão).

---

## Estados de Conectividade

### Modelo de Conectividade (não bloqueante)

```mermaid
stateDiagram-v2
    [*] --> Unknown
    Unknown --> Offline: sem interface
    Unknown --> Online: interface activa
    Online --> Offline: perda de rede
    Offline --> Online: rede disponível
    note right of Offline
        Estado default assumido.
        Nenhuma funcionalidade bloqueada.
    end note
    note right of Online
        Pode iniciar downloads
        opcionais em background.
    end note
```

O app **não muda de modo** entre online/offline para funcionalidades core. A conectividade afecta apenas:

| Com rede | Sem rede |
|----------|----------|
| Download modelo GGUF | Modelo já descarregado necessário |
| Download Knowledge Pack da CDN | Import local / pack bundled |
| Actualização da app (store) | Versão instalada |
| Verificação de updates de pack | Packs instalados |

### NetInfo (uso restrito)

```typescript
// apps/mobile — uso permitido APENAS para features opcionais
const { isConnected } = useNetInfo();

// ✅ Permitido
if (isConnected) showOptionalPackDownload();

// ❌ Proibido
if (!isConnected) disableStartSession();
```

---

## Ciclo de Vida Offline da App

```mermaid
sequenceDiagram
    participant U as Utilizador
    participant App as Mobile App
    participant FS as File Store
    participant SQL as SQLite
    participant LLM as llm-runtime

    U->>App: Primeiro arranque
    App->>SQL: Migrar schema
    App->>App: Onboarding

    alt Modelo não existe
        App->>U: Pedir download OU import ficheiro
        U->>App: Download / seleccionar .gguf
        App->>FS: Guardar modelo
    end

    alt Pack não existe
        App->>U: Importar pack
        U->>App: Seleccionar .cognipack
        App->>SQL: Indexar conteúdo
        App->>FS: Copiar assets
    end

    U->>App: Iniciar sessão (offline)
    App->>LLM: Lazy load modelo
    LLM->>FS: Ler GGUF
    App->>SQL: Ler mastery + chunks
    App-->>U: Sessão activa
```

---

## Gestão de Recursos Offline

### Orçamento de Memória

| Componente | Budget MVP | Acção em pressure |
|-----------|-----------|------------------|
| Modelo LLM | ~2,5 GB disco, ~1,5 GB RAM | `unload()` em memory warning |
| Embeddings index | ~50 MB RAM | Query directa SQLite |
| Sessão activa | ~10 MB | Limpar ao completar |
| RAG context | max 4K tokens | Truncar chunks |

### Orçamento de Disco

```typescript
interface StorageBudget {
  modelGguf: number;      // ~2.5 GB
  packs: number;          // ~500 MB cada
  database: number;       // cresce com uso; vacuum periódico
  backups: number;        // ~50 MB; rotação
  minFreeSpace: number;   // 500 MB reserva SO
}
```

UI alerta quando `freeSpace < minFreeSpace + pendingDownload`.

### Gestão do Modelo LLM

```mermaid
flowchart TB
    Start[Pedido de inferência] --> Loaded{Modelo carregado?}
    Loaded -->|Sim| Infer[Inferir]
    Loaded -->|Não| Load[Carregar GGUF]
    Load --> MemCheck{RAM suficiente?}
    MemCheck -->|Sim| Infer
    MemCheck -->|Não| Degrade[Modo degradado:<br/>revisão sem LLM]
    Infer --> Done[Resposta]
```

---

## Knowledge Packs Offline

### Estratégias de Distribuição

| Estratégia | Offline? | MVP |
|-----------|---------|-----|
| Bundled no app | ✅ | English pack lite (opcional) |
| Sideload (ficheiro) | ✅ | **Principal** |
| CDN download | ⚠️ Requer rede uma vez | Secundário |
| QR / partilha AirDrop | ✅ | Futuro |

### Import Offline (fluxo)

1. Utilizador selecciona ficheiro `.cognipack` ou pasta
2. `content-engine` valida `manifest.json` + checksums
3. `rag-engine` indexa chunks e embeddings no SQLite
4. Estado: `PackStatus.Ready` — disponível para sessões
5. Em falha: rollback transaccional; mensagem clara

---

## Eventos e Analytics Offline

Analytics é **100% local** no MVP:

```mermaid
flowchart LR
    EV[Domain Events] --> AH[Analytics Handlers]
    AH --> AE[(analytics_events)]
    AE --> AGG[Agregações diárias]
    AGG --> DASH[Dashboard UI]
```

| Propriedade | Valor |
|------------|-------|
| Retenção | 365 dias (configurável) |
| Export | CSV/JSON opt-in (futuro) |
| Sync cloud | Não existe no MVP |
| PII | Nenhum — apenas learnerId local |

---

## Backup e Recuperação Offline

### Estratégia de Backup Local

| Tipo | Frequência | Localização |
|------|-----------|-------------|
| Auto-backup SQLite | Após cada sessão completada | `backups/cognilearn-{timestamp}.db` |
| Rotação | Manter últimos 5 | Delete mais antigo |
| Backup manual | Acção do utilizador | Partilha via SO (export) |

### Recuperação

```mermaid
flowchart TB
    Corrupt{DB corrompida?}
    Corrupt -->|Sim| Restore[Restaurar último backup]
    Corrupt -->|Não| OK[Operação normal]
    Restore --> Verify[Verificar integridade]
    Verify -->|OK| OK
    Verify -->|Falha| Factory[Reset com aviso<br/>packs e modelo preservados]
```

---

## UX Offline (Resumo)

| Ecrã | Comportamento offline |
|------|----------------------|
| Home | Dashboard com dados locais; sem skeleton infinito |
| Sessão | Funcional; LLM local |
| Biblioteca packs | Lista packs instalados; import local |
| Definições | Download modelo com progress; sem "ligue-se" |
| Relatórios | Dados de analytics local |

**Indicadores proibidos no fluxo core**:
- Banner "Sem ligação à internet"
- Botões desactivados por offline
- Retry automático de API inexistente

**Indicadores permitidos** (features opcionais):
- "Download disponível" quando online
- Progress bar de download de modelo

Detalhes completos na Parte 7 — `09_Offline_UX.md`.

---

## Sincronização Futura (Pós-MVP)

> Não implementado no MVP. Documentado para coerência arquitectural.

### Princípios de Sync Futuro

1. **Opt-in explícito** — utilizador activa sync
2. **Local continua primário** — sync é backup/conveniência
3. **Conflict resolution documentada** — last-write-wins ou CRDT por entidade
4. **E2E encryption** — servidor não lê conteúdo pedagógico

```mermaid
flowchart TB
    subgraph device [Dispositivo — Source of Truth]
        SQL1[(SQLite)]
    end

    subgraph sync [Sync Engine — Futuro]
        SE[sync-engine]
        QUEUE[outbox events]
    end

    subgraph cloud [Cloud — Opcional]
        API[Sync API]
        BLOB[Encrypted blobs]
    end

    SQL1 <--> SE
    SE --> QUEUE
    QUEUE -.->|quando online| API
    API --> BLOB
```

Entidades candidatas a sync (prioridade):

| Entidade | Estratégia provável |
|----------|-------------------|
| Mastery records | Merge por timestamp |
| Sessions | Append-only |
| Analytics | Export only |
| Knowledge Packs | Re-download; não sync |
| Modelo GGUF | Nunca sync — re-download |

**Requer ADR dedicado antes de implementação.**

---

## Testes Offline

| Teste | Como |
|-------|------|
| Unit | Mocks de ports; sem rede |
| Integração | SQLite in-memory; filesystem temp |
| E2E | Modo avião no dispositivo/simulador |
| Soak | 2h sessão contínua offline |
| Recovery | Kill app mid-transaction; verificar WAL |

### Checklist de Aceitação Offline

- [ ] App arranca e completa sessão em modo avião
- [ ] Import de pack funciona sem rede
- [ ] Progresso persiste após force-quit
- [ ] Backup restaura mastery correctamente
- [ ] LLM unload/reload sem perda de sessão
- [ ] Nenhum request HTTP no fluxo core (verificar com proxy)

---

## Monitorização Offline

Sem telemetria cloud, monitorização é **local**:

| Métrica | Onde | Uso |
|---------|------|-----|
| Inference latency | `analytics_events` | Optimização |
| DB size | Settings UI | Gestão de espaço |
| Crash logs | Expo / OS nativo | Debug |
| Event handler failures | Log local rotativo | Diagnóstico |

---

## Anti-Padrões Offline

| Anti-padrão | Correção |
|-------------|----------|
| `fetch()` no use case | Port com implementação offline |
| Assumir rede no arranque | Default offline; rede é bonus |
| Cache como source of truth | SQLite é primário |
| Sync silencioso no MVP | Não implementar até ADR |
| Bloquear UI à espera de LLM | Loading state + modo revisão |

---

## Resumo

Offline-first no CogniLearn OS significa que **SQLite, filesystem e engines locais** são a fundação; a rede serve apenas setup e conveniência. Transacções garantem consistência; eventos alimentam analytics local; backups protegem contra perda; UX nunca pune o utilizador por estar desconectado. Qualquer funcionalidade que exija rede deve ser explicitamente opt-in e documentada com ADR.
