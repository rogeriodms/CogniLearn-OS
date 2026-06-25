# CogniLearn OS — Fase 2: Engenharia Completa

> Documentação de implementação para um **framework reutilizável** de aprendizado com IA offline.  
> ~100 documentos · 15 módulos · ~2.000 páginas equivalentes

---

## Visão da Fase 2

A **Fase 1** (`docs/CogniLearnOS_Part*`) estabeleceu a visão, arquitetura e especificações de alto nível (~38.000 linhas).

A **Fase 2** desce ao nível de **engenharia implementável**: cada documento contém diagramas Mermaid, contratos TypeScript completos, algoritmos pseudocódigo/código, tabelas de decisão, invariantes de domínio e critérios de aceite — suficiente para o Cursor implementar o projeto quase integralmente.

### Framework, não apenas App

O CogniLearn OS é um **framework** cujo núcleo alimenta múltiplos produtos:

```
cognilearn-os/
├── core/                    # Núcleo reutilizável (zero UI)
│   ├── ai-runtime/
│   ├── learning-engine/
│   ├── memory-engine/
│   ├── rag-engine/
│   ├── planner/
│   ├── analytics/
│   └── digital-twin/
├── sdk/
│   ├── react-native/        # Bindings mobile
│   └── node/                # Bindings desktop/CLI
├── knowledge-packs/
│   ├── english/
│   ├── aws/
│   ├── nodejs/
│   ├── ai/
│   └── architecture/
└── apps/
    ├── mobile/              # App CogniLearn (inglês MVP)
    └── desktop/             # Futuro
```

**Produtos futuros** reutilizam o mesmo `core/`:
- App de inglês
- App de certificação AWS
- App de preparação para entrevistas
- App de medicina / concursos

Documento fundacional: [00_Framework_Architecture.md](./00_Framework_Architecture.md)

---

## Mapa dos 15 Módulos

| # | Módulo | Docs | Foco |
|---|--------|------|------|
| M01 | [Domain Model](./M01_Domain_Model/00_README.md) | 7 | Entidades, VOs, agregados, eventos, DDD |
| M02 | [SQLite Design](./M02_SQLite_Design/00_README.md) | 6 | ER (24 tabelas), índices, constraints, migrations, semver |
| M03 | [Digital Twin](./M03_Digital_Twin/00_README.md) | 8 | 5 vetores cognitivos, BKT, pipeline event-driven |
| M04 | [Memory Engine](./M04_Memory_Engine/00_README.md) | 6 | Consolidação, esquecimento, event sourcing |
| M05 | [Learning Engine](./M05_Learning_Engine/00_README.md) | 6 | Planeamento, scores, adaptação |
| M06 | [Offline RAG](./M06_Offline_RAG/00_README.md) | 6 | Chunking, hybrid search, re-ranking |
| M07 | [AI Runtime](./M07_AI_Runtime/00_README.md) | 5 | llama.cpp, streaming, quantização |
| M08 | [Multi-Agent](./M08_Multi_Agent/00_README.md) | 7 | 7 agentes especializados |
| M09 | [UI Specification](./M09_UI_Specification/00_README.md) | 5 | Wireframes, tokens, componentes |
| M10 | [Knowledge Packs](./M10_Knowledge_Packs/00_README.md) | 5 | English, AWS, Node, AI, Architecture |
| M11 | [Testing](./M11_Testing/00_README.md) | 5 | Unit, integration, E2E, benchmarks |
| M12 | [DevOps](./M12_DevOps/00_README.md) | 4 | Build, release, updates |
| M13 | [Segurança](./M13_Seguranca/00_README.md) | 4 | Criptografia, backup, privacidade |
| M14 | [Product](./M14_Product/00_README.md) | 4 | Roadmap, MVP, marketplace |
| M15 | [Cursor Guide](./M15_Cursor_Development_Guide/00_README.md) | 4 | Prompts, sprints, checklist |

**Total:** 15 README + 79 tópicos + 2 raiz = **96 documentos** (+ anexos cross-cutting → ~100)

---

## Relação Fase 1 ↔ Fase 2

| Fase 1 (Part*) | Fase 2 (M*) | Evolução |
|----------------|-------------|----------|
| Part 2 DDD | M01 Domain Model | Entidades TS completas, invariantes |
| Part 8 SQLite | M02 SQLite Design | DDL expandido, índices de performance |
| Part 4 Digital Twin | M03 Digital Twin | Vetores matemáticos, fórmulas |
| Part 4 Memory | M04 Memory Engine | Algoritmos de esquecimento |
| Part 5 Learning | M05 Learning Engine | Pseudocódigo de planeamento |
| Part 6 RAG | M06 Offline RAG | Hybrid search + re-ranking |
| Part 3 Local AI | M07 + M08 | Runtime + agentes isolados |
| Part 7 Mobile UI | M09 UI Specification | Wireframes ASCII detalhados |
| Part 6 Knowledge Packs | M10 Knowledge Packs | Specs por domínio |
| Part 10 Quality | M11 Testing | Suites e fixtures |
| — | M12 DevOps | Novo |
| Part 8 Encryption | M13 Segurança | Threat model |
| Part 1 Foundation | M14 Product | Marketplace, monetização |
| — | M15 Cursor Guide | Prompts por sprint |

---

## Convenções dos Documentos

Cada documento da Fase 2 segue esta estrutura:

1. **Objetivo e escopo**
2. **Contexto** (ligação à Fase 1)
3. **Design** (diagramas Mermaid)
4. **Contratos TypeScript** (interfaces completas)
5. **Algoritmos** (pseudocódigo ou implementação de referência)
6. **Tabelas de decisão**
7. **Invariantes e regras de negócio**
8. **Critérios de aceite** (AC-Mxx-yy)
9. **Referências cruzadas**

### Nomenclatura de critérios de aceite

```
AC-M{module}-{doc}-{nn}
Exemplo: AC-M01-01-03 = Módulo 1, doc 01_Entities, critério 3
```

---

## Ordem de Leitura Recomendada

```mermaid
graph TD
    FA[00_Framework_Architecture] --> M01[M01 Domain Model]
    M01 --> M02[M02 SQLite Design]
    M01 --> M03[M03 Digital Twin]
    M02 --> M04[M04 Memory Engine]
    M03 --> M04
    M04 --> M05[M05 Learning Engine]
    M05 --> M06[M06 Offline RAG]
    M06 --> M07[M07 AI Runtime]
    M07 --> M08[M08 Multi-Agent]
    M08 --> M09[M09 UI]
    M06 --> M10[M10 Knowledge Packs]
    M01 --> M11[M11 Testing]
    M12[M12 DevOps] --> M13[M13 Segurança]
    M14[M14 Product]
    M15[M15 Cursor Guide]
    M09 & M10 & M11 --> M15
```

---

## Guia por Papel

| Papel | Módulos prioritários |
|-------|---------------------|
| **Domain Architect** | M01 → M02 → M03 |
| **Backend Engineer** | M01 → M04 → M05 → M06 → M07 |
| **AI Engineer** | M07 → M08 → M06 |
| **Mobile Developer** | M09 → M15 → sdk/react-native |
| **Content Author** | M10 |
| **QA** | M11 → M15 (critérios) |
| **DevOps** | M12 → M13 |
| **Product** | M14 |
| **Cursor Agent** | **M15** (começar aqui) |

---

## Estatísticas Alvo

| Métrica | Meta Fase 2 |
|---------|-------------|
| Documentos | ~100 |
| Linhas totais | ~80.000+ |
| Páginas equivalentes | ~2.000 |
| Contratos TypeScript | 200+ interfaces |
| Diagramas Mermaid | 150+ |
| Critérios de aceite | 300+ |

---

## Estado de Progresso

| Módulo | Docs | Linhas | Estado |
|--------|------|--------|--------|
| 00 Framework Architecture | 1 | ~1.180 | 🟢 |
| M01 Domain Model | 8 | ~5.325 | 🟢 |
| M02 SQLite Design | 6 | ~5.312 | 🟢 |
| M03 Digital Twin | 8 | ~4.942 | 🟢 |
| M04 Memory Engine | 6 | ~3.691 | 🟢 |
| M05 Learning Engine | 7 | ~2.900 | 🟢 |
| M06 Offline RAG | 7 | ~2.400 | 🟢 |
| M07 AI Runtime | 6 | ~2.100 | 🟢 |
| M08 Multi-Agent | 8 | ~2.420 | 🟢 |
| M09 UI Specification | 6 | ~4.664 | 🟢 |
| M10 Knowledge Packs | 6 | ~3.647 | 🟢 |
| M11 Testing | 6 | ~3.651 | 🟢 |
| M12 DevOps | 5 | ~2.201 | 🟢 |
| M13 Segurança | 5 | ~2.160 | 🟢 |
| M14 Product | 5 | ~1.832 | 🟢 |
| M15 Cursor Guide | 5 | ~3.348 | 🟢 |
| **Total Fase 2** | **96** | **~50.100** | **🟢** |

### Documentação Total (Fase 1 + Fase 2)

| Métrica | Valor |
|---------|-------|
| Documentos | **208** |
| Linhas | **~88.700** |
| Páginas equivalentes (A4) | **~2.200** |

*Atualizado: Junho 2025*
