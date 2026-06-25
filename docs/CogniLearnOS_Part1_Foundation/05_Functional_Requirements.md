# Requisitos Funcionais — CogniLearn OS

> Especificação detalhada dos requisitos funcionais RF-001 a RF-010 do MVP, com critérios de aceitação, dependências e rastreabilidade.

---

## Visão Geral

| ID | Requisito | Prioridade | Fase | Estado |
|----|-----------|------------|------|--------|
| RF-001 | Perfil de estudante | P0 | 1 — Foundation | Planeado |
| RF-002 | Autenticação local | P0 | 1 — Foundation | Planeado |
| RF-003 | LLM local | P0 | 2 — AI Runtime | Planeado |
| RF-004 | RAG offline | P0 | 4 — RAG | Planeado |
| RF-005 | Planeamento de lições | P0 | 5 — Learning Engine | Planeado |
| RF-006 | Geração de exercícios | P0 | 5 — Learning Engine | Planeado |
| RF-007 | Rastreamento de conhecimento | P0 | 5 — Learning Engine | Planeado |
| RF-008 | Digital Twin | P0 | 3 — Memory | Planeado |
| RF-009 | Analytics local | P0 | 1 — Foundation | Planeado |
| RF-010 | Importação de Knowledge Pack | P0 | 4 — RAG | Planeado |

```mermaid
graph TB
    RF001[RF-001 Perfil] --> RF008[RF-008 Digital Twin]
    RF002[RF-002 Auth] --> RF001
    RF010[RF-010 Import KP] --> RF004[RF-004 RAG]
    RF003[RF-003 LLM] --> RF004
    RF003 --> RF005[RF-005 Lesson Plan]
    RF003 --> RF006[RF-006 Exercises]
    RF004 --> RF005
    RF005 --> RF006
    RF006 --> RF007[RF-007 Knowledge Track]
    RF007 --> RF009[RF-009 Analytics]
    RF008 --> RF005
    RF008 --> RF007
```

---

## RF-001 — Perfil de Estudante

### Descrição

O sistema deve permitir a criação e gestão de um perfil de estudante local, contendo informações demográficas, preferências de aprendizado, metas e configurações.

### Especificação

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `id` | UUID | Sim | Identificador único local |
| `display_name` | string | Sim | Nome de exibição (1–50 chars) |
| `native_language` | ISO 639-1 | Não | Língua materna para localização futura |
| `learning_goals` | array\<Goal\> | Não | Metas activas com prazo |
| `preferences` | Preferences | Não | Estilo visual/textual, duração de sessão |
| `created_at` | timestamp | Sim | Data de criação |
| `updated_at` | timestamp | Sim | Última actualização |

### Comportamento

1. Utilizador cria perfil no primeiro arranque (onboarding)
2. Perfil persistido em SQLite via Drizzle ORM
3. Um perfil activo por instalação no MVP (multi-perfil = P2)
4. Edição de perfil disponível em Settings
5. Perfil alimenta criação inicial do Digital Twin

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF001-01 | Perfil criado em ≤ 3 passos no onboarding | E2E test |
| AC-RF001-02 | Dados persistem após reinício da app | Integration test |
| AC-RF001-03 | Metas editáveis e removíveis | Unit test |
| AC-RF001-04 | Perfil exportável em JSON | Integration test |

### Dependências

- RF-002 (auth local protege perfil)
- RF-008 (perfil inicializa Twin)

---

## RF-002 — Autenticação Local

### Descrição

O sistema deve proteger o acesso à aplicação e aos dados do estudante através de autenticação local, sem dependência de servidores externos.

### Especificação

| Método | MVP | Futuro |
|--------|-----|--------|
| PIN numérico (4–6 dígitos) | ✅ | — |
| Biometria (impressão digital / face) | ✅ | — |
| Password alfanumérica | — | P2 |
| OAuth / SSO | — | P3 (sync cloud) |

### Comportamento

1. Setup de auth obrigatório após criação de perfil
2. Credenciais armazenadas com hash seguro (Argon2id ou bcrypt)
3. Sessão local com timeout configurável (default: 30 min inactividade)
4. Re-autenticação ao retomar app após timeout
5. Opção "sem auth" apenas em modo dev/debug (não em release)

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF002-01 | PIN configurável no onboarding | E2E test |
| AC-RF002-02 | Hash armazenado, nunca plain text | Security audit |
| AC-RF002-03 | App bloqueada após timeout | E2E test |
| AC-RF002-04 | Biometria funciona se hardware disponível | E2E test |
| AC-RF002-05 | Zero chamadas de rede durante auth | Network monitor test |

### Dependências

- NFR-SEC-001, NFR-SEC-002

---

## RF-003 — LLM Local

### Descrição

O sistema deve executar inferência de linguagem natural localmente, utilizando Qwen3 4B Instruct (GGUF) via llama.cpp, sem chamadas a APIs externas.

### Especificação

| Parâmetro | Valor MVP |
|-----------|-----------|
| Modelo | Qwen3 4B Instruct |
| Formato | GGUF (Q4_K_M quantização) |
| Runtime | llama.cpp |
| Context window | 4096 tokens (mínimo) |
| Temperature default | 0.7 (explicações), 0.3 (avaliação) |
| Max tokens output | 1024 por chamada |

### Comportamento

1. Modelo embarcado ou descarregado uma vez no setup (com verificação de checksum)
2. Pipeline de inferência invocável por agentes (Teacher, Examiner, Reflection, etc.)
3. Queue de inferência para evitar chamadas concorrentes
4. Fallback graceful se modelo não disponível (mensagem ao utilizador, não crash)
5. Métricas de latência e tokens registadas localmente

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF003-01 | Inferência completa sem rede | E2E + network monitor |
| AC-RF003-02 | Latência P95 < 10s para resposta de 256 tokens (CPU mid-range) | Benchmark |
| AC-RF003-03 | Zero requests HTTP durante inferência | Security test |
| AC-RF003-04 | Modelo carrega em < 30s em hardware mínimo | Performance test |
| AC-RF003-05 | Queue serializa chamadas concorrentes | Unit test |

### Dependências

- NFR-AI-001, NFR-PERF-001
- Part 3 — Local AI

---

## RF-004 — RAG Offline

### Descrição

O sistema deve recuperar contexto relevante de Knowledge Packs localmente, utilizando embeddings bge-small-en-v1.5 e busca vectorial, para alimentar o LLM com conhecimento estruturado.

### Especificação

| Componente | Tecnologia |
|------------|------------|
| Embeddings | bge-small-en-v1.5 (local) |
| Vector store | SQLite + extensão vectorial ou índice em memória |
| Chunking | Semântico por secção de lição |
| Top-K retrieval | 5 chunks (default, configurável) |
| Reranking | Score de similaridade coseno |

### Comportamento

1. Indexação automática na importação de Knowledge Pack
2. Query de retrieval invocável por Teacher Agent e Examiner Agent
3. Context builder monta prompt com chunks + metadata do grafo
4. Funciona 100% offline após indexação
5. Re-indexação incremental se pack actualizado

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF004-01 | Retrieval funciona offline | E2E test |
| AC-RF004-02 | Top-5 chunks relevantes para query de teste | Integration test |
| AC-RF004-03 | Indexação completa em < 2 min para pack English MVP | Performance test |
| AC-RF004-04 | Embeddings gerados localmente (bge-small-en-v1.5) | Security test |
| AC-RF004-05 | Context builder respeita limite de tokens do LLM | Unit test |

### Dependências

- RF-003, RF-010
- Part 6 — Offline RAG

---

## RF-005 — Planeamento de Lições

### Descrição

O sistema deve planear sequências de lições adaptadas ao perfil do estudante, metas activas, Mastery Score actual e lacunas identificadas no Digital Twin.

### Especificação

| Input | Origem |
|-------|--------|
| Metas activas | RF-001 (perfil) |
| Mastery por conceito | RF-007 |
| Lacunas e erros | RF-008 (Twin) |
| Pré-requisitos | Knowledge Graph do pack |
| Tempo disponível | Preferência do utilizador |

| Output | Formato |
|--------|---------|
| Plano de sessão | Lista ordenada de lições + exercícios |
| Duração estimada | Minutos |
| Conceitos alvo | IDs do Knowledge Graph |
| Dificuldade | 1–5 (adaptativa) |

### Comportamento

1. Planner Agent gera plano antes de cada sessão
2. Plano considera spaced repetition para conceitos com mastery decrescente
3. Utilizador pode aceitar, ajustar ou ignorar sugestão
4. Plano persistido para retomada se sessão interrompida
5. Re-planeamento automático se utilizador falha consistentemente

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF005-01 | Plano gerado em < 5s | Performance test |
| AC-RF005-02 | Plano inclui conceitos com mastery < 60 prioritariamente | Unit test |
| AC-RF005-03 | Pré-requisitos respeitados (não ensina B sem A) | Integration test |
| AC-RF005-04 | Sessão interrompida retomável | E2E test |
| AC-RF005-05 | Plano adapta após 3 sessões com padrão de erros | E2E test |

### Dependências

- RF-003, RF-004, RF-007, RF-008

---

## RF-006 — Geração de Exercícios

### Descrição

O sistema deve gerar exercícios contextualizados com base no conteúdo do Knowledge Pack, nível de mastery do estudante e histórico de erros.

### Especificação

| Tipo de exercício | MVP | Descrição |
|-------------------|-----|-----------|
| Múltipla escolha | ✅ | 4 opções, 1 correcta |
| Preencher lacunas | ✅ | Texto com blanks |
| Resposta livre (curta) | ✅ | Avaliada por Examiner Agent |
| Ordenação | P1 | Ordenar elementos |
| Correspondência | P1 | Matching pairs |

### Comportamento

1. Examiner Agent gera exercícios via LLM + RAG
2. Dificuldade calibrada ao Mastery Score do conceito alvo
3. Exercícios de conceitos com error memory têm variantes que abordam o erro
4. Feedback imediato após submissão (correcto/incorrecto + explicação)
5. Exercícios não repetidos verbatim na mesma sessão

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF006-01 | ≥ 3 tipos de exercício funcional no MVP | E2E test |
| AC-RF006-02 | Feedback gerado em < 8s | Performance test |
| AC-RF006-03 | Exercício alinhado ao conceito da lição actual | Integration test |
| AC-RF006-04 | Dificuldade escala com mastery (maior mastery → maior dificuldade) | Unit test |
| AC-RF006-05 | Error memory influencia tipo de exercício gerado | Integration test |

### Dependências

- RF-003, RF-004, RF-007, RF-008

---

## RF-007 — Rastreamento de Conhecimento

### Descrição

O sistema deve rastrear o domínio do estudante por conceito no Knowledge Graph, calculando e actualizando o Mastery Score (0–100).

### Especificação

| Componente | Descrição |
|------------|-----------|
| Mastery Score | Float 0.0–100.0 por conceito |
| Knowledge Graph | Nós (conceitos) + arestas (pré-requisitos) |
| Factores de cálculo | Acertos, erros, tempo desde última prática, dificuldade do exercício |
| Decay | Score diminui se conceito não praticado (curva de esquecimento) |
| Agregação | Mastery global = média ponderada por importância no grafo |

### Fórmula Simplificada (MVP)

```
mastery_new = mastery_old 
  + (weight_correct × 5) 
  - (weight_error × 3) 
  - (decay_factor × days_since_practice)
```

### Comportamento

1. Score actualizado após cada exercício avaliado
2. Conceitos dependentes afectados quando pré-requisito muda
3. Histórico de mastery persistido para analytics
4. Visualização no Dashboard por conceito e agregado
5. Threshold de "dominado" = mastery ≥ 80

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF007-01 | Score 0–100 para cada conceito activo | Unit test |
| AC-RF007-02 | Score aumenta com acertos, diminui com erros | Unit test |
| AC-RF007-03 | Decay aplicado após 7 dias sem prática | Unit test |
| AC-RF007-04 | Histórico consultável (últimos 30 dias) | Integration test |
| AC-RF007-05 | Pré-requisitos reflectidos no grafo | Integration test |

### Dependências

- RF-006, RF-008, RF-010

---

## RF-008 — Digital Twin

### Descrição

O sistema deve manter uma representação computacional do perfil cognitivo do estudante (Digital Twin), actualizada continuamente pela Memory Engine.

### Especificação

| Dimensão do Twin | Fonte de dados |
|------------------|----------------|
| Conhecimentos | RF-007 (mastery por conceito) |
| Padrões de erro | Error memory |
| Preferências | RF-001 + behavioural inference |
| Metas e progresso | RF-001 + goal tracking |
| Estilo de aprendizado | Procedural memory |
| Estado motivacional | Motivation Agent inference |
| Histórico episódico | Episodic memory (sessões) |

### Comportamento

1. Twin criado na criação do perfil (estado inicial vazio)
2. Actualizado após cada sessão via Reflection + Memory agents
3. Consultado por Planner, Teacher e Examiner antes de cada interacção
4. Exportável como JSON legível
5. Eliminável com wipe completo (junto com perfil)

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF008-01 | Twin criado automaticamente com perfil | Integration test |
| AC-RF008-02 | Twin actualizado após cada sessão completada | E2E test |
| AC-RF008-03 | Erros da sessão N referenciados na sessão N+1 | E2E test |
| AC-RF008-04 | Export JSON contém todas as dimensões | Integration test |
| AC-RF008-05 | Eliminação remove Twin e todas as memórias | Integration test |

### Dependências

- RF-001, RF-007
- Part 4 — Memory Engine

---

## RF-009 — Analytics Local

### Descrição

O sistema deve calcular e apresentar analytics de aprendizado localmente, sem envio de dados a servidores externos.

### Especificação

| Métrica | Descrição | Visualização |
|---------|-----------|--------------|
| Mastery global | Média ponderada de todos os conceitos | Dashboard — gauge |
| Mastery por conceito | Score individual | Dashboard — lista/gráfico |
| Sessões completadas | Contagem por período | Dashboard — timeline |
| Tempo de estudo | Minutos activos por dia/semana | Dashboard — bar chart |
| Taxa de acerto | % exercícios correctos | Dashboard — percentagem |
| Streak de estudo | Dias consecutivos com sessão | Dashboard — badge |
| Conceitos dominados | Count onde mastery ≥ 80 | Dashboard — contador |
| Lacunas prioritárias | Top 5 conceitos com menor mastery | Dashboard — lista |

### Comportamento

1. Analytics calculados em background após cada sessão
2. Dashboard como ecrã principal pós-login
3. Dados persistidos em SQLite (tabela analytics_events)
4. Períodos filtráveis: 7 dias, 30 dias, todo o tempo
5. Export de relatório em PDF/JSON (P1)

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF009-01 | Dashboard renderiza em < 2s | Performance test |
| AC-RF009-02 | Métricas actualizadas após sessão | E2E test |
| AC-RF009-03 | Zero dados enviados a servidores | Network monitor test |
| AC-RF009-04 | Filtro de período funcional | Unit test |
| AC-RF009-05 | Mastery global coerente com scores individuais | Unit test |

### Dependências

- RF-007, RF-008
- Part 9 — Analytics Engine

---

## RF-010 — Importação de Knowledge Pack

### Descrição

O sistema deve permitir a importação de Knowledge Packs a partir de ficheiros locais, validando integridade, indexando conteúdo para RAG e registando o grafo de conhecimento.

### Especificação

| Aspecto | Detalhe |
|---------|---------|
| Formato | Arquivo `.ckp` (ZIP com manifest JSON + conteúdo + embeddings) |
| Validação | Schema version, checksum, integridade de embeddings |
| Fonte | Ficheiro local (file picker) ou pack pré-instalado |
| Pack MVP | English Knowledge Pack (A1–B2) |
| Desinstalação | Remover pack e dados associados (com confirmação) |

### Estrutura do Pack (.ckp)

```
english-v1.ckp (ZIP)
├── manifest.json          # metadata, version, schema
├── knowledge_graph.json   # nós e arestas
├── lessons/               # conteúdo markdown/html
├── exercises/             # banco de exercícios base
└── embeddings/            # índice vectorial pré-computado
```

### Comportamento

1. File picker para seleccionar `.ckp` do dispositivo
2. Validação com feedback de erros legível
3. Progress bar durante importação e indexação
4. Pack English incluído no bundle da app (pré-instalado)
5. Múltiplos packs podem coexistir; um activo por sessão

### Critérios de Aceitação

| AC ID | Critério | Verificação |
|-------|----------|-------------|
| AC-RF010-01 | Pack English pré-instalado e funcional | E2E test |
| AC-RF010-02 | Import de .ckp externo em < 5 min | Performance test |
| AC-RF010-03 | Pack inválido rejeitado com mensagem clara | Unit test |
| AC-RF010-04 | Desinstalação remove dados do pack | Integration test |
| AC-RF010-05 | Import funciona 100% offline | E2E test |

### Dependências

- RF-004
- Part 6 — Offline RAG (Knowledge Packs)

---

## Matriz de Rastreabilidade

| RF | Problema | Princípio | Persona | Jornada |
|----|----------|-----------|---------|---------|
| RF-001 | P3 | P-04 | Todas | Onboarding |
| RF-002 | P2 | P-02 | Todas | Onboarding |
| RF-003 | P7 | P-03 | Todas | Sessão |
| RF-004 | P5 | P-07 | Ana, Carla | Sessão |
| RF-005 | P3 | P-08 | Bruno, Ana | Planeamento |
| RF-006 | P3, P6 | P-05 | Carla | Prática |
| RF-007 | P6 | P-05 | Todas | Dashboard |
| RF-008 | P4 | P-08 | Todas | Pós-sessão |
| RF-009 | P6 | P-05 | Bruno | Dashboard |
| RF-010 | P5 | P-07 | David | Setup |

---

## Referências

- Requisitos não funcionais: [06_Non_Functional_Requirements.md](./06_Non_Functional_Requirements.md)
- Critérios de aceitação: [Part 10](../CogniLearnOS_Part10_Quality_Testing/09_Acceptance_Criteria.md)
- MVP: [09_MVP.md](./09_MVP.md)
