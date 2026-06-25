# Personas — CogniLearn OS

> Perfis detalhados dos utilizadores-alvo que informam decisões de produto, UX e priorização de requisitos.

---

## Visão Geral das Personas

| Persona | Nome | Idade | Ocupação | Prioridade MVP |
|---------|------|-------|----------|----------------|
| P1 | Ana — A Autodidata | 28 | Designer freelance | Primária |
| P2 | Bruno — O Profissional | 35 | Engenheiro de software | Primária |
| P3 | Carla — A Estudante | 19 | Estudante universitária | Primária |
| P4 | David — O Educador | 42 | Professor de inglês | Secundária |
| P5 | Elena — A Migrante Digital | 45 | Comerciante | Secundária |

```mermaid
graph LR
    subgraph Primárias["Personas Primárias MVP"]
        Ana[Ana - Autodidata]
        Bruno[Bruno - Profissional]
        Carla[Carla - Estudante]
    end

    subgraph Secundárias["Personas Secundárias"]
        David[David - Educador]
        Elena[Elena - Migrante]
    end

    Ana --> RF005[RF-005 Planeamento]
    Bruno --> RF009[RF-009 Analytics]
    Carla --> RF006[RF-006 Exercícios]
    David --> RF010[RF-010 Knowledge Pack]
    Elena --> RF003[RF-003 Offline LLM]
```

---

## P1 — Ana, A Autodidata

### Perfil

| Atributo | Detalhe |
|----------|---------|
| **Idade** | 28 anos |
| **Localização** | Lisboa, Portugal |
| **Ocupação** | Designer UX freelance |
| **Rendimento** | Médio; consciente de subscrições |
| **Tech literacy** | Alta — usa Figma, Notion, apps de produtividade |
| **Dispositivo** | iPhone 13, MacBook Air (M1) |

### Contexto

Ana planeia uma viagem de 3 meses pela Ásia e quer aprender inglês conversacional antes de partir. Já tentou Duolingo (abandonou após 2 semanas — "mecânico demais") e ChatGPT (gosta mas preocupa-se com privacidade e não funciona offline no avião).

### Objectivos

| Objectivo | Prazo | Prioridade |
|-----------|-------|------------|
| Inglês conversacional B1 | 4 meses | Alta |
| Vocabulário de viagem | 2 meses | Alta |
| Compreensão auditiva básica | 3 meses | Média |

### Frustrações

| Frustração | Impacto | Como CogniLearn resolve |
|------------|---------|------------------------|
| Apps de línguas são repetitivos | Abandono | Adaptive learning + error memory |
| ChatGPT não lembra erros anteriores | Retrabalho | Digital Twin + episodic memory |
| Precisa estudar offline (metro, avião) | Bloqueio | Offline-first |
| Não quer dados na cloud | Desconfiança | Privacy-first, local AI |
| Não sabe o seu nível real | Insegurança | Mastery Score honesto |

### Comportamento Típico

- Estuda 20–30 min/dia, preferencialmente de manhã
- Prefere sessões curtas e focadas
- Responde bem a feedback encorajador mas honesto
- Usa telemóvel 80% do tempo, laptop 20%

### Citações

> *"Quero algo que perceba que eu confundo 'since' com 'for' há 2 semanas e me ajude especificamente com isso."*

> *"No avião para Bangkok quero continuar a estudar sem pagar WiFi."*

### Jornada Principal

Onboarding → Meta "Inglês B1 para viagem" → Sessões diárias adaptativas → Dashboard de progresso → Reflection pós-sessão

### Requisitos Prioritários

RF-001, RF-003, RF-005, RF-006, RF-007, RF-008

### Métricas de Sucesso para Ana

| Métrica | Target |
|---------|--------|
| Sessões/semana | ≥ 4 |
| Mastery growth | ≥ 5 pts/semana |
| Retention D30 | ≥ 50% |

---

## P2 — Bruno, O Profissional

### Perfil

| Atributo | Detalhe |
|----------|---------|
| **Idade** | 35 anos |
| **Localização** | São Paulo, Brasil |
| **Ocupação** | Engenheiro de software sénior |
| **Rendimento** | Alto; valoriza tempo sobre dinheiro |
| **Tech literacy** | Muito alta — early adopter |
| **Dispositivo** | Pixel 8, desktop Linux |

### Contexto

Bruno quer certificar-se em AWS Solutions Architect. Tem 45 min/dia entre reuniões. Já usou Udemy (cursos longos demais) e Anki (eficaz mas sem adaptação). Valoriza métricas e ROI do tempo investido.

### Objectivos

| Objectivo | Prazo | Prioridade |
|-----------|-------|------------|
| Certificação AWS SAA | 3 meses | Alta |
| Dominar networking e segurança AWS | 2 meses | Alta |
| Prática de exam questions | Contínuo | Alta |

### Frustrações

| Frustração | Impacto | Como CogniLearn resolve |
|------------|---------|------------------------|
| Cursos gravados não adaptam ao que já sabe | Tempo desperdiçado | Planner + mastery tracking |
| Sem métricas de progresso real | Sem ROI visível | Analytics dashboard |
| Conteúdo desactualizado | Risco na certificação | Knowledge Packs actualizáveis |
| Ferramentas cloud-only em empresa restritiva | Bloqueio no trabalho | Offline + local |

### Comportamento Típico

- Sessões de 45 min, 5x/semana, horário fixo (7h–7h45)
- Consulta dashboard antes de cada sessão
- Prefere exercícios práticos a teoria
- Quer ver dados: mastery, taxa de acerto, tempo

### Citações

> *"Não preciso de gamificação. Preciso de saber que domino 73% de VPC e 45% de IAM."*

> *"Se o sistema me fizer refazer o que já sei, desinstalo em 2 dias."*

### Jornada Principal

Dashboard analytics → Planner sugere foco em lacunas → Sessão targeted → Mastery update → Repeat

### Requisitos Prioritários

RF-005, RF-007, RF-009, RF-010

### Métricas de Sucesso para Bruno

| Métrica | Target |
|---------|--------|
| Tempo por sessão | 40–50 min |
| Taxa de acerto | ≥ 70% |
| Conceitos dominados/mês | ≥ 15 |

---

## P3 — Carla, A Estudante

### Perfil

| Atributo | Detalhe |
|----------|---------|
| **Idade** | 19 anos |
| **Localização** | Porto, Portugal |
| **Ocupação** | Estudante de Engenharia Informática (2º ano) |
| **Rendimento** | Baixo (estudante) |
| **Tech literacy** | Alta entre pares |
| **Dispositivo** | Android mid-range (Redmi Note), laptop partilhado |

### Contexto

Carla estuda inglês como disciplina na universidade e quer complementar com prática extra. O professor recomendou ferramentas online mas a universidade tem política de privacidade de dados que limita apps cloud. Orçamento zero para subscrições.

### Objectivos

| Objectivo | Prazo | Prioridade |
|-----------|-------|------------|
| Melhorar nota de inglês (16→18) | 1 semestre | Alta |
| Gramática avançada (B2) | 6 meses | Média |
| Vocabulário técnico de informática | 3 meses | Média |

### Frustrações

| Frustração | Impacto | Como CogniLearn resolve |
|------------|---------|------------------------|
| Exercícios da universidade são genéricos | Não aborda erros pessoais | Exercise generator personalizado |
| Apps gratuitas têm paywall agressivo | Orçamento zero | Gratuito no MVP |
| Repete os mesmos erros em testes | Nota estagnada | Error memory + targeted practice |
| Telefone com pouca RAM | Apps pesadas crasham | Qwen3 4B optimizado |

### Comportamento Típico

- Sessões de 15–20 min entre aulas
- Estuda no campus (WiFi instável) → offline essencial
- Prefere exercícios a leitura passiva
- Motivada por progresso visível

### Citações

> *"Erro 'present perfect' em todo teste. Quero exercícios só sobre isso até acertar."*

> *"O telefone tem 4GB RAM — a app tem de funcionar."*

### Jornada Principal

Sessão rápida entre aulas → Exercícios targeted em erros → Feedback imediato → Mastery sobe → Confiança para teste

### Requisitos Prioritários

RF-006, RF-007, RF-008, RF-003

### Métricas de Sucesso para Carla

| Métrica | Target |
|---------|--------|
| Sessões/semana | ≥ 3 |
| Error recurrence | Diminui 50% em 4 semanas |
| Nota universidade | +1 ponto em 1 semestre |

---

## P4 — David, O Educador

### Perfil

| Atributo | Detalhe |
|----------|---------|
| **Idade** | 42 anos |
| **Localização** | Coimbra, Portugal |
| **Ocupação** | Professor de inglês (escola secundária) |
| **Tech literacy** | Média — usa Moodle, Google Classroom |
| **Dispositivo** | Laptop escola + iPad pessoal |

### Contexto

David quer recomendar uma ferramenta complementar aos alunos que funcione offline e respeite a política de dados da escola. Idealmente, gostaria de criar Knowledge Packs com o seu currículo.

### Objectivos

| Objectivo | Prazo | Prioridade |
|-----------|-------|------------|
| Ferramenta complementar para alunos | Imediato | Alta |
| Importar currículo escolar como pack | 6 meses | Média |
| Ver progresso dos alunos (opt-in) | Futuro | Baixa |

### Frustrações

| Frustração | Impacto | Como CogniLearn resolve |
|------------|---------|------------------------|
| Apps populares violam GDPR escolar | Não pode recomendar | Privacy-first, dados locais |
| Conteúdo genérico não alinha com currículo | Desconexão | Knowledge Pack import |
| Sem ferramenta offline para alunos rurais | Exclusão | Offline-first |

### Comportamento Típico

- Avalia ferramentas antes de recomendar
- Testa com 2–3 alunos piloto
- Valoriza documentação e suporte
- Interessado em SDK de packs (futuro)

### Citações

> *"Preciso de algo que funcione na escola rural sem internet e que a direcção aprove."*

> *"Se pudesse importar o meu currículo como pack, seria perfeito."*

### Requisitos Prioritários

RF-010, RF-002, RF-004

---

## P5 — Elena, A Migrante Digital

### Perfil

| Atributo | Detalhe |
|----------|---------|
| **Idade** | 45 anos |
| **Localização** | Interior de Portugal |
| **Ocupação** | Comerciante (loja local) |
| **Tech literacy** | Baixa-média — smartphone básico |
| **Dispositivo** | Android entry-level (3GB RAM) |

### Contexto

Elena imigrou há 2 anos e quer melhorar inglês para atender clientes turistas. Internet móvel é cara e instável. Não confia em apps que "pedem muitas permissões".

### Objectivos

| Objectivo | Prazo | Prioridade |
|-----------|-------|------------|
| Inglês básico para atendimento (A2) | 6 meses | Alta |
| Frases de loja e preços | 2 meses | Alta |

### Frustrações

| Frustração | Impacto | Como CogniLearn resolve |
|------------|---------|------------------------|
| Internet cara e instável | Não pode usar apps online | Offline-first |
| Apps complicadas | Abandono | UX simples (NFR-UX) |
| Medo de roubo de dados | Não instala | Privacy-first, sem permissões excessivas |
| Telefone fraco | Apps crasham | Hardware mínimo 4GB (stretch para 3GB) |

### Comportamento Típico

- Sessões de 10–15 min à noite
- Precisa de interface simples e clara
- Prefere áudio e repetição
- Motivada por progresso concreto ("aprendi 10 frases novas")

### Requisitos Prioritários

RF-003, NFR-PERF-001, NFR-UX-001, NFR-UX-002

---

## Mapa de Empatia Consolidado

```mermaid
quadrantChart
    title Personas: Tech Literacy vs Privacidade
    x-axis Baixa Tech --> Alta Tech
    y-axis Pouca Preocupação --> Alta Preocupação
    quadrant-1 Early Adopters
    quadrant-2 Privados Pragmáticos
    quadrant-3 Mass Market
    quadrant-4 Institucionais
    Bruno: [0.9, 0.7]
    Ana: [0.75, 0.85]
    Carla: [0.7, 0.6]
    David: [0.5, 0.8]
    Elena: [0.3, 0.5]
```

---

## Matriz Persona × Feature

| Feature | Ana | Bruno | Carla | David | Elena |
|---------|-----|-------|-------|-------|-------|
| Offline-first | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ |
| Digital Twin | ★★★ | ★★☆ | ★★★ | ★☆☆ | ★☆☆ |
| Mastery Score | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★☆ |
| Analytics Dashboard | ★★☆ | ★★★ | ★★☆ | ★☆☆ | ★☆☆ |
| Exercise Generator | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ |
| Knowledge Pack Import | ★☆☆ | ★★★ | ★☆☆ | ★★★ | ★☆☆ |
| Adaptive Planner | ★★★ | ★★★ | ★★☆ | ★★☆ | ★★☆ |
| Privacy / Local AI | ★★★ | ★★☆ | ★★☆ | ★★★ | ★★☆ |

*★★★ = crítico; ★★☆ = importante; ★☆☆ = nice-to-have*

---

## Anti-Personas (Quem NÃO É Utilizador-Alvo no MVP)

| Anti-Persona | Razão |
|--------------|-------|
| Utilizador que quer chatbot genérico | CogniLearn é tutor estruturado, não ChatGPT |
| Instituição que exige cloud SaaS | Modelo local é incompatível |
| Utilizador sem smartphone (2018+) | Plataforma mobile-first no MVP |
| Criador de conteúdo profissional | SDK/marketplace é fase 7 |

---

## Referências

- Jornadas detalhadas: [08_User_Journey.md](./08_User_Journey.md)
- Requisitos funcionais: [05_Functional_Requirements.md](./05_Functional_Requirements.md)
- MVP: [09_MVP.md](./09_MVP.md)
