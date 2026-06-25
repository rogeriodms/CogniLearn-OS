# Problem Statement — CogniLearn OS

> Documento que articula os problemas reais que o CogniLearn OS se propõe resolver, com evidência, impacto e ligação aos requisitos.

---

## Contexto

O aprendizado personalizado com inteligência artificial emergiu como uma das promessas mais significativas da educação digital. Contudo, a implementação actual concentra-se quase exclusivamente em soluções **cloud-dependent**, **privacy-invasive** e **genericamente personalizadas** — falhando milhões de estudantes que precisam de tutoria adaptativa em condições offline, com soberania sobre os seus dados, e com profundidade cognitiva real.

---

## Problema Central

> **Não existe uma plataforma de aprendizado adaptativo com IA que funcione offline, preserve privacidade total, e mantenha memória cognitiva persistente do estudante — extensível a qualquer domínio de conhecimento.**

---

## Problemas Específicos

### P1 — Dependência de Conectividade

**Descrição:** A maioria das soluções EdTech com IA requer ligação permanente à internet para inferência, sincronização e autenticação.

**Evidência:**
- Tutores IA (ChatGPT, Claude, Gemini) são inutilizáveis offline
- Apps de aprendizado perdem funcionalidade crítica sem rede
- Estudantes em zonas rurais, transportes ou países com infraestrutura limitada ficam excluídos

**Impacto:**
| Dimensão | Impacto |
|----------|---------|
| Acesso | Exclusão de ~3 mil milhões de pessoas com conectividade intermitente |
| Continuidade | Sessões interrompidas destroem flow de aprendizado |
| Confiança | Utilizador não pode contar com a ferramenta em qualquer contexto |

**Resolução CogniLearn:** Offline-first com IA local, SQLite, e Knowledge Packs embarcados.  
**Requisitos:** RF-003, RF-004, NFR-OFF-001

---

### P2 — Privacidade dos Dados de Aprendizado

**Descrição:** Dados de aprendizado (erros, ritmo, dificuldades, metas) são enviados a servidores de terceiros para processamento de IA.

**Evidência:**
- Políticas de privacidade de big tech permitem uso de dados para treino
- Regulamentações (GDPR, LGPD) criam complexidade mas não impedem processamento cloud
- Estudantes menores e instituições educativas têm requisitos estritos de protecção de dados

**Impacto:**
| Dimensão | Impacto |
|----------|---------|
| Confiança | Utilizadores hesitam em partilhar erros e dificuldades reais |
| Conformidade | Instituições não podem adoptar ferramentas cloud-only |
| Segurança | Superfície de ataque aumenta com cada servidor intermédio |

**Resolução CogniLearn:** Privacy-first, Local AI Only, dados em SQLite local encriptado.  
**Requisitos:** RF-002, RF-003, NFR-SEC-001, NFR-SEC-002

---

### P3 — Personalização Superficial

**Descrição:** Sistemas adaptativos actuais ajustam dificuldade mecanicamente (mais fácil/difícil) sem compreender o perfil cognitivo profundo do estudante.

**Evidência:**
- Duolingo adapta repetição mas não compreende *porquê* o utilizador erra
- LMS adaptativos usam regras if-then, não modelos cognitivos
- Tutores IA cloud não mantêm memória persistente entre sessões longas

**Impacto:**
| Dimensão | Impacto |
|----------|---------|
| Eficácia | Estudantes repetem erros conceptualmente, não apenas factualmente |
| Frustração | Sistema não "aprende" com o estudante |
| Retenção | Abandono após percepção de genericidade |

**Resolução CogniLearn:** Digital Twin + Memory Engine (7 tipos de memória) + Reflection Engine.  
**Requisitos:** RF-007, RF-008, NFR-MEM-001

---

### P4 — Falta de Memória Cognitiva Persistente

**Descrição:** Sistemas de tutoria IA tratam cada sessão como isolada, sem consolidar aprendizagem ao longo do tempo.

**Evidência:**
- LLMs cloud têm janelas de contexto limitadas
- Sem memória episódica, o sistema não sabe que o utilizador estudou gramática ontem
- Sem memória de erros, os mesmos erros repetem-se indefinidamente

**Impacto:**
| Dimensão | Impacto |
|----------|---------|
| Continuidade | Cada sessão começa "do zero" |
| Eficiência | Tempo desperdiçado a re-explicar o que já foi coberto |
| Mastery | Impossível calcular domínio real sem histórico |

**Resolução CogniLearn:** Memory Engine com memórias episódica, semântica, procedural, preferências, metas, erros e revisões.  
**Requisitos:** RF-008, RF-007

---

### P5 — Conteúdo Monolítico e Não Extensível

**Descrição:** Apps educacionais ensinam um único currículo hardcoded, impossibilitando extensão a novos domínios sem reescrever a aplicação.

**Evidência:**
- Duolingo = línguas; Khan Academy = STEM; apps não se cruzam
- Instituições não podem injectar o seu currículo
- Criadores independentes não têm canal de distribuição estruturado

**Impacto:**
| Dimensão | Impacto |
|----------|---------|
| Escalabilidade | Cada novo domínio = nova app |
| Customização | Instituições presas a conteúdo do fornecedor |
| Ecossistema | Sem economia de criadores de conteúdo |

**Resolução CogniLearn:** Knowledge Packs modulares com Knowledge Graph, importáveis offline.  
**Requisitos:** RF-010, RF-004

---

### P6 — Avaliação de Domínio Opaca

**Descrição:** Estudantes não sabem o seu nível real de domínio; sistemas usam métricas de engagement (streaks, XP) em vez de mastery.

**Evidência:**
- Streaks do Duolingo não correlacionam com proficiência real
- Notas em LMS reflectem conclusão, não compreensão
- Auto-avaliação é subjectiva e imprecisa

**Impacto:**
| Dimensão | Impacto |
|----------|---------|
| Motivação | Falsa sensação de progresso ou desmotivação injusta |
| Planeamento | Impossível identificar lacunas específicas |
| Certificação | Sem base objectiva para credenciais |

**Resolução CogniLearn:** Mastery Score 0–100 por conceito, calculado com base em performance real em exercícios e retenção.  
**Requisitos:** RF-007, RF-009

---

### P7 — Hardware Inacessível para IA Local

**Descrição:** Modelos de IA locais são percebidos como exigindo hardware caro (GPU dedicada, 32GB RAM).

**Evidência:**
- Modelos 70B+ requerem hardware enterprise
- Apps que tentam IA local usam modelos demasiado pequenos (1B) com qualidade insuficiente
- Falta de optimização para hardware consumer

**Impacto:**
| Dimensão | Impacto |
|----------|---------|
| Acesso | IA local reservada a entusiastas com hardware caro |
| Qualidade | Modelos pequenos demais para pedagogia |
| Adopção | Utilizadores comuns não consideram IA local viável |

**Resolução CogniLearn:** Qwen3 4B Instruct (GGUF) via llama.cpp — equilíbrio qualidade/hardware; bge-small-en-v1.5 para embeddings leves.  
**Requisitos:** RF-003, NFR-PERF-001

---

## Mapa de Problemas → Soluções

```mermaid
graph LR
    P1[P1: Offline] --> S1[Offline-First Architecture]
    P2[P2: Privacidade] --> S2[Local AI + Encriptação]
    P3[P3: Personalização] --> S3[Digital Twin]
    P4[P4: Memória] --> S4[Memory Engine]
    P5[P5: Conteúdo] --> S5[Knowledge Packs]
    P6[P6: Mastery] --> S6[Mastery Score]
    P7[P7: Hardware] --> S7[Qwen3 4B + llama.cpp]

    S1 --> CL[CogniLearn OS]
    S2 --> CL
    S3 --> CL
    S4 --> CL
    S5 --> CL
    S6 --> CL
    S7 --> CL
```

---

## Matriz de Impacto vs Esforço

| Problema | Impacto no Utilizador | Esforço de Resolução | Prioridade MVP |
|----------|----------------------|---------------------|----------------|
| P1 — Offline | Crítico | Alto | P0 |
| P2 — Privacidade | Crítico | Médio | P0 |
| P3 — Personalização | Alto | Alto | P0 |
| P4 — Memória | Alto | Alto | P0 |
| P5 — Conteúdo extensível | Alto | Médio | P0 |
| P6 — Mastery | Médio | Médio | P0 |
| P7 — Hardware | Médio | Médio | P0 |

---

## Utilizadores Afectados

| Segmento | Problemas principais | Tamanho estimado |
|----------|---------------------|------------------|
| Autodidatas | P1, P3, P4, P6 | Grande |
| Profissionais em requalificação | P1, P3, P6 | Médio |
| Estudantes formais | P3, P4, P5, P6 | Grande |
| Instituições educativas | P2, P5 | Médio |
| Zonas com conectividade limitada | P1, P7 | Grande (global) |

---

## Critérios de Sucesso (Problem Solved)

O problem statement considera-se resolvido quando:

| # | Critério | Métrica | Referência AC |
|---|----------|---------|---------------|
| 1 | Sessão completa offline | 100% funcionalidades core sem rede | AC-OFF-001 |
| 2 | Zero chamadas de inferência externa | 0 requests a APIs LLM | AC-SEC-001 |
| 3 | Twin actualizado após cada sessão | Memórias persistidas em SQLite | AC-MEM-001 |
| 4 | Mastery Score calculado | Score 0–100 por conceito activo | AC-MAS-001 |
| 5 | Knowledge Pack importável | Pack English importado em < 5 min | AC-KP-001 |
| 6 | Personalização demonstrável | Dificuldade adapta após 3 sessões | AC-ADP-001 |

---

## O Que Está Fora de Escopo (Non-Problems)

Estes problemas **não** são alvo do CogniLearn OS no MVP:

| Non-Problem | Razão |
|-------------|-------|
| Substituição de professor humano | Somos ferramenta complementar, não substituto |
| Certificação formal acreditada | Requer parcerias institucionais (futuro) |
| Aprendizado social/colaborativo | Foco em tutoria individual no MVP |
| Realidade aumentada / VR | Complexidade sem benefício pedagógico comprovado no MVP |
| Tradução automática de packs | Packs são criados no idioma-alvo |

---

## Referências

- Visão: [01_Vision.md](./01_Vision.md)
- Requisitos funcionais: [05_Functional_Requirements.md](./05_Functional_Requirements.md)
- Critérios de aceitação: [Part 10 — Acceptance Criteria](../CogniLearnOS_Part10_Quality_Testing/09_Acceptance_Criteria.md)
