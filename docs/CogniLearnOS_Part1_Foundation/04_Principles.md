# Princípios — CogniLearn OS

> Princípios inegociáveis que guiam decisões de produto, arquitectura, design e engenharia em todo o projecto.

---

## Propósito

Princípios são regras de decisão quando requisitos conflituam ou quando não há especificação explícita. Em caso de dúvida, consulte este documento antes de implementar.

**Hierarquia de decisão:**

```mermaid
flowchart TD
    A[Conflito de requisitos] --> B{Viola princípio?}
    B -->|Sim| C[Rejeitar solução]
    B -->|Não| D{Atende RF/NFR P0?}
    D -->|Não| C
    D -->|Sim| E{A menor complexidade?}
    E -->|Sim| F[Aprovar solução]
    E -->|Não| G[Simplificar e reavaliar]
```

---

## Princípios Fundamentais

### P-01 — Offline Não É Modo Degradado

**Enunciado:** O modo offline é o modo principal de operação. A conectividade é um enhancement opcional, nunca um pré-requisito.

**Implicações:**
- Todas as features P0 devem funcionar sem internet após setup inicial
- UI nunca deve mostrar estados de "funcionalidade limitada" por estar offline
- Testes E2E devem incluir cenário airplane mode
- Sync cloud (futuro) é opt-in e nunca bloqueia funcionalidade local

**Anti-patterns:**
- ❌ "Esta feature requer internet para funcionar"
- ❌ Desactivar geração de exercícios offline
- ❌ Cache-aside que falha silenciosamente sem rede

**Referências:** NFR-OFF-001, RF-003, RF-004

---

### P-02 — Privacidade Por Defeito, Não Por Configuração

**Enunciado:** Todos os dados de aprendizado permanecem no dispositivo por defeito. Nenhuma acção do utilizador é necessária para garantir privacidade.

**Implicações:**
- Zero telemetria obrigatória
- Zero chamadas de inferência a APIs externas
- Exportação de dados disponível mas nunca automática
- Encriptação at-rest para SQLite e ficheiros de perfil

**Anti-patterns:**
- ❌ Opt-out de tracking (deve ser opt-in se existir)
- ❌ Enviar prompts para "melhorar o serviço"
- ❌ Analytics que requerem identificador de dispositivo externo

**Referências:** NFR-SEC-001, NFR-SEC-002, RF-002

---

### P-03 — IA Local Exclusiva

**Enunciado:** Toda inferência de linguagem natural (LLM) e embeddings ocorre no dispositivo. Sem excepções no MVP.

**Implicações:**
- Runtime: Qwen3 4B Instruct (GGUF) via llama.cpp
- Embeddings: bge-small-en-v1.5 local
- Pipeline de inferência testado em hardware consumer (4GB+ RAM)
- Evolução de modelos é decisão do projecto, não dependência de API

**Anti-patterns:**
- ❌ Fallback para OpenAI/Anthropic quando modelo local falha
- ❌ "Hybrid mode" que envia dados sensíveis à cloud
- ❌ Embeddings via API cloud para "melhor qualidade"

**Referências:** RF-003, NFR-AI-001

---

### P-04 — O Utilizador É Dono dos Dados Cognitivos

**Enunciado:** O Digital Twin e todas as memórias pertencem ao utilizador. Ele pode exportar, inspeccionar e eliminar a qualquer momento.

**Implicações:**
- API de exportação de perfil completo (JSON/SQLite dump)
- API de eliminação com confirmação e wipe seguro
- Sem lock-in: dados exportáveis são legíveis sem a app
- Transparência: utilizador pode ver o que o Twin "sabe"

**Anti-patterns:**
- ❌ Formato proprietário não exportável
- ❌ Eliminação que preserva dados em cache oculto
- ❌ Twin opaco sem possibilidade de inspecção

**Referências:** RF-008, RF-001, NFR-SEC-003

---

### P-05 — Aprendizado Mensurável e Honesto

**Enunciado:** O Mastery Score (0–100) reflecte domínio real demonstrado, não tempo na app, streaks ou engagement.

**Implicações:**
- Score calculado com base em: acertos em exercícios, retenção temporal, aplicação em contextos novos
- Score desce se conhecimento não é reforçado (forgetting curve)
- Dashboard mostra mastery, não vanity metrics
- Gamificação (futuro) complementa, nunca substitui mastery

**Anti-patterns:**
- ❌ Mastery sobe por completar lição sem exercícios
- ❌ Streaks como métrica principal
- ❌ Score inflacionado para motivar

**Referências:** RF-007, RF-009

---

### P-06 — Simplicidade Progressiva

**Enunciado:** A complexidade interna (multi-agent, memory engine, RAG) é invisível ao utilizador. A interface apresenta apenas o necessário para cada momento.

**Implicações:**
- Onboarding em ≤ 3 passos até primeira lição
- Dashboard com informação acionável, não overwhelming
- Configurações avançadas escondidas em secção dedicada
- Agentes trabalham em background; utilizador vê "tutor" unificado

**Anti-patterns:**
- ❌ Expor escolha de agente ao utilizador
- ❌ Dashboard com 20 métricas sem hierarquia
- ❌ Jargão técnico na UI (RAG, embeddings, Twin)

**Referências:** NFR-UX-001, RF-009

---

### P-07 — Conteúdo Extensível via Knowledge Packs

**Enunciado:** O CogniLearn OS não hardcoda currículo. Todo conteúdo pedagógico entra via Knowledge Packs importáveis.

**Implicações:**
- Schema de pack versionado e documentado
- Validação de pack na importação (integridade, schema, embeddings)
- App funciona com zero packs (estado vazio elegante)
- Pack English é o primeiro oficial, não o único possível

**Anti-patterns:**
- ❌ Lições hardcoded no código da app
- ❌ Packs não validados na importação
- ❌ Dependência de servidor para obter packs

**Referências:** RF-010, RF-004

---

### P-08 — Memória Como Fundação, Não Feature

**Enunciado:** A Memory Engine não é um add-on — é o núcleo que diferencia CogniLearn de um chatbot. Toda sessão alimenta e consulta memória.

**Implicações:**
- 7 tipos de memória activos desde MVP: episódica, semântica, procedural, preferências, metas, erros, revisões
- Reflection Engine pós-sessão é obrigatório, não opcional
- Agentes consultam Twin antes de cada interacção pedagógica
- Testes de integração validam ciclo sessão → memória → próxima sessão

**Anti-patterns:**
- ❌ Sessão que não actualiza memória
- ❌ Twin estático após criação
- ❌ Reflection ignorado por timeout

**Referências:** RF-008, NFR-MEM-001

---

### P-09 — Testabilidade e Observabilidade Local

**Enunciado:** Todo componente deve ser testável offline com dados sintéticos. Logs e métricas são locais e exportáveis.

**Implicações:**
- Testes unitários, integração e E2E sem dependência de rede
- Logs estruturados em ficheiro local (não stdout apenas)
- Métricas de performance do LLM registadas localmente
- CI executa suite completa sem secrets de API

**Anti-patterns:**
- ❌ Testes que mockam apenas a cloud
- ❌ Componentes não testáveis sem GPU
- ❌ Logs que contêm dados pessoais em plain text

**Referências:** Part 10 — Quality & Testing

---

### P-10 — Evolução Incremental e Compatível

**Enunciado:** Cada fase do roadmap entrega valor independente. Migrações de schema e pack são backward-compatible.

**Implicações:**
- Migrations Drizzle versionadas e reversíveis
- Knowledge Pack schema com versionamento semver
- Features novas não quebram fluxos existentes
- Deprecation com aviso de 1 versão

**Anti-patterns:**
- ❌ Big bang releases que requerem reinstalação
- ❌ Packs v1 incompatíveis com app v2 sem migração
- ❌ Fase N que não funciona sem fase N+1

**Referências:** [10_Roadmap.md](./10_Roadmap.md), NFR-OPS-001

---

## Matriz de Princípios vs Componentes

| Princípio | LLM Runtime | Memory Engine | RAG | Learning Engine | UI | Data Layer |
|-----------|-------------|---------------|-----|-----------------|-----|------------|
| P-01 Offline | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| P-02 Privacidade | ✅ | ✅ | ✅ | — | — | ✅ |
| P-03 IA Local | ✅ | — | ✅ | ✅ | — | — |
| P-04 Dono dos dados | — | ✅ | — | — | ✅ | ✅ |
| P-05 Mastery honesto | — | ✅ | — | ✅ | ✅ | — |
| P-06 Simplicidade | — | — | — | — | ✅ | — |
| P-07 Knowledge Packs | — | — | ✅ | ✅ | ✅ | ✅ |
| P-08 Memória | — | ✅ | — | ✅ | — | ✅ |
| P-09 Testabilidade | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| P-10 Evolução | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

---

## Resolução de Conflitos Entre Princípios

| Conflito | Resolução |
|----------|-----------|
| P-03 (IA local) vs qualidade pedagógica | Multi-agent compensa limitações do modelo; nunca sacrificar P-03 |
| P-05 (mastery honesto) vs P-06 (motivação) | Motivation Agent encoraja sem inflacionar score |
| P-01 (offline) vs P-10 (sync futuro) | Sync é enhancement; dados locais são source of truth |
| P-06 (simplicidade) vs P-04 (transparência) | Transparência em secção avançada, não no fluxo principal |
| P-08 (memória) vs NFR-PERF (performance) | Consolidação de memória em background, não blocking |

---

## Checklist de Revisão de PR

Antes de aprovar qualquer PR, verificar:

- [ ] Funciona offline? (P-01)
- [ ] Alguma chamada externa de inferência? (P-03)
- [ ] Dados do utilizador saem do dispositivo? (P-02)
- [ ] Sessão actualiza memória/Twin? (P-08)
- [ ] Mastery calculado com base em performance real? (P-05)
- [ ] Conteúdo vem de pack, não hardcoded? (P-07)
- [ ] Testes offline incluídos? (P-09)
- [ ] Migration reversível? (P-10)

---

## Referências

- Visão: [01_Vision.md](./01_Vision.md)
- Requisitos funcionais: [05_Functional_Requirements.md](./05_Functional_Requirements.md)
- Requisitos não funcionais: [06_Non_Functional_Requirements.md](./06_Non_Functional_Requirements.md)
- Arquitectura: [Part 2 — Architecture](../CogniLearnOS_Part2_Architecture/00_README.md)
