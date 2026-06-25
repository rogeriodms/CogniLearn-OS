# Jornadas do Utilizador — CogniLearn OS

> Mapeamento end-to-end das jornadas principais, com diagramas, touchpoints, emoções e ligação a requisitos.

---

## Visão Geral das Jornadas

| Jornada | Persona | Trigger | Duração | RF Principal |
|---------|---------|---------|---------|--------------|
| J1 — Onboarding | Todas | Instalação | 5–10 min | RF-001, RF-002 |
| J2 — Primeira Sessão | Ana, Carla | Pós-onboarding | 20–30 min | RF-003–RF-008 |
| J3 — Sessão Recorrente | Bruno | Rotina diária | 40–50 min | RF-005–RF-009 |
| J4 — Import Knowledge Pack | David, Bruno | Necessidade de conteúdo | 3–5 min | RF-010 |
| J5 — Consulta Analytics | Bruno | Fim de semana | 5 min | RF-009 |
| J6 — Recuperação de Erro | Carla | Padrão de erros | 15 min | RF-006, RF-008 |

---

## J1 — Onboarding (Primeira Utilização)

### Resumo

O utilizador instala a app, cria perfil, configura autenticação e chega ao Dashboard com o English Knowledge Pack pré-instalado.

### Diagrama

```mermaid
journey
    title J1 - Onboarding
    section Instalação
      Descarregar app: 3: Utilizador
      Abrir app: 4: Utilizador
    section Perfil
      Ecrã boas-vindas: 4: Utilizador
      Inserir nome e meta: 4: Utilizador
      Confirmar perfil: 5: Utilizador
    section Segurança
      Configurar PIN: 3: Utilizador
      Activar biometria: 4: Utilizador
    section Setup IA
      Verificar modelo LLM: 3: Utilizador, Sistema
      Carregar modelo: 2: Sistema
    section Pronto
      Dashboard com pack English: 5: Utilizador
```

### Fluxo Detalhado

```mermaid
flowchart TD
    A[Instalar App] --> B[Splash Screen]
    B --> C{Primeiro arranque?}
    C -->|Sim| D[Ecrã Boas-vindas]
    C -->|Não| Z[Auth PIN/Biometria]
    D --> E[Criar Perfil]
    E --> F[Nome + Meta de aprendizado]
    F --> G[Configurar PIN]
    G --> H{Biometria disponível?}
    H -->|Sim| I[Oferecer biometria]
    H -->|Não| J[Verificar modelo LLM]
    I --> J
    J --> K{Modelo presente?}
    K -->|Sim| L[Carregar modelo]
    K -->|Não| M[Download modelo - única vez com rede]
    M --> L
    L --> N[Verificar English Pack]
    N --> O[Dashboard - Pronto!]
    Z --> O
```

### Touchpoints e Emoções

| Passo | Ecrã | Acção | Emoção | RF/NFR |
|-------|------|-------|--------|--------|
| 1 | Splash | Logo + loading | Curiosidade | — |
| 2 | Boas-vindas | Valor proposition | Interesse | NFR-UX-002 |
| 3 | Criar perfil | Nome, meta | Engajamento | RF-001 |
| 4 | Auth setup | PIN + biometria | Cautela → Confiança | RF-002 |
| 5 | Modelo LLM | Progress bar | Impaciência → Alívio | RF-003, NFR-AI-001 |
| 6 | Dashboard | Pack English visível | Entusiasmo | RF-010, RF-009 |

### Critérios de Sucesso

- Tempo total < 10 minutos (NFR-UX-001)
- ≤ 5 ecrãs (NFR-UX-002)
- Perfil e Twin criados (AC-RF001-01, AC-RF008-01)
- Zero chamadas de rede após modelo embarcado (NFR-OFF-001)

---

## J2 — Primeira Sessão de Aprendizado

### Resumo

Ana completa a sua primeira sessão de inglês: lição adaptativa, exercícios, feedback e reflection.

### Diagrama

```mermaid
sequenceDiagram
    actor Ana
    participant Dashboard
    participant Planner
    participant Teacher
    participant RAG
    participant LLM
    participant Examiner
    participant Reflection
    participant Memory
    participant Twin

    Ana->>Dashboard: Iniciar sessão
    Dashboard->>Planner: Pedir plano
    Planner->>Twin: Consultar perfil
    Twin-->>Planner: Metas + mastery vazio
    Planner-->>Dashboard: Plano: Lição A1.1
    Dashboard->>Ana: Apresentar lição
    Ana->>Teacher: Iniciar explicação
    Teacher->>RAG: Retrieval "greetings A1"
    RAG-->>Teacher: Top-5 chunks
    Teacher->>LLM: Gerar explicação + context
    LLM-->>Teacher: Texto explicativo
    Teacher-->>Ana: Explicação personalizada
    Ana->>Examiner: Pronto para exercícios
    Examiner->>LLM: Gerar 3 exercícios
    LLM-->>Examiner: Exercícios MCQ
    Examiner-->>Ana: Exercício 1
    Ana->>Examiner: Resposta
    Examiner->>LLM: Avaliar resposta
    LLM-->>Examiner: Correcto + explicação
    Examiner-->>Ana: Feedback
    Note over Ana,Examiner: Repete para exercícios 2-3
    Ana->>Reflection: Sessão completa
    Reflection->>LLM: Sintetizar sessão
    LLM-->>Reflection: Resumo + insights
    Reflection->>Memory: Consolidar memórias
    Memory->>Twin: Actualizar Twin
    Reflection-->>Ana: Resumo da sessão
    Ana->>Dashboard: Ver mastery actualizado
```

### Fluxo de Estados

```mermaid
stateDiagram-v2
    [*] --> Dashboard
    Dashboard --> Planning: Iniciar sessão
    Planning --> Lesson: Plano aceite
    Lesson --> Exercise: Explicação completa
    Exercise --> Exercise: Próximo exercício
    Exercise --> Feedback: Resposta submetida
    Feedback --> Exercise: Mais exercícios
    Feedback --> Reflection: Todos completos
    Reflection --> Dashboard: Resumo visto
    Dashboard --> [*]

    Lesson --> Dashboard: Abandonar sessão
    Exercise --> Dashboard: Abandonar sessão
```

### Touchpoints e Emoções

| Fase | Duração | Emoção | Momento Aha |
|------|---------|--------|-------------|
| Planeamento | 30s | Expectativa | "Sugeriu exactamente o que preciso" |
| Lição | 5–8 min | Curiosidade | "Explica de forma clara" |
| Exercícios | 10–15 min | Concentração → Satisfação | "Feedback imediato e útil" |
| Reflection | 2 min | Surpresa | "Resumiu o que aprendi e errei" |
| Dashboard | 1 min | Orgulho | "Mastery subiu!" |

### Critérios de Sucesso

- Sessão completa offline (AC-OFF-001)
- Twin actualizado (AC-RF008-02)
- Mastery calculado (AC-RF007-01)
- Feedback < 8s (AC-RF006-02)

---

## J3 — Sessão Recorrente (Utilizador Experiente)

### Resumo

Bruno inicia a sua 15ª sessão. O sistema adapta o plano com base no histórico de mastery e erros.

### Diagrama

```mermaid
flowchart LR
    A[Bruno abre app] --> B[Auth biometria]
    B --> C[Dashboard]
    C --> D{Consulta analytics}
    D --> E["VPC: 73% | IAM: 45%"]
    E --> F[Iniciar sessão]
    F --> G[Planner analisa lacunas]
    G --> H["Plano: foco IAM + revisão VPC"]
    H --> I[Sessão targeted]
    I --> J[Exercícios dificuldade 4/5]
    J --> K[Mastery IAM: 45% → 52%]
    K --> L[Reflection]
    L --> C
```

### Diferenças vs Primeira Sessão

| Aspecto | Primeira sessão | Sessão recorrente |
|---------|----------------|-------------------|
| Plano | Genérico (início do pack) | Adaptado a lacunas |
| Dificuldade | 1–2 / 5 | Calibrada ao mastery |
| Exercícios | Variados do pack | Targeted em erros |
| Reflection | Básica | Compara com sessões anteriores |
| Twin | Estado inicial | Rico em histórico |
| Tempo Planner | 3s | 2s (cache de contexto) |

### Critérios de Sucesso

- Plano prioriza mastery < 60 (AC-RF005-02)
- Dificuldade escala com mastery (AC-RF006-04)
- Sessão em < 50 min para Bruno

---

## J4 — Importação de Knowledge Pack

### Resumo

David importa um Knowledge Pack customizado com o currículo escolar.

### Diagrama

```mermaid
flowchart TD
    A[Settings → Knowledge Packs] --> B[Lista de packs instalados]
    B --> C[Botão Importar]
    C --> D[File Picker - seleccionar .ckp]
    D --> E{Validação}
    E -->|Inválido| F[Erro: schema/checksum]
    F --> D
    E -->|Válido| G[Progress: Importando...]
    G --> H[Indexação RAG]
    H --> I[Registo no Knowledge Graph]
    I --> J[Pack disponível na lista]
    J --> K[Activar como pack corrente]
```

### Touchpoints

| Passo | Feedback ao utilizador | Tempo |
|-------|----------------------|-------|
| Selecção de ficheiro | File picker nativo | Instantâneo |
| Validação | Spinner + "A validar..." | < 5s |
| Importação | Progress bar 0–100% | < 5 min |
| Conclusão | "Pack importado com sucesso" | — |
| Erro | Mensagem específica (schema, checksum, espaço) | — |

### Critérios de Sucesso

- Import offline (AC-RF010-05)
- Pack inválido rejeitado (AC-RF010-03)
- Import < 5 min (AC-RF010-02)

---

## J5 — Consulta de Analytics

### Resumo

Bruno consulta o Dashboard no fim de semana para avaliar progresso semanal.

### Diagrama

```mermaid
flowchart TD
    A[Dashboard] --> B[Mastery Global: 68%]
    A --> C[Gráfico: 5 sessões esta semana]
    A --> D[Taxa acerto: 74%]
    A --> E[Top lacunas: IAM, Route53, CloudWatch]
    A --> F[Conceitos dominados: 23/80]
    E --> G[Botão: Sessão focada em IAM]
    G --> H[Inicia J3 com foco]
```

### Métricas no Dashboard

| Widget | Dados | Interacção |
|--------|-------|------------|
| Mastery Gauge | Score global 0–100 | Tap → detalhe por conceito |
| Timeline | Sessões dos últimos 7/30 dias | Scroll horizontal |
| Lacunas | Top 5 menor mastery | Tap → iniciar sessão focada |
| Streak | Dias consecutivos | Visual only |
| Tempo estudo | Minutos por dia | Gráfico de barras |

### Critérios de Sucesso

- Dashboard renderiza < 2s (AC-RF009-01)
- Zero dados enviados (AC-RF009-03)
- Métricas coerentes (AC-RF009-05)

---

## J6 — Recuperação de Erro Recorrente

### Resumo

Carla erra "present perfect" pela 4ª vez. O sistema detecta o padrão e gera sessão de recuperação.

### Diagrama

```mermaid
flowchart TD
    A[Carla erra present perfect - 4ª vez] --> B[Error Memory actualizada]
    B --> C[Twin: flag 'present perfect' crítico]
    C --> D[Próxima sessão]
    D --> E[Planner: prioriza present perfect]
    E --> F[Teacher: explicação reforçada via RAG]
    F --> G[Examiner: 5 exercícios targeted]
    G --> H{Resultado}
    H -->|≥ 4/5 correctos| I[Mastery +8, flag removida]
    H -->|< 4/5| J[Manter flag, ajustar abordagem]
    I --> K[Reflection: "Dominou present perfect!"]
    J --> L[Reflection: "Continuar a praticar"]
```

### Critérios de Sucesso

- Erro sessão N referenciado em N+1 (AC-RF008-03)
- Error memory influencia exercícios (AC-RF006-05)
- Mastery reflecte recuperação

---

## Mapa de Jornadas × Emoções

```mermaid
xychart-beta
    title "Satisfação ao longo da Jornada J2 (Primeira Sessão)"
    x-axis ["Onboarding", "Plano", "Lição", "Ex. 1", "Ex. 2", "Ex. 3", "Reflection", "Dashboard"]
    y-axis "Satisfação (1-10)" 1 --> 10
    bar [7, 8, 8, 6, 7, 8, 9, 9]
```

---

## Pontos de Abandono e Mitigações

| Jornada | Ponto de abandono | Causa provável | Mitigação |
|---------|-------------------|----------------|-----------|
| J1 | Setup modelo LLM | Demora > 30s | Embarcar modelo no bundle |
| J1 | Configurar PIN | Fricção | Biometria como alternativa rápida |
| J2 | Espera por LLM | Latência > 15s | Loading animado + tips |
| J2 | Exercício difícil | Frustração | Adaptar dificuldade após 2 erros |
| J3 | Dashboard complexo | Overwhelm | Hierarquia visual clara |
| J4 | Import falha | Pack inválido | Mensagens de erro específicas |
| J6 | Erro recorrente | Desmotivação | Motivation Agent + pequenas vitórias |

---

## Jornada Offline Completa

```mermaid
flowchart TD
    subgraph Offline["Modo Avião - Zero Rede"]
        A1[Abrir app] --> A2[Auth local]
        A2 --> A3[Dashboard]
        A3 --> A4[Sessão completa]
        A4 --> A5[LLM local]
        A4 --> A6[RAG local]
        A4 --> A7[Reflection]
        A7 --> A8[Twin update]
        A8 --> A9[Analytics update]
        A9 --> A3
    end

    style Offline fill:#e8f5e9,stroke:#2e7d32
```

**Garantia:** Toda a jornada J2 funciona dentro do subgraph Offline (NFR-OFF-001).

---

## Referências

- Personas: [07_Personas.md](./07_Personas.md)
- Requisitos funcionais: [05_Functional_Requirements.md](./05_Functional_Requirements.md)
- MVP: [09_MVP.md](./09_MVP.md)
- UI Screens: [Part 7 — Mobile UI](../CogniLearnOS_Part7_Mobile_UI/05_Screens.md)
