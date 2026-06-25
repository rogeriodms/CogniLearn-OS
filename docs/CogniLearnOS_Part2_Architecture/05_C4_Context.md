# C4 Model — Nível 1: Diagrama de Contexto

## Introdução

O **modelo C4** (Simon Brown) descreve arquitetura de software em quatro níveis de zoom: Context, Containers, Components e Code. Este documento cobre o **Nível 1 — System Context**: a visão mais ampla do CogniLearn OS, mostrando o sistema como uma caixa preta no seu ambiente, os actores que interagem com ele e os sistemas externos relevantes.

O diagrama de contexto responde à pergunta: *"O que é o CogniLearn OS, quem o usa e com o que se conecta?"*

---

## Descrição do Sistema

| Campo | Valor |
|-------|-------|
| **Nome** | CogniLearn OS |
| **Tipo** | Aplicação mobile de aprendizagem adaptativa com IA local |
| **Plataforma** | iOS e Android (React Native / Expo) |
| **Paradigma** | Offline-first; dados e inferência no dispositivo |
| **Missão** | Personalizar a aprendizagem sem depender de cloud nem sacrificar privacidade |

O CogniLearn OS **não é** um LMS institucional, nem uma plataforma social de estudo. É um **tutor pessoal** que vive no bolso do aprendiz.

---

## Diagrama de Contexto

```mermaid
C4Context
    title Diagrama de Contexto — CogniLearn OS

    Person(learner, "Aprendiz", "Estudante que usa o app para aprender tópicos via sessões adaptativas")
    Person(parent, "Encarregado de Educação", "Opcional: supervisiona progresso no dispositivo partilhado")
    Person(contentAuthor, "Autor de Conteúdo", "Cria Knowledge Packs offline (ferramentas externas)")

    System(cognilearn, "CogniLearn OS", "Sistema de aprendizagem adaptativa com IA local, memória de longo prazo e analytics no dispositivo")

    System_Ext(appStore, "App Store / Google Play", "Distribuição da aplicação e actualizações binárias")
    System_Ext(packCDN, "CDN de Knowledge Packs", "Download opcional de packs curados (futuro)")
    System_Ext(modelRegistry, "Registo de Modelos GGUF", "Hugging Face / mirror — download inicial do modelo")
    System_Ext(osStorage, "Sistema de Ficheiros do SO", "Armazenamento local de DB, modelos e packs")

    Rel(learner, cognilearn, "Estuda, responde exercícios, consulta progresso", "Touch / UI")
    Rel(parent, cognilearn, "Visualiza relatórios locais", "Touch / UI")
    Rel(contentAuthor, packCDN, "Publica packs", "HTTPS")
    Rel(cognilearn, appStore, "Recebe actualizações da app", "HTTPS")
    Rel(cognilearn, packCDN, "Descarrega packs (opcional)", "HTTPS")
    Rel(cognilearn, modelRegistry, "Descarrega modelo GGUF (setup inicial)", "HTTPS")
    Rel(cognilearn, osStorage, "Persiste SQLite, GGUF, packs", "File I/O")
```

---

## Diagrama de Contexto (Mermaid flowchart alternativo)

Para ambientes sem suporte a `C4Context`, equivalente em flowchart:

```mermaid
flowchart TB
    subgraph actors [Actores]
        L[👤 Aprendiz]
        P[👤 Encarregado de Educação]
        A[👤 Autor de Conteúdo]
    end

    subgraph system [Sistema]
        CL[CogniLearn OS<br/>App Mobile + IA Local]
    end

    subgraph external [Sistemas Externos]
        AS[App Store / Play Store]
        CDN[CDN Knowledge Packs]
        HF[Registo Modelos GGUF]
        FS[Sistema de Ficheiros SO]
    end

    L -->|sessões de estudo| CL
    P -->|relatórios locais| CL
    A -->|cria packs| CDN
    CL -->|actualizações| AS
    CL -.->|download opcional| CDN
    CL -->|setup inicial| HF
    CL <-->|persistência| FS
```

---

## Actores

### Aprendiz (Actor Primário)

| Aspeto | Detalhe |
|--------|---------|
| **Perfil** | Estudante autodidata, 16–45 anos, mobile-first |
| **Objectivo** | Dominar um tópico (ex: inglês, AWS) com feedback imediato |
| **Interacções** | Iniciar sessão, responder, pedir explicação, ver dashboard |
| **Frequência** | Diária ou em blocos (commute, pausas) |
| **Offline** | Expectativa total — estuda em metro, avião, zonas rurais |

**Jornada resumida**:

```
Instala app → Descarrega modelo (uma vez) → Importa Knowledge Pack
→ Onboarding → Primeira sessão → Dashboard de mastery → Estudo espaçado
```

### Encarregado de Educação (Actor Secundário — Pós-MVP)

| Aspeto | Detalhe |
|--------|---------|
| **Perfil** | Pai/mãe ou tutor com acesso ao dispositivo |
| **Objectivo** | Acompanhar progresso sem violar privacidade do aprendiz |
| **MVP** | Não modelado — mesmo actor que aprendiz |
| **Futuro** | Perfil supervisor read-only, PIN parental |

### Autor de Conteúdo (Actor Externo)

| Aspeto | Detalhe |
|--------|---------|
| **Perfil** | Educador, técnico ou equipa interna MaggioTech |
| **Objectivo** | Produzir Knowledge Packs válidos |
| **Interacção** | **Fora** do app — CLI/tooling de authoring |
| **Output** | Pasta com `manifest.json`, `content/`, `embeddings/` |

---

## Sistemas Externos

### App Store / Google Play

| Relação | Detalhe |
|---------|---------|
| **Direcção** | Externo → CogniLearn OS |
| **Protocolo** | HTTPS, APIs nativas de update |
| **Dados** | Binário da app, metadados, reviews |
| **Crítico?** | Sim para distribuição; não para runtime offline |
| **MVP** | EAS Submit → stores |

### CDN de Knowledge Packs (Opcional / Futuro)

| Relação | Detalhe |
|---------|---------|
| **Direcção** | Bidireccional (download) |
| **Protocolo** | HTTPS |
| **Dados** | Arquivos `.cognipack` ou pasta zip |
| **Crítico?** | **Não** — packs podem ser sideloaded via ficheiro |
| **MVP** | Pack English bundled ou import manual |

### Registo de Modelos GGUF

| Relação | Detalhe |
|---------|---------|
| **Direcção** | Externo → CogniLearn OS (setup) |
| **Protocolo** | HTTPS |
| **Dados** | Qwen3-4B-Instruct-GGUF Q4_K_M (~2,5 GB) |
| **Crítico?** | Apenas no primeiro setup; depois 100% local |
| **Fallback** | Import manual do ficheiro `.gguf` |

### Sistema de Ficheiros do SO

| Relação | Detalhe |
|---------|---------|
| **Direcção** | Interno ao dispositivo |
| **Dados** | `cognilearn.db`, modelos, packs, logs, backups |
| **Crítico?** | **Sim** — core da persistência offline |
| **Localização** | App sandbox (Expo FileSystem documentDirectory) |

---

## O que está FORA do Contexto (Deliberadamente)

| Sistema | Razão da exclusão |
|---------|------------------|
| Backend CogniLearn | Não existe no MVP (ADR-001) |
| OpenAI / Anthropic APIs | Substituídos por IA local (ADR-005) |
| Firebase / Supabase | Sem sync cloud no MVP |
| Stripe / Billing | Monetização fora do escopo MVP |
| Redes sociais | Sem partilha social |
| Calendário externo | Integração futura |

---

## Fluxos de Valor no Contexto

### Fluxo 1: Aprendizagem Offline (Core)

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant CL as CogniLearn OS
    participant FS as SO / Ficheiros

    A->>CL: Abre app (sem rede)
    CL->>FS: Lê SQLite + modelo local
    FS-->>CL: Estado + conteúdo
    CL->>CL: Sessão adaptativa + IA
    CL->>FS: Persiste progresso
    CL-->>A: Feedback + dashboard
```

**Valor entregue**: Aprendizagem personalizada sem internet.

### Fluxo 2: Setup Inicial (Com Rede)

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant CL as CogniLearn OS
    participant HF as Registo GGUF
    participant FS as SO / Ficheiros

    A->>CL: Primeiro arranque
    CL->>HF: Download Qwen3 4B GGUF
    HF-->>CL: Modelo
    CL->>FS: Guarda modelo
    CL->>FS: Inicializa SQLite
    CL-->>A: Pronto para estudar offline
```

### Fluxo 3: Import de Knowledge Pack

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant CL as CogniLearn OS
    participant CDN as CDN Packs
    participant FS as SO / Ficheiros

    alt Download opcional
        A->>CL: Pedir pack English
        CL->>CDN: GET pack
        CDN-->>CL: .cognipack
    else Sideload
        A->>CL: Seleccionar ficheiro local
    end
    CL->>FS: Validar + indexar
    CL-->>A: Pack disponível
```

---

## Requisitos de Contexto (Rastreabilidade)

| ID | Requisito (Parte 1) | Actor | Sistema externo |
|----|---------------------|-------|-----------------|
| RF-01 | Sessões adaptativas offline | Aprendiz | — |
| RF-02 | Explicações com IA local | Aprendiz | SO (modelo) |
| RF-03 | Import de conteúdo | Aprendiz | CDN (opcional) |
| RNF-01 | Privacidade — dados locais | Aprendiz | — |
| RNF-02 | Funcionar sem rede | Aprendiz | — |
| RNF-03 | Setup único com download | Aprendiz | Registo GGUF |

---

## Fronteiras de Confiança

```mermaid
flowchart TB
    subgraph trusted [Zona de Confiança — Dispositivo]
        CL[CogniLearn OS]
        DB[(SQLite)]
        MODEL[GGUF Model]
        PACKS[Knowledge Packs]
    end

    subgraph untrusted [Zona Não-Confiável — Rede]
        NET[Internet]
    end

    CL --- DB
    CL --- MODEL
    CL --- PACKS
    CL -.->|TLS, verificação checksum| NET
```

| Fronteira | Política |
|-----------|----------|
| Rede → App | TLS 1.2+; pinning opcional para CDN |
| Pack import | Verificar `manifest.checksum` e assinatura (futuro) |
| Modelo GGUF | Verificar SHA256 do manifest |
| Dados do aprendiz | Nunca saem do dispositivo no MVP |

---

## Comparação com Alternativas de Contexto

| Abordagem | CogniLearn OS | LMS Cloud típico |
|-----------|--------------|------------------|
| IA | Local (llama.cpp) | API cloud |
| Dados | Dispositivo | Servidor |
| Offline | Completo | Limitado / cache |
| Personalização | Memória local profunda | Perfil server-side |
| Escala | Por dispositivo | Multi-tenant cloud |

---

## Evolução do Diagrama de Contexto

| Versão | Mudança no contexto |
|--------|-------------------|
| MVP (v0.1) | Apenas aprendiz + stores + download modelo |
| v0.2 | + CDN packs curados |
| v0.3 | + Sync cloud opcional (novo sistema externo) |
| v0.4 | + Encarregado de educação como actor |
| v1.0 | + Marketplace terceiros (autores externos) |

Cada adição de sistema externo requer actualização deste documento e ADR correspondente.

---

## Ligação ao Próximo Nível

O **Nível 2 — Containers** (`06_C4_Containers.md`) faz zoom dentro da caixa "CogniLearn OS", decompondo o sistema nos contentores deployáveis: app mobile, engines, SQLite, runtime LLM, etc.

---

## Resumo

No diagrama de contexto, o CogniLearn OS é um **sistema autónomo no dispositivo** usado principalmente pelo **Aprendiz**, com dependências externas **mínimas e opcionais** (stores, download de modelo, packs). Não há backend obrigatório. A rede é conveniência no setup, não requisito de operação — alinhado com ADR-001 (Offline First) e a visão de privacidade do produto.
