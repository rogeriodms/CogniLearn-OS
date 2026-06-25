# Pack English — Fundamentos A1–A2 (MVP)

> **packId:** `english`  
> **Versão alvo:** 1.0.0  
> **Conceitos:** ~120  
> **Nível:** CEFR A1–A2  
> **Produto:** App CogniLearn (MVP bundled)  
> **Dependências:** M06 (RAG), M05 (Learning Engine), M09 (UI)

---

## 1. Objetivo e Escopo

Especificar o **Knowledge Pack English** como curriculum completo para falantes de português (pt-BR) aprenderem inglês nos níveis **A1 e A2** do Quadro Europeu Comum de Referência (CEFR). Este pack é o **artefacto bundled** no MVP da app mobile e serve de referência para todos os outros packs do ecossistema CogniLearn.

### Entregáveis do documento

- Schema `manifest.json` completo
- Grafo curricular com ~120 conceitos (8 domínios)
- Diagramas Mermaid do curriculum
- Chunks de exemplo para RAG
- Tabelas de progressão de dificuldade A1→A2
- Contratos TypeScript e critérios de aceite

### Fora do escopo

- Conteúdo B1+ (pack futuro `english-intermediate`)
- Geração dinâmica de exercícios (M08 Examiner)
- Localização para outros idiomas nativos (fase posterior)

---

## 2. Contexto (Fase 1 → Fase 2)

| Fase 1 | Fase 2 |
|--------|--------|
| Resumo 8 domínios, ~120 conceitos | Catálogo completo concepto-a-conceito |
| Fragmento `curriculum.json` | Schema + 120 nós + arestas documentadas |
| English bundled ~25 MB | Breakdown por domínio, chunks, dificuldade |

---

## 3. manifest.json — English 1.0.0

```json
{
  "schemaVersion": 1,
  "packId": "english",
  "version": "1.0.0",
  "title": "English Fundamentals",
  "description": "Curso completo de inglês A1–A2 para falantes de português brasileiro",
  "language": "en",
  "targetAudience": "pt-BR",
  "embeddingModel": "bge-small-en-v1.5",
  "embeddingDimensions": 384,
  "contentHash": "sha256:en10content...",
  "embeddingsHash": "sha256:en10embed...",
  "curriculumHash": "sha256:en10curr...",
  "conceptCount": 120,
  "documentCount": 45,
  "chunkCount": 380,
  "estimatedHours": 40,
  "minAppVersion": "1.0.0",
  "createdAt": "2025-01-15T00:00:00Z",
  "updatedAt": "2025-06-01T00:00:00Z",
  "author": "CogniLearn Content Team",
  "license": "CC-BY-SA-4.0",
  "tags": ["english", "a1", "a2", "esl", "pt-br"],
  "rankingProfile": "vocabulary_heavy",
  "chunkingDefaults": {
    "strategy": "semantic",
    "maxChunkTokens": 512,
    "overlapTokens": 64
  },
  "metadata": {
    "cefrRange": ["A1", "A2"],
    "primarySkill": "language",
    "nativeLanguageSupport": "pt-BR",
    "hasAudioAssets": true,
    "hasPdfDocuments": true
  }
}
```

### Campos específicos English

| Campo metadata | Valor | Uso |
|----------------|-------|-----|
| `cefrRange` | A1, A2 | Filtro UI e relatórios |
| `nativeLanguageSupport` | pt-BR | Tutor traduz/explica em PT |
| `hasAudioAssets` | true | Exercícios listening activados |
| `hasPdfDocuments` | true | Reader PDF na app |

---

## 4. Estrutura de Directórios

```
english-pack-1.0.0/
├── manifest.json
├── content/
│   ├── curriculum.json
│   ├── documents/
│   │   ├── alphabet/
│   │   │   ├── doc-alphabet-01.md
│   │   │   ├── doc-phonics-vowels.md
│   │   │   └── doc-phonics-consonants.md
│   │   ├── greetings/
│   │   │   ├── doc-greetings-01.md
│   │   │   ├── doc-formal-informal.md
│   │   │   └── doc-goodbye-phrases.md
│   │   ├── introductions/
│   │   │   ├── doc-intro-basics.md
│   │   │   └── doc-personal-info.md
│   │   ├── numbers-dates/
│   │   │   ├── doc-numbers-1-100.md
│   │   │   ├── doc-dates-calendar.md
│   │   │   └── doc-time-clock.md
│   │   ├── grammar/
│   │   │   ├── doc-present-simple-intro.md
│   │   │   ├── doc-present-simple-questions.md
│   │   │   ├── doc-present-simple-negatives.md
│   │   │   └── doc-articles-a-an-the.md
│   │   ├── vocabulary/
│   │   │   ├── doc-daily-routines.md
│   │   │   ├── doc-food-basics.pdf
│   │   │   ├── doc-family-members.md
│   │   │   └── doc-travel-essentials.md
│   │   ├── listening/
│   │   │   ├── doc-listening-greetings.md
│   │   │   └── doc-listening-dialogues-a1.md
│   │   └── speaking/
│   │       ├── doc-speaking-prompts-a1.md
│   │       └── doc-pronunciation-basics.md
│   └── goals/
│       ├── a1-greetings-goal.json
│       ├── a1-present-simple-goal.json
│       └── a2-travel-goal.json
├── embeddings/
│   ├── index.json
│   └── vectors/
│       └── chunk-NNNN.bin
└── assets/
    ├── audio/
    │   ├── greet-hello-informal.mp3
    │   ├── greet-hello-formal.mp3
    │   ├── listening-dialog-01.mp3
    │   └── numbers-pronunciation.mp3
    └── images/
        ├── alphabet-chart.png
        └── greetings-flashcards/
            ├── hello.png
            └── goodbye.png
```

---

## 5. Domínios Curriculares

| Domínio | Conceitos | Nível CEFR | difficultyBase médio |
|---------|-----------|------------|---------------------|
| alphabet-basics | 8 | Pre-A1 / A1 | 0.12 |
| greetings | 12 | A1 | 0.18 |
| introductions | 10 | A1 | 0.22 |
| numbers-dates | 15 | A1 | 0.25 |
| present-simple | 20 | A1 | 0.35 |
| vocabulary-daily | 25 | A1–A2 | 0.30 |
| listening-basics | 15 | A1 | 0.28 |
| speaking-prompts | 15 | A1–A2 | 0.32 |
| **Total** | **120** | | **0.26** |

---

## 6. Grafo Curricular — Visão Global

```mermaid
graph TD
    subgraph PreA1["Pre-A1 / A1 Foundation"]
        AB[alphabet-basics]
        PH[phonics-vowels]
        PC[phonics-consonants]
    end

    subgraph Greetings["Domain: greetings"]
        GH[greet-hello]
        GB[greet-goodbye]
        FG[formal-greetings]
        IG[informal-greetings]
    end

    subgraph Intro["Domain: introductions"]
        IN[intro-name]
        AG[intro-age]
        OR[intro-origin]
        OC[intro-occupation]
    end

    subgraph Numbers["Domain: numbers-dates"]
        N1[numbers-1-20]
        N2[numbers-21-100]
        DT[dates-months]
        TM[time-clock]
    end

    subgraph Grammar["Domain: present-simple"]
        PS[present-simple-intro]
        PSQ[present-simple-questions]
        PSN[present-simple-negatives]
        AR[articles-a-an-the]
    end

    subgraph Vocab["Domain: vocabulary-daily"]
        DR[daily-routines]
        FD[food-basics]
        FM[family-members]
        TR[travel-essentials]
    end

    AB --> PH
    AB --> PC
    PH --> GH
    PC --> GH
    GH --> GB
    GH --> FG
    GH --> IG
    GH --> IN
    IN --> AG
    IN --> OR
    IN --> OC
    AB --> N1
    N1 --> N2
    N2 --> DT
    DT --> TM
    GH --> PS
    N1 --> PS
    PS --> PSQ
    PS --> PSN
    PS --> AR
    PS --> DR
    DR --> FD
    DR --> FM
    PS --> TR
    GH --> LB1[listening-greetings]
    PS --> LB2[listening-present-simple]
    GH --> SP1[speaking-greetings]
    TR --> SP2[speaking-travel]
```

---

## 7. Catálogo Completo de Conceitos (120)

### 7.1 alphabet-basics (8 conceitos)

| id | title | level | difficultyBase | estimatedMinutes | documentRefs |
|----|-------|-------|----------------|------------------|--------------|
| alphabet-basics | English Alphabet Overview | Pre-A1 | 0.10 | 20 | doc-alphabet-01 |
| letter-a-e | Letters A–E | Pre-A1 | 0.10 | 15 | doc-alphabet-01 |
| letter-f-j | Letters F–J | Pre-A1 | 0.11 | 15 | doc-alphabet-01 |
| letter-k-o | Letters K–O | Pre-A1 | 0.11 | 15 | doc-alphabet-01 |
| letter-p-t | Letters P–T | Pre-A1 | 0.12 | 15 | doc-alphabet-01 |
| letter-u-z | Letters U–Z | Pre-A1 | 0.12 | 15 | doc-alphabet-01 |
| phonics-vowels | Vowel Sounds | A1 | 0.15 | 20 | doc-phonics-vowels |
| phonics-consonants | Consonant Sounds | A1 | 0.15 | 20 | doc-phonics-consonants |

### 7.2 greetings (12 conceitos)

| id | title | level | difficultyBase | estimatedMinutes | documentRefs |
|----|-------|-------|----------------|------------------|--------------|
| greet-hello | Saying Hello | A1 | 0.15 | 15 | doc-greetings-01 |
| greet-goodbye | Saying Goodbye | A1 | 0.15 | 15 | doc-greetings-01, doc-goodbye-phrases |
| greet-how-are-you | How Are You? | A1 | 0.18 | 15 | doc-greetings-01 |
| greet-responses | Responses to Greetings | A1 | 0.18 | 15 | doc-greetings-01 |
| formal-greetings | Formal Greetings | A1 | 0.22 | 20 | doc-formal-informal |
| informal-greetings | Informal Greetings | A1 | 0.20 | 15 | doc-formal-informal |
| greet-time-of-day | Good Morning/Afternoon/Evening | A1 | 0.20 | 15 | doc-greetings-01 |
| greet-introduction-bridge | Greetings Before Introductions | A1 | 0.18 | 10 | doc-greetings-01 |
| greet-polite-expressions | Please, Thank You, Sorry | A1 | 0.22 | 20 | doc-formal-informal |
| greet-meeting-someone | Meeting Someone New | A1 | 0.25 | 20 | doc-greetings-01 |
| greet-phone-basics | Phone Greetings | A2 | 0.30 | 20 | doc-formal-informal |
| greet-cultural-notes | Cultural Notes (UK vs US) | A2 | 0.28 | 15 | doc-formal-informal |

### 7.3 introductions (10 conceitos)

| id | title | level | difficultyBase | estimatedMinutes | documentRefs |
|----|-------|-------|----------------|------------------|--------------|
| intro-name | Introducing Your Name | A1 | 0.20 | 15 | doc-intro-basics |
| intro-spell-name | Spelling Your Name | A1 | 0.22 | 20 | doc-intro-basics |
| intro-age | Talking About Age | A1 | 0.22 | 15 | doc-personal-info |
| intro-origin | Where Are You From? | A1 | 0.25 | 20 | doc-personal-info |
| intro-nationality | Nationalities | A1 | 0.25 | 20 | doc-personal-info |
| intro-occupation | Jobs and Occupations | A1 | 0.28 | 20 | doc-personal-info |
| intro-hobbies | Hobbies and Interests | A2 | 0.30 | 20 | doc-personal-info |
| intro-contact | Email and Phone | A2 | 0.32 | 20 | doc-personal-info |
| intro-others | Introducing Other People | A2 | 0.30 | 20 | doc-intro-basics |
| intro-conversation-starters | Conversation Starters | A2 | 0.32 | 25 | doc-intro-basics |

### 7.4 numbers-dates (15 conceitos)

| id | title | level | difficultyBase | estimatedMinutes | documentRefs |
|----|-------|-------|----------------|------------------|--------------|
| numbers-1-10 | Numbers 1–10 | A1 | 0.15 | 15 | doc-numbers-1-100 |
| numbers-11-20 | Numbers 11–20 | A1 | 0.18 | 15 | doc-numbers-1-100 |
| numbers-21-100 | Numbers 21–100 | A1 | 0.22 | 25 | doc-numbers-1-100 |
| numbers-ordinals | Ordinal Numbers | A2 | 0.28 | 20 | doc-numbers-1-100 |
| numbers-prices | Prices and Money | A2 | 0.30 | 25 | doc-numbers-1-100 |
| dates-days-week | Days of the Week | A1 | 0.18 | 15 | doc-dates-calendar |
| dates-months | Months of the Year | A1 | 0.20 | 20 | doc-dates-calendar |
| dates-writing | Writing Dates | A1 | 0.22 | 15 | doc-dates-calendar |
| dates-birthday | Birthdays | A1 | 0.25 | 20 | doc-dates-calendar |
| time-hours | Telling Time — Hours | A1 | 0.22 | 20 | doc-time-clock |
| time-minutes | Telling Time — Minutes | A1 | 0.25 | 20 | doc-time-clock |
| time-am-pm | AM/PM and 24h | A2 | 0.28 | 20 | doc-time-clock |
| time-schedules | Schedules and Appointments | A2 | 0.32 | 25 | doc-time-clock |
| dates-prepositions | Prepositions of Time (in/on/at) | A2 | 0.35 | 25 | doc-dates-calendar |
| numbers-phone-address | Phone Numbers and Addresses | A2 | 0.30 | 25 | doc-numbers-1-100 |

### 7.5 present-simple (20 conceitos)

| id | title | level | difficultyBase | estimatedMinutes | documentRefs |
|----|-------|-------|----------------|------------------|--------------|
| present-simple-intro | Present Simple — Introduction | A1 | 0.28 | 25 | doc-present-simple-intro |
| present-simple-i-you | I/You + Base Verb | A1 | 0.30 | 20 | doc-present-simple-intro |
| present-simple-he-she | He/She/It + -s/-es | A1 | 0.32 | 25 | doc-present-simple-intro |
| present-simple-we-they | We/They + Base Verb | A1 | 0.30 | 20 | doc-present-simple-intro |
| present-simple-spelling | Spelling Rules (-s, -es, -ies) | A1 | 0.35 | 25 | doc-present-simple-intro |
| present-simple-questions | Yes/No Questions | A1 | 0.35 | 25 | doc-present-simple-questions |
| present-simple-wh-questions | Wh- Questions | A1 | 0.38 | 25 | doc-present-simple-questions |
| present-simple-negatives | Negative Sentences | A1 | 0.35 | 25 | doc-present-simple-negatives |
| present-simple-dont-doesnt | don't / doesn't | A1 | 0.35 | 20 | doc-present-simple-negatives |
| present-simple-adverbs | Adverbs of Frequency | A2 | 0.38 | 25 | doc-present-simple-intro |
| present-simple-routines | Daily Routines with Present Simple | A1 | 0.32 | 25 | doc-daily-routines |
| present-simple-habits | Habits and Repeated Actions | A2 | 0.35 | 20 | doc-present-simple-intro |
| present-simple-facts | General Facts and Truths | A2 | 0.32 | 20 | doc-present-simple-intro |
| articles-a-an | Indefinite Articles a/an | A1 | 0.28 | 20 | doc-articles-a-an-the |
| articles-the | Definite Article the | A1 | 0.30 | 20 | doc-articles-a-an-the |
| articles-zero | Zero Article | A2 | 0.35 | 20 | doc-articles-a-an-the |
| present-simple-errors | Common Mistakes (PT speakers) | A2 | 0.40 | 25 | doc-present-simple-intro |
| present-simple-short-answers | Short Answers | A2 | 0.35 | 20 | doc-present-simple-questions |
| present-simple-contrast-pt | Contrast with Portuguese Presente | A2 | 0.38 | 20 | doc-present-simple-intro |
| present-simple-review | Present Simple Review | A2 | 0.42 | 30 | doc-present-simple-intro |

### 7.6 vocabulary-daily (25 conceitos)

| id | title | level | difficultyBase | estimatedMinutes | documentRefs |
|----|-------|-------|----------------|------------------|--------------|
| vocab-wake-up | Morning Routine | A1 | 0.25 | 20 | doc-daily-routines |
| vocab-meals | Meals (breakfast, lunch, dinner) | A1 | 0.25 | 20 | doc-food-basics |
| vocab-home-rooms | Rooms in the House | A1 | 0.28 | 20 | doc-daily-routines |
| vocab-home-furniture | Furniture | A2 | 0.30 | 20 | doc-daily-routines |
| vocab-clothing | Clothing | A1 | 0.28 | 20 | doc-daily-routines |
| vocab-colors | Colors | A1 | 0.22 | 15 | doc-daily-routines |
| vocab-weather | Weather | A1 | 0.28 | 20 | doc-daily-routines |
| vocab-family-nuclear | Nuclear Family | A1 | 0.25 | 20 | doc-family-members |
| vocab-family-extended | Extended Family | A2 | 0.30 | 20 | doc-family-members |
| vocab-food-fruits | Fruits | A1 | 0.25 | 15 | doc-food-basics |
| vocab-food-vegetables | Vegetables | A1 | 0.25 | 15 | doc-food-basics |
| vocab-food-drinks | Drinks | A1 | 0.25 | 15 | doc-food-basics |
| vocab-food-restaurant | At the Restaurant | A2 | 0.35 | 25 | doc-food-basics |
| vocab-transport | Transportation | A2 | 0.30 | 20 | doc-travel-essentials |
| vocab-travel-airport | At the Airport | A2 | 0.38 | 25 | doc-travel-essentials |
| vocab-travel-hotel | At the Hotel | A2 | 0.38 | 25 | doc-travel-essentials |
| vocab-travel-directions | Asking for Directions | A2 | 0.40 | 25 | doc-travel-essentials |
| vocab-shopping | Shopping | A2 | 0.35 | 25 | doc-daily-routines |
| vocab-body-parts | Body Parts | A1 | 0.28 | 20 | doc-daily-routines |
| vocab-health-basics | Health Basics | A2 | 0.35 | 25 | doc-daily-routines |
| vocab-emotions | Feelings and Emotions | A2 | 0.32 | 20 | doc-daily-routines |
| vocab-school | School and Education | A2 | 0.30 | 20 | doc-daily-routines |
| vocab-workplace | Workplace Basics | A2 | 0.35 | 25 | doc-daily-routines |
| vocab-technology | Technology Vocabulary | A2 | 0.32 | 20 | doc-daily-routines |
| vocab-plural-nouns | Regular Plural Nouns | A1 | 0.28 | 20 | doc-daily-routines |

### 7.7 listening-basics (15 conceitos)

| id | title | level | difficultyBase | estimatedMinutes | documentRefs |
|----|-------|-------|----------------|------------------|--------------|
| listening-greetings | Listening: Greetings | A1 | 0.25 | 20 | doc-listening-greetings |
| listening-numbers | Listening: Numbers | A1 | 0.28 | 20 | doc-listening-dialogues-a1 |
| listening-spelling | Listening: Spelling Names | A1 | 0.30 | 20 | doc-listening-dialogues-a1 |
| listening-present-simple | Listening: Present Simple | A1 | 0.32 | 25 | doc-listening-dialogues-a1 |
| listening-daily-routine | Listening: Daily Routine | A1 | 0.30 | 25 | doc-listening-dialogues-a1 |
| listening-shopping | Listening: Shopping Dialog | A2 | 0.38 | 25 | doc-listening-dialogues-a1 |
| listening-directions | Listening: Directions | A2 | 0.40 | 25 | doc-listening-dialogues-a1 |
| listening-restaurant | Listening: Restaurant | A2 | 0.38 | 25 | doc-listening-dialogues-a1 |
| listening-weather-forecast | Listening: Weather | A2 | 0.35 | 20 | doc-listening-dialogues-a1 |
| listening-phone-message | Listening: Phone Messages | A2 | 0.40 | 25 | doc-listening-dialogues-a1 |
| listening-intonation | Intonation Patterns | A2 | 0.35 | 20 | doc-listening-greetings |
| listening-weak-forms | Weak Forms in Connected Speech | A2 | 0.42 | 25 | doc-listening-greetings |
| listening-pause-signals | Discourse Markers (well, so, anyway) | A2 | 0.40 | 20 | doc-listening-dialogues-a1 |
| listening-main-idea | Identifying Main Idea | A2 | 0.38 | 25 | doc-listening-dialogues-a1 |
| listening-details | Listening for Specific Details | A2 | 0.40 | 25 | doc-listening-dialogues-a1 |

### 7.8 speaking-prompts (15 conceitos)

| id | title | level | difficultyBase | estimatedMinutes | documentRefs |
|----|-------|-------|----------------|------------------|--------------|
| speaking-greetings | Speaking: Greet Someone | A1 | 0.25 | 20 | doc-speaking-prompts-a1 |
| speaking-intro-self | Speaking: Introduce Yourself | A1 | 0.28 | 25 | doc-speaking-prompts-a1 |
| speaking-daily-routine | Speaking: Describe Your Day | A1 | 0.32 | 25 | doc-speaking-prompts-a1 |
| speaking-family | Speaking: Talk About Family | A1 | 0.30 | 25 | doc-speaking-prompts-a1 |
| speaking-likes-dislikes | Speaking: Likes and Dislikes | A2 | 0.35 | 25 | doc-speaking-prompts-a1 |
| speaking-travel | Speaking: Travel Plans | A2 | 0.38 | 25 | doc-speaking-prompts-a1 |
| speaking-food-order | Speaking: Order Food | A2 | 0.38 | 25 | doc-speaking-prompts-a1 |
| speaking-directions | Speaking: Give Directions | A2 | 0.40 | 25 | doc-speaking-prompts-a1 |
| speaking-opinions | Speaking: Simple Opinions | A2 | 0.40 | 25 | doc-speaking-prompts-a1 |
| speaking-past-weekend | Speaking: Last Weekend (intro) | A2 | 0.42 | 25 | doc-speaking-prompts-a1 |
| pronunciation-th-sounds | Pronunciation: /θ/ and /ð/ | A2 | 0.38 | 20 | doc-pronunciation-basics |
| pronunciation-r-l | Pronunciation: /r/ vs /l/ | A2 | 0.35 | 20 | doc-pronunciation-basics |
| pronunciation-word-stress | Word Stress Patterns | A2 | 0.38 | 20 | doc-pronunciation-basics |
| pronunciation-linking | Linking Sounds | A2 | 0.40 | 20 | doc-pronunciation-basics |
| speaking-roleplay-review | Roleplay: Integrated A2 Scenario | A2 | 0.45 | 30 | doc-speaking-prompts-a1 |

---

## 8. curriculum.json — Fragmento Representativo

```json
{
  "schemaVersion": 1,
  "packId": "english",
  "concepts": [
    {
      "id": "alphabet-basics",
      "title": "English Alphabet Overview",
      "description": "Reconhecer e pronunciar as 26 letras do alfabeto inglês",
      "domain": "alphabet-basics",
      "level": "Pre-A1",
      "importance": 1.0,
      "estimatedMinutes": 20,
      "difficultyBase": 0.10,
      "tags": ["reading", "pronunciation", "foundation"],
      "documentRefs": ["doc-alphabet-01"],
      "unlockPolicy": { "type": "root" }
    },
    {
      "id": "greet-hello",
      "title": "Saying Hello",
      "description": "Cumprimentar formal e informalmente em contextos A1",
      "domain": "greetings",
      "level": "A1",
      "importance": 0.95,
      "estimatedMinutes": 15,
      "difficultyBase": 0.15,
      "tags": ["speaking", "vocabulary", "listening"],
      "documentRefs": ["doc-greetings-01"],
      "exerciseTemplates": ["tpl-greet-flashcards"],
      "unlockPolicy": { "type": "all_prerequisites", "minMastery": 70 }
    },
    {
      "id": "present-simple-intro",
      "title": "Present Simple — Introduction",
      "domain": "present-simple",
      "level": "A1",
      "importance": 0.90,
      "estimatedMinutes": 25,
      "difficultyBase": 0.28,
      "tags": ["grammar", "writing"],
      "documentRefs": ["doc-present-simple-intro"],
      "unlockPolicy": { "type": "all_prerequisites", "minMastery": 70 }
    }
  ],
  "edges": [
    { "from": "alphabet-basics", "to": "phonics-vowels", "type": "requires", "weight": 1.0 },
    { "from": "alphabet-basics", "to": "phonics-consonants", "type": "requires", "weight": 1.0 },
    { "from": "phonics-vowels", "to": "greet-hello", "type": "requires", "weight": 1.0 },
    { "from": "phonics-consonants", "to": "greet-hello", "type": "requires", "weight": 1.0 },
    { "from": "greet-hello", "to": "greet-goodbye", "type": "requires", "weight": 1.0 },
    { "from": "greet-hello", "to": "intro-name", "type": "requires", "weight": 1.0 },
    { "from": "greet-hello", "to": "present-simple-intro", "type": "requires", "weight": 1.0 },
    { "from": "numbers-1-10", "to": "present-simple-intro", "type": "requires", "weight": 0.8 },
    { "from": "present-simple-intro", "to": "present-simple-he-she", "type": "requires" },
    { "from": "present-simple-intro", "to": "vocab-wake-up", "type": "recommends", "weight": 0.7 },
    { "from": "present-simple-intro", "to": "present-simple-errors", "type": "extends", "weight": 0.9 }
  ]
}
```

---

## 9. Progressão de Dificuldade A1 → A2

### 9.1 Tabela por fase CEFR

| Fase | Conceitos | difficultyBase min | difficultyBase max | Horas estimadas | Critério de conclusão |
|------|-----------|-------------------|---------------------|-----------------|----------------------|
| Pre-A1 | 8 | 0.10 | 0.15 | 3h | mastery médio ≥ 75% em alphabet-basics |
| A1 Core | 52 | 0.15 | 0.35 | 18h | 80% conceitos A1 com mastery ≥ 70 |
| A1 Extended | 35 | 0.25 | 0.38 | 12h | Domínios greetings, numbers, present-simple |
| A2 Transition | 25 | 0.30 | 0.45 | 7h | listening + speaking A2 desbloqueados |

### 9.2 Progressão por domínio (sequência pedagógica)

| Ordem | Domínio | Semanas (40min/dia) | Pré-requisito global |
|-------|---------|---------------------|---------------------|
| 1 | alphabet-basics | 1 | — |
| 2 | greetings | 1–2 | alphabet-basics ≥ 70% |
| 3 | introductions | 2 | greet-hello ≥ 70% |
| 4 | numbers-dates | 2–3 | alphabet-basics ≥ 70% |
| 5 | present-simple | 3–5 | greetings + numbers básicos |
| 6 | vocabulary-daily | 4–6 | present-simple-intro ≥ 70% |
| 7 | listening-basics | 3–5 | paralelo após greetings |
| 8 | speaking-prompts | 4–6 | paralelo após introductions |

### 9.3 Matriz dificuldade × tipo de actividade

| Tipo actividade | A1 difficulty multiplier | A2 difficulty multiplier |
|-----------------|-------------------------|-------------------------|
| Flashcards vocabulário | 0.85 | 1.0 |
| Gramática explicada | 1.0 | 1.15 |
| Listening (60 wpm) | 1.1 | 1.25 |
| Listening (90 wpm) | — | 1.35 |
| Speaking livre | 1.2 | 1.4 |
| Roleplay integrado | — | 1.5 |

### 9.4 Ramp de dificuldade adaptativa (Learning Engine)

```mermaid
flowchart LR
    A[mastery < 50] --> B[Reduzir difficulty × 0.85]
    B --> C[More scaffolding PT hints]
    D[mastery 50–80] --> E[difficulty nominal]
    F[mastery > 80] --> G[Aumentar difficulty × 1.15]
    G --> H[Less PT support]
```

---

## 10. Chunks de Exemplo (RAG)

### 10.1 Chunk explicativo — greetings

**chunkId:** `doc-greetings-01#0001`

```json
{
  "chunkId": "doc-greetings-01#0001",
  "documentId": "doc-greetings-01",
  "sequence": 1,
  "text": "## Saying Hello in English\n\nThe most common greeting in English is **Hello**. It works in almost any situation.\n\nInformal greetings:\n- **Hi** — casual, with friends\n- **Hey** — very informal\n\nFormal greetings:\n- **Good morning** — until noon\n- **Good afternoon** — noon to 6pm\n- **Good evening** — after 6pm\n\n> **Para falantes de português:** \"Good morning\" não significa \"bom dia\" apenas — use conforme a hora do dia.\n\nExample:\n- A: *Hello! How are you?*\n- B: *I'm fine, thank you. And you?*",
  "metadata": {
    "conceptIds": ["greet-hello", "greet-time-of-day"],
    "domain": "greetings",
    "level": "A1",
    "difficulty": 0.18,
    "contentType": "explanation",
    "language": "en"
  },
  "tokenEstimate": 245
}
```

### 10.2 Chunk exemplo — present simple

**chunkId:** `doc-present-simple-intro#0003`

```json
{
  "chunkId": "doc-present-simple-intro#0003",
  "documentId": "doc-present-simple-intro",
  "sequence": 3,
  "text": "## Third Person Singular (-s / -es)\n\nWith **he**, **she**, and **it**, add **-s** or **-es** to the verb:\n\n| Pronoun | Verb | Sentence |\n|---------|------|----------|\n| I | work | I work in São Paulo. |\n| She | works | She works in London. |\n| He | watches | He watches TV every night. |\n\n**Spelling rules:**\n1. Most verbs: add **-s** (work → works)\n2. Verbs ending in -ch, -sh, -s, -x, -z: add **-es** (watch → watches)\n3. Verbs ending in consonant + y: change y to **-ies** (study → studies)\n\n⚠️ **Erro comum (PT→EN):** Não omitir o -s em \"He work\" — em português não há marcação similar.",
  "metadata": {
    "conceptIds": ["present-simple-he-she", "present-simple-spelling"],
    "domain": "present-simple",
    "level": "A1",
    "difficulty": 0.32,
    "contentType": "example",
    "language": "en"
  },
  "tokenEstimate": 298
}
```

### 10.3 Chunk exercício — listening

**chunkId:** `doc-listening-greetings#0002`

```json
{
  "chunkId": "doc-listening-greetings#0002",
  "documentId": "doc-listening-greetings",
  "sequence": 2,
  "text": "## Listening Exercise: Greetings Dialog\n\n![audio](asset://audio/listening-dialog-01.mp3)\n\nListen to the dialog and answer:\n1. What time of day is it?\n2. Is this a formal or informal greeting?\n\n**Transcript:**\n- Tom: Good morning, Sarah!\n- Sarah: Good morning, Tom. How are you today?\n- Tom: I'm very well, thank you. And you?\n- Sarah: I'm fine, thanks.\n\n**Answer key:** 1) Morning 2) Formal (Good morning)",
  "metadata": {
    "conceptIds": ["listening-greetings", "greet-time-of-day"],
    "domain": "listening-basics",
    "level": "A1",
    "difficulty": 0.28,
    "contentType": "exercise",
    "language": "en",
    "hasAsset": true,
    "assetRefs": ["asset://audio/listening-dialog-01.mp3"]
  },
  "tokenEstimate": 210
}
```

### 10.4 Chunk vocabulário — travel A2

**chunkId:** `doc-travel-essentials#0005`

```json
{
  "chunkId": "doc-travel-essentials#0005",
  "documentId": "doc-travel-essentials",
  "sequence": 5,
  "text": "## At the Airport — Key Phrases\n\n| English | Português |\n|---------|----------|\n| boarding pass | cartão de embarque |\n| check-in counter | balcão de check-in |\n| departure gate | portão de embarque |\n| delayed flight | voo atrasado |\n| luggage / baggage | bagagem |\n\n**Useful sentences:**\n- *Where is gate 12?* — Onde fica o portão 12?\n- *My flight is delayed.* — Meu voo está atrasado.\n- *I'd like a window seat, please.* — Gostaria de um assento na janela, por favor.",
  "metadata": {
    "conceptIds": ["vocab-travel-airport", "speaking-travel"],
    "domain": "vocabulary-daily",
    "level": "A2",
    "difficulty": 0.38,
    "contentType": "reference",
    "language": "en"
  },
  "tokenEstimate": 265
}
```

---

## 11. Estratégia de Chunking

| Tipo documento | Estratégia | maxChunkTokens | overlapTokens |
|----------------|------------|----------------|---------------|
| MD explicativo | semantic (por heading ##) | 512 | 64 |
| MD vocabulário (tabelas) | heading | 384 | 32 |
| PDF (food-basics) | fixed + OCR cleanup | 512 | 64 |
| Listening (transcript) | semantic por dialog turn | 400 | 48 |
| Speaking prompts | um prompt por chunk | 256 | 0 |

---

## 12. Assets Multimédia

### Referência em Markdown

```markdown
![audio](asset://audio/greet-hello-informal.mp3)
![image](asset://images/greetings-flashcards/hello.png)
```

### Mapeamento conceito → assets

| conceptId | audio | images |
|-----------|-------|--------|
| greet-hello | greet-hello-informal.mp3, greet-hello-formal.mp3 | hello.png |
| listening-greetings | listening-dialog-01.mp3 | — |
| numbers-1-10 | numbers-pronunciation.mp3 | — |
| alphabet-basics | — | alphabet-chart.png |

---

## 13. Goals Templates

```json
{
  "goalTemplateId": "a1-greetings-goal",
  "title": "Dominar cumprimentos A1",
  "targetConceptIds": ["greet-hello", "greet-goodbye", "formal-greetings", "informal-greetings"],
  "targetMastery": 80,
  "estimatedDays": 7,
  "dailyMinutes": 20
}
```

---

## 14. Invariantes English Pack

| ID | Invariante |
|----|------------|
| INV-M10-EN-01 | Todos os conceitos level ∈ {Pre-A1, A1, A2} |
| INV-M10-EN-02 | `alphabet-basics` é único nó root |
| INV-M10-EN-03 | Nenhum conceito A2 sem pelo menos 1 pré-requisito A1 |
| INV-M10-EN-04 | Chunks listening referenciam asset de áudio quando `hasAsset: true` |
| INV-M10-EN-05 | Notas PT→EN presentes em chunks grammar difficulty ≥ 0.30 |

---

## 15. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M10-01-01 | manifest.json English 1.0.0 válido contra schema v1 |
| AC-M10-01-02 | curriculum.json contém exactamente 120 conceitos |
| AC-M10-01-03 | Grafo acíclico validado por content-engine |
| AC-M10-01-04 | 8 domínios com contagens conforme §5 |
| AC-M10-01-05 | ≥380 chunks indexados em embeddings/index.json |
| AC-M10-01-06 | Tabelas de progressão A1→A2 implementáveis no planner |
| AC-M10-01-07 | Sample chunks cobrem 4 contentTypes |
| AC-M10-01-08 | Assets áudio referenciados resolvem via asset:// |
| AC-M10-01-09 | rankingProfile vocabulary_heavy activo no RAG |
| AC-M10-01-10 | Pack total ≤ 30 MB bundled |

---

## 16. Referências

- [00_README.md](./00_README.md) — Schema comum e validação
- `docs/CogniLearnOS_Part6_Offline_RAG/08_Knowledge_Packs.md`
- `docs/CogniLearnOS_Part5_Learning_Engine/03_Knowledge_Graph.md`
- [M05 Learning Engine](../M05_Learning_Engine/00_README.md)
- [M06 Offline RAG](../M06_Offline_RAG/00_README.md)

---

*English Pack 1.0.0 — curriculum completo A1–A2, bundled no MVP CogniLearn.*
