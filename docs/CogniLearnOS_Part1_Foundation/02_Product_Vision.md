# Visão de Produto — CogniLearn OS

> Documento que traduz a visão estratégica em proposta de valor concreta, posicionamento de mercado e experiência de produto.

---

## Elevator Pitch

**CogniLearn OS** é o primeiro sistema operativo de aprendizado que corre inteiramente no seu dispositivo. Com inteligência artificial local, memória cognitiva persistente e conteúdo extensível via Knowledge Packs, oferece um tutor personalizado que conhece os seus erros, adapta o ritmo às suas necessidades e funciona sem internet — sem enviar um único byte dos seus dados de aprendizado para a cloud.

---

## Proposta de Valor

### Para o Estudante

| Benefício | Feature que entrega | Diferencial |
|-----------|---------------------|-------------|
| Aprender no meu ritmo | Adaptive Learning + Planner Agent | Não é curso gravado com ritmo fixo |
| Privacidade total | Local AI Only + SQLite local | Diferente de ChatGPT Edu ou Khanmigo |
| Continuidade entre sessões | Digital Twin + Memory Engine | O sistema "lembra-se" de mim |
| Praticar com feedback inteligente | Examiner Agent + Reflection Engine | Feedback contextual, não genérico |
| Estudar em qualquer lugar | Offline-First | Funciona no metro, no avião, na zona rural |
| Ver progresso real | Mastery Score + Dashboard Analytics | Métricas honestas, não vanity metrics |

### Para o Criador de Conteúdo (Futuro)

| Benefício | Feature futura | Timeline |
|-----------|----------------|----------|
| Distribuir conhecimento estruturado | Knowledge Pack Marketplace | Fase 7 |
| Ferramentas de authoring | Knowledge Pack SDK | Fase 7 |
| Métricas de adopção (opt-in) | Analytics agregados anonimizados | Pós-MVP |

### Para Instituições (Futuro)

| Benefício | Feature futura | Timeline |
|-----------|----------------|----------|
| Deploy sem dependência cloud | App desktop + packs institucionais | Fase 6+ |
| Currículo customizado | Import de Knowledge Packs proprietários | MVP (RF-010) |
| Conformidade com privacidade | GDPR-by-design, dados locais | Desde MVP |

---

## Posicionamento de Mercado

```mermaid
quadrantChart
    title Posicionamento: Personalização vs Privacidade
    x-axis Baixa Personalização --> Alta Personalização
    y-axis Baixa Privacidade --> Alta Privacidade
    quadrant-1 Zona CogniLearn
    quadrant-2 Tutores IA Cloud
    quadrant-3 LMS Tradicionais
    quadrant-4 Apps de Flashcards
    CogniLearn OS: [0.85, 0.95]
    ChatGPT Edu: [0.75, 0.15]
    Duolingo: [0.60, 0.40]
    Anki: [0.30, 0.90]
    Moodle: [0.20, 0.70]
```

### Categoria de Produto

O CogniLearn OS **não compete directamente** com nenhum produto existente — cria uma nova categoria:

> **Cognitive Learning Operating System (CLOS)**

Características definidoras da categoria:
- Runtime de IA embarcado (não SaaS de inferência)
- Memória cognitiva persistente multi-tipo
- Conteúdo modular via packs
- Orquestração multi-agente pedagógica
- Analytics local com Mastery Score

---

## Personas Primárias (Resumo)

Detalhes completos em [07_Personas.md](./07_Personas.md).

| Persona | Necessidade principal | Feature killer |
|---------|----------------------|----------------|
| **Ana — Autodidata** | Aprender inglês para viagem | English KP + sessões adaptativas |
| **Bruno — Profissional** | Certificação técnica no tempo livre | Planner + metas + analytics |
| **Carla — Estudante** | Complementar estudos formais | Exercise Generator + error memory |
| **David — Educador** | Ferramenta para alunos sem cloud | Knowledge Pack import + offline |

---

## Experiência de Produto Central

### O Ciclo de Aprendizado CogniLearn

```mermaid
flowchart TD
    A[Abrir App] --> B[Dashboard]
    B --> C{Meta activa?}
    C -->|Sim| D[Planner sugere sessão]
    C -->|Não| E[Definir meta / explorar pack]
    E --> D
    D --> F[Sessão de Aprendizado]
    F --> G[Teacher explica via RAG]
    G --> H[Examiner avalia exercícios]
    H --> I[Reflection pós-sessão]
    I --> J[Memory Engine actualiza Twin]
    J --> K[Analytics actualiza Mastery]
    K --> B
```

### Momentos de Valor (Aha Moments)

| Momento | Descrição | Quando ocorre |
|---------|-----------|---------------|
| **"Ele sabe o que eu errei"** | Sistema referencia erro anterior na nova lição | 2ª–3ª sessão |
| **"Funciona sem internet"** | Sessão completa em modo avião | Primeira sessão offline |
| **"O meu progresso é real"** | Mastery Score sobe após domínio demonstrado | Após 1 semana |
| **"Adaptou-se a mim"** | Dificuldade ajusta após padrão de erros | 3ª–5ª sessão |
| **"Aprendi algo novo hoje"** | Reflection resume insights da sessão | Cada sessão |

---

## Arquitectura de Produto (Camadas)

| Camada | Responsabilidade | Componentes |
|--------|------------------|-------------|
| **Experiência** | Interface e interacção | Dashboard, Sessões, Import, Settings |
| **Orquestração** | Coordenação pedagógica | Multi-Agent System (7 agentes) |
| **Cognição** | Processamento de aprendizado | Learning, Memory, Reflection Engines |
| **Conhecimento** | Dados estruturados | Knowledge Graph, Offline RAG, Packs |
| **Persistência** | Armazenamento local | SQLite, Drizzle ORM, ficheiros de modelo |

---

## Modelo de Funcionalidades por Fase

| Funcionalidade | MVP | Fase 2-5 | Fase 6+ | Futuro |
|----------------|-----|----------|---------|--------|
| Perfil de estudante | ✅ | — | — | — |
| Auth local | ✅ | — | — | — |
| LLM local (Qwen3 4B) | ✅ | Optimização | — | Modelos alternativos |
| RAG offline | ✅ | Melhorias | — | — |
| Planeamento de lições | ✅ | — | — | — |
| Geração de exercícios | ✅ | — | — | — |
| Knowledge tracking | ✅ | — | — | — |
| Digital Twin | ✅ | Enriquecimento | — | — |
| Analytics local | ✅ | Dashboards avançados | Premium UI | — |
| Import Knowledge Pack | ✅ | — | — | Marketplace |
| Sync opcional | — | — | ✅ | — |
| Desktop / Web | — | — | ✅ | — |
| SDK para criadores | — | — | — | ✅ |

---

## Knowledge Packs como Unidade de Produto

Os Knowledge Packs são o mecanismo de extensão que transforma o CogniLearn OS de "app de inglês" em "plataforma universal".

### Anatomia de um Knowledge Pack

```mermaid
graph TB
    subgraph KP["Knowledge Pack"]
        Manifest[manifest.json]
        KG[Knowledge Graph]
        Content[Conteúdo de Lições]
        Exercises[Banco de Exercícios]
        Embeddings[Índice Vectorial]
    end

    Manifest --> KG
    Manifest --> Content
    KG --> Exercises
    Content --> Embeddings
```

### Pack Inicial: English

| Atributo | Valor |
|----------|-------|
| Idioma de instrução | Inglês |
| Níveis | A1 → B2 (expansível) |
| Conceitos no grafo | ~500 (MVP) |
| Lições | ~50 (MVP) |
| Exercícios | ~200 (MVP) |
| Tamanho estimado | ~150 MB (com embeddings) |

---

## Sistema Multi-Agente como Diferenciador

| Agente | Papel pedagógico | Interacção com utilizador |
|--------|------------------|---------------------------|
| **Teacher** | Explica conceitos com base no RAG | Directa — durante lição |
| **Planner** | Organiza sessões e sequência | Indirecta — via sugestões |
| **Examiner** | Avalia respostas e gera exercícios | Directa — durante prática |
| **Reflection** | Sintetiza sessão e identifica padrões | Pós-sessão — resumo |
| **Memory** | Actualiza Twin e consolida memórias | Invisível — background |
| **Motivation** | Ajusta tom e encorajamento | Subtil — mensagens contextuais |
| **Analytics** | Calcula Mastery e KPIs | Via Dashboard |

---

## Métricas de Produto (KPIs)

| KPI | Fórmula | Target MVP | Frequência |
|-----|---------|------------|------------|
| DAU/MAU | Utilizadores activos diários / mensais | > 0.3 | Semanal |
| Sessões por utilizador/semana | Total sessões / utilizadores activos | ≥ 3 | Semanal |
| Mastery Growth | Δ score médio por utilizador | ≥ 5 pts/sem | Semanal |
| Retention D7 | % utilizadores que regressam em 7 dias | ≥ 40% | Semanal |
| NPS | Net Promoter Score | ≥ 30 | Mensal |
| Crash-free sessions | % sessões sem crash | ≥ 99% | Diário |

---

## Estratégia de Go-to-Market (Visão)

### Fase 1 — MVP (Agora)

- **Canal:** App mobile (Android/iOS)
- **Público:** Early adopters tech-savvy interessados em privacidade
- **Conteúdo:** English Knowledge Pack incluído
- **Monetização:** Gratuito no MVP; modelo a definir

### Fase 2 — Expansão

- Desktop + Web
- Packs adicionais (programação, matemática)
- Sync opcional premium

### Fase 3 — Ecossistema

- Marketplace de Knowledge Packs
- SDK para criadores
- Parcerias institucionais

---

## Anti-Patterns de Produto (O Que NÃO Seremos)

| Anti-pattern | Porquê evitar |
|--------------|---------------|
| Chatbot genérico | Não somos "ChatGPT para estudar" — temos memória e adaptação |
| Gamificação superficial | Streaks e badges sem mastery real são vanity |
| Conteúdo proprietário fechado | Knowledge Packs devem ser importáveis e extensíveis |
| Dependência de cloud | Viola pilares offline e privacy |
| Métricas enganosas | Mastery Score deve reflectir domínio real, não tempo na app |

---

## Referências

- Visão estratégica: [01_Vision.md](./01_Vision.md)
- Problemas do mercado: [03_Problem_Statement.md](./03_Problem_Statement.md)
- Requisitos funcionais: [05_Functional_Requirements.md](./05_Functional_Requirements.md)
- Escopo MVP: [09_MVP.md](./09_MVP.md)
- Roadmap: [10_Roadmap.md](./10_Roadmap.md)
