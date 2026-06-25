# Visão — CogniLearn OS

> *"Democratizar o aprendizado personalizado com inteligência artificial que respeita a privacidade e funciona em qualquer lugar."*

---

## Declaração de Visão

O **CogniLearn OS** aspira ser o **Sistema Operacional Cognitivo para Aprendizado** — uma plataforma universal que transforma qualquer dispositivo num tutor inteligente, adaptativo e completamente privado.

Enquanto os sistemas operacionais tradicionais gerem hardware e processos, o CogniLearn OS gere **conhecimento, memória e aprendizado**. Ele não é apenas uma aplicação educacional; é a camada cognitiva que orquestra como uma pessoa aprende, relembra, pratica e evolui ao longo do tempo.

---

## Missão

**Capacitar cada pessoa a aprender qualquer assunto de forma personalizada, offline e privada, utilizando inteligência artificial local que compreende o seu perfil cognitivo único.**

### Objetivos da Missão

| Objetivo | Indicador de Sucesso |
|----------|---------------------|
| Acesso universal ao aprendizado adaptativo | Funciona em hardware consumer sem GPU dedicada |
| Soberania de dados | Zero chamadas de inferência a APIs externas |
| Aprendizado mensurável | Mastery Score 0–100 por conceito com trajectória histórica |
| Continuidade cognitiva | Digital Twin preserva contexto entre sessões |
| Escalabilidade de conteúdo | Knowledge Packs permitem qualquer domínio de conhecimento |

---

## O Que Torna o CogniLearn OS Único

```mermaid
mindmap
  root((CogniLearn OS))
    Privacidade Total
      Dados locais
      Sem cloud obrigatória
      Encriptação at-rest
    IA Local
      Qwen3 4B
      llama.cpp
      Sem latência de rede
    Memória Cognitiva
      Episódica
      Semântica
      Procedural
      Erros e Revisões
    Aprendizado Adaptativo
      Mastery Score
      Knowledge Graph
      Dificuldade dinâmica
    Multi-Agente
      Teacher
      Planner
      Examiner
      Reflection
```

### Comparativo com Abordagens Existentes

| Abordagem | Limitação | Como o CogniLearn OS Resolve |
|-----------|-----------|------------------------------|
| Tutores online (ChatGPT, etc.) | Dados enviados à cloud; requer internet | IA 100% local, offline-first |
| LMS tradicionais (Moodle, etc.) | Conteúdo estático, sem personalização profunda | Digital Twin + adaptação em tempo real |
| Apps de flashcards (Anki, etc.) | Sem compreensão semântica; revisão mecânica | RAG offline + Reflection Engine |
| Cursos gravados (Coursera, etc.) | Ritmo fixo, sem feedback individualizado | Multi-agent com Teacher e Examiner |
| EdTech com IA cloud | Privacidade comprometida; custo recorrente | Sem subscrição de API; dados no dispositivo |

---

## Pilares Estratégicos

### 1. Offline-First

O aprendizado não deve depender de conectividade. Estudantes em zonas rurais, em transportes, ou em ambientes com restrições de rede devem ter a mesma experiência completa.

**Implicações:**
- Todos os modelos de IA embarcados no dispositivo
- Knowledge Packs importáveis via ficheiro local
- Sincronização cloud como feature **opcional** e **opt-in** (futuro)
- Cache agressivo de contexto e embeddings

### 2. Privacy-First

Os dados de aprendizado são entre os mais íntimos que uma pessoa possui: erros, ritmo, dificuldades, metas. O CogniLearn OS trata-os como dados soberanos do utilizador.

**Implicações:**
- Nenhuma inferência LLM via API externa
- Analytics processados localmente
- Exportação e eliminação de dados sob controlo do utilizador
- Sem tracking de terceiros

### 3. Local AI Only

A inteligência do sistema reside no dispositivo. O modelo escolhido — **Qwen3 4B Instruct (GGUF)** via **llama.cpp** — equilibra qualidade de raciocínio com requisitos de hardware acessíveis.

**Implicações:**
- Embeddings via **bge-small-en-v1.5** (também local)
- Pipeline de inferência optimizado para CPU/GPU consumer
- Sem dependência de quotas ou rate limits de fornecedores
- Evolução de modelos controlada pelo projecto (não pelo mercado de APIs)

### 4. Universal Learning via Knowledge Packs

O CogniLearn OS não ensina um único currículo. Ensina **qualquer coisa** através de Knowledge Packs — pacotes estruturados de conhecimento que incluem:

- Grafo de conceitos e pré-requisitos
- Conteúdo de lições indexado para RAG
- Banco de exercícios com rubricas de avaliação
- Metadados de dificuldade e tempo estimado

O pack inicial será **English** (língua inglesa como língua-alvo ou como meio de instrução).

### 5. Digital Twin Cognitivo

Cada utilizador possui um **Digital Twin** — modelo computacional que representa:

- Conhecimentos adquiridos e lacunas
- Padrões de erro recorrentes
- Preferências de aprendizado (visual, textual, prático)
- Metas activas e histórico de progresso
- Estado emocional/motivacional inferido

O Twin é alimentado pela **Memory Engine** e consultado por todos os agentes.

---

## Horizonte Temporal

```mermaid
timeline
    title Evolução da Visão CogniLearn OS
    section Agora (MVP)
        Mobile App : Dashboard
                   : English Knowledge Pack
                   : Aprendizado Adaptativo
    section Curto Prazo (6-12 meses)
        Desktop App : Web App
                      : Sync Opcional
    section Médio Prazo (12-24 meses)
        Marketplace : Knowledge Pack SDK
                      : Comunidade de criadores
    section Longo Prazo (24+ meses)
        Ecossistema : Multi-domínio
                      : Parcerias institucionais
                      : Certificação de mastery
```

---

## Princípios de Visão (Resumo)

Estes princípios são expandidos em [04_Principles.md](./04_Principles.md):

1. **O utilizador é dono dos seus dados cognitivos**
2. **A IA serve o aprendizado, não o contrário**
3. **Offline não é modo degradado — é o modo principal**
4. **Personalização profunda sem sacrificar privacidade**
5. **Transparência sobre o que o sistema sabe e não sabe**
6. **Aprendizado mensurável com Mastery Score honesto**
7. **Conteúdo extensível via Knowledge Packs abertos**

---

## Métricas de Visão (North Star)

| Métrica | Descrição | Meta MVP |
|---------|-----------|----------|
| **Mastery Growth Rate** | Δ Mastery Score médio por semana activa | ≥ 5 pontos/semana |
| **Session Completion Rate** | % de sessões planeadas concluídas | ≥ 70% |
| **Offline Availability** | % de funcionalidades disponíveis sem rede | 100% |
| **Privacy Incidents** | Vazamentos ou chamadas não autorizadas | 0 |
| **Time to First Lesson** | Tempo desde instalação até primeira lição | < 10 minutos |

---

## Stakeholders da Visão

| Stakeholder | Interesse | Como a visão serve |
|-------------|-----------|-------------------|
| Estudantes autodidatas | Aprender no seu ritmo, em privado | Twin + adaptação + offline |
| Profissionais em requalificação | Conteúdo relevante, tempo limitado | Planner + metas + analytics |
| Instituições educativas | Ferramenta complementar sem cloud | Deploy local, packs customizados |
| Criadores de conteúdo | Distribuir conhecimento estruturado | Marketplace + SDK (futuro) |
| Engenheiros do projecto | Arquitectura coerente e testável | Princípios claros + RF/NFR |

---

## Riscos à Visão

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Modelos locais insuficientes para qualidade pedagógica | Média | Alto | Multi-agent compensa; evolução para modelos maiores opcionais |
| Hardware alvo demasiado limitado | Média | Médio | Quantização GGUF; perfis de performance adaptativos |
| Knowledge Packs de baixa qualidade | Alta | Médio | Schema de validação; curadoria do pack inicial |
| Complexidade percebida pelo utilizador | Média | Alto | UX simplificada no MVP; onboarding guiado |
| Concorrência de big tech com IA cloud gratuita | Alta | Médio | Diferenciação em privacidade e offline |

---

## Ligação com o Roadmap

A visão desdobra-se em fases concretas documentadas em [10_Roadmap.md](./10_Roadmap.md):

| Fase | Nome | Contribuição para a Visão |
|------|------|--------------------------|
| 1 | Foundation | Baseline de produto e requisitos |
| 2 | AI Runtime | IA local funcional |
| 3 | Memory | Digital Twin e memória cognitiva |
| 4 | RAG | Conhecimento recuperável offline |
| 5 | Learning Engine | Aprendizado adaptativo real |
| 6 | Premium UI | Experiência polida e acessível |
| 7 | Marketplace | Ecossistema de Knowledge Packs |

---

## Referências Cruzadas

- Proposta de valor detalhada: [02_Product_Vision.md](./02_Product_Vision.md)
- Problemas que motivam esta visão: [03_Principles.md](./03_Problem_Statement.md)
- Requisitos derivados: [05_Functional_Requirements.md](./05_Functional_Requirements.md)
- Escopo inicial: [09_MVP.md](./09_MVP.md)
