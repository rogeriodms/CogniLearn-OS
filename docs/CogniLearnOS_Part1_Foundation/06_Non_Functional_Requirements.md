# Requisitos Não Funcionais — CogniLearn OS

> Especificação de qualidade, performance, segurança, usabilidade e operabilidade do CogniLearn OS MVP.

---

## Visão Geral

| Categoria | Prefixo | Qtd MVP | Prioridade |
|-----------|---------|---------|------------|
| Offline & Disponibilidade | NFR-OFF | 3 | P0 |
| Segurança & Privacidade | NFR-SEC | 5 | P0 |
| Performance & IA | NFR-PERF / NFR-AI | 6 | P0 |
| Memória & Dados | NFR-MEM / NFR-DATA | 4 | P0 |
| Usabilidade | NFR-UX | 4 | P0 |
| Operabilidade | NFR-OPS | 3 | P1 |
| Compatibilidade | NFR-COMPAT | 3 | P0 |
| Acessibilidade | NFR-A11Y | 3 | P1 |

---

## NFR-OFF — Offline & Disponibilidade

### NFR-OFF-001 — Funcionalidade Core Offline

| Atributo | Valor |
|----------|-------|
| **Descrição** | 100% das funcionalidades P0 operam sem conectividade após setup inicial |
| **Prioridade** | P0 |
| **Métrica** | % features P0 disponíveis em airplane mode = 100% |
| **Verificação** | E2E test em modo avião |
| **AC** | AC-OFF-001 |

**Funcionalidades que DEVEM funcionar offline:**
- Autenticação local
- Sessões de aprendizado completas (lição + exercícios + reflection)
- Geração de exercícios via LLM local
- RAG e retrieval de Knowledge Pack
- Actualização de Mastery Score e Digital Twin
- Dashboard analytics
- Importação de Knowledge Pack de ficheiro local

---

### NFR-OFF-002 — Setup Inicial com Rede Opcional

| Atributo | Valor |
|----------|-------|
| **Descrição** | Setup inicial (download de modelo, se não embarcado) é a única operação que pode requerer rede |
| **Prioridade** | P0 |
| **Métrica** | Após setup, zero dependência de rede |
| **Verificação** | Integration test pós-setup |

**Nota:** Se modelo GGUF embarcado no bundle, setup é 100% offline desde o primeiro arranque.

---

### NFR-OFF-003 — Degradação Graceful

| Atributo | Valor |
|----------|-------|
| **Descrição** | Falhas de componentes individuais não crasham a aplicação |
| **Prioridade** | P0 |
| **Métrica** | Crash-free rate ≥ 99% |
| **Verificação** | E2E + stress test |

**Cenários de degradação:**
| Cenário | Comportamento esperado |
|---------|----------------------|
| Modelo LLM não carregado | Mensagem "IA a inicializar" + retry |
| Pack corrompido | Rejeitar import com mensagem clara |
| SQLite locked | Retry com backoff, não crash |
| Memória insuficiente | Reduzir context window, avisar utilizador |

---

## NFR-SEC — Segurança & Privacidade

### NFR-SEC-001 — Zero Inferência Externa

| Atributo | Valor |
|----------|-------|
| **Descrição** | Nenhuma chamada HTTP/WebSocket para APIs de inferência LLM ou embeddings |
| **Prioridade** | P0 |
| **Métrica** | 0 requests de inferência a domínios externos em sessão normal |
| **Verificação** | Network monitor em E2E e security test |
| **AC** | AC-SEC-001 |

---

### NFR-SEC-002 — Encriptação At-Rest

| Atributo | Valor |
|----------|-------|
| **Descrição** | Dados sensíveis encriptados em repouso no dispositivo |
| **Prioridade** | P0 |
| **Métrica** | SQLite DB + ficheiros de perfil encriptados com AES-256 |
| **Verificação** | Security audit + file inspection |

**Dados encriptados:**
- Base de dados SQLite (SQLCipher ou equivalente)
- Exportações de perfil
- Credenciais de auth (hash, não encriptação reversível)

---

### NFR-SEC-003 — Soberania de Dados

| Atributo | Valor |
|----------|-------|
| **Descrição** | Utilizador pode exportar e eliminar todos os seus dados |
| **Prioridade** | P0 |
| **Métrica** | Export completo em < 10s; eliminação com wipe verificável |
| **Verificação** | Integration test |
| **AC** | AC-SEC-003 |

---

### NFR-SEC-004 — Sem Telemetria Obrigatória

| Atributo | Valor |
|----------|-------|
| **Descrição** | Nenhum dado de utilização enviado sem consentimento explícito |
| **Prioridade** | P0 |
| **Métrica** | 0 bytes de telemetria em release build default |
| **Verificação** | Network monitor em release build |

---

### NFR-SEC-005 — Validação de Input

| Atributo | Valor |
|----------|-------|
| **Descrição** | Todo input do utilizador e ficheiros importados são validados |
| **Prioridade** | P0 |
| **Métrica** | Zero vulnerabilidades de injection em audit |
| **Verificação** | Security test + fuzzing de Knowledge Pack import |

---

## NFR-PERF — Performance

### NFR-PERF-001 — Hardware Mínimo

| Atributo | Valor |
|----------|-------|
| **Descrição** | App funcional em hardware consumer acessível |
| **Prioridade** | P0 |
| **Métrica** | Ver tabela abaixo |
| **Verificação** | Benchmark em dispositivo de referência |

| Recurso | Mínimo | Recomendado |
|---------|--------|-------------|
| RAM | 4 GB | 6 GB |
| Storage | 2 GB livres | 4 GB |
| CPU | ARM64 / x64 4 cores | 8 cores |
| GPU | Não requerida | Acelera inferência |

---

### NFR-PERF-002 — Tempo de Arranque

| Atributo | Valor |
|----------|-------|
| **Descrição** | App utilizável rapidamente após abertura |
| **Prioridade** | P0 |
| **Métrica** | Cold start < 5s; warm start < 2s |
| **Verificação** | Performance benchmark |

---

### NFR-PERF-003 — Latência de UI

| Atributo | Valor |
|----------|-------|
| **Descrição** | Interface responsiva durante operações |
| **Prioridade** | P0 |
| **Métrica** | UI interactions < 100ms; screen transitions < 300ms |
| **Verificação** | Performance profiling |

---

### NFR-PERF-004 — Tamanho do Bundle

| Atributo | Valor |
|----------|-------|
| **Descrição** | Tamanho de instalação razoável para mobile |
| **Prioridade** | P1 |
| **Métrica** | APK/IPA < 500 MB (incluindo modelo quantizado) |
| **Verificação** | Build artifact measurement |

---

## NFR-AI — Performance de IA

### NFR-AI-001 — Latência de Inferência LLM

| Atributo | Valor |
|----------|-------|
| **Descrição** | Respostas do LLM em tempo aceitável para tutoria |
| **Prioridade** | P0 |
| **Métrica** | Ver tabela |
| **Verificação** | Benchmark automatizado |

| Operação | P50 | P95 | P99 |
|----------|-----|-----|-----|
| Explicação (256 tokens) | 3s | 8s | 15s |
| Avaliação de exercício | 2s | 5s | 10s |
| Reflection pós-sessão | 5s | 12s | 20s |
| Geração de plano | 3s | 8s | 15s |

*Medido em CPU mid-range (Snapdragon 7 series / Apple A14)*

---

### NFR-AI-002 — Latência de Embeddings

| Atributo | Valor |
|----------|-------|
| **Descrição** | Geração de embeddings para RAG em tempo aceitável |
| **Prioridade** | P0 |
| **Métrica** | < 500ms para query de retrieval; < 2min para indexação de pack MVP |
| **Verificação** | Benchmark |

---

### NFR-AI-003 — Gestão de Memória do Modelo

| Atributo | Valor |
|----------|-------|
| **Descrição** | Modelo LLM não causa OOM em hardware mínimo |
| **Prioridade** | P0 |
| **Métrica** | Pico de RAM do modelo < 3 GB (Q4_K_M) |
| **Verificação** | Memory profiling |

---

## NFR-MEM — Memória Cognitiva

### NFR-MEM-001 — Consistência do Twin

| Atributo | Valor |
|----------|-------|
| **Descrição** | Digital Twin reflecte estado real após cada sessão |
| **Prioridade** | P0 |
| **Métrica** | 100% das sessões completadas actualizam Twin |
| **Verificação** | Integration test sessão → Twin |
| **AC** | AC-MEM-001 |

---

### NFR-MEM-002 — Persistência de Memórias

| Atributo | Valor |
|----------|-------|
| **Descrição** | Todas as 7 tipos de memória persistem em SQLite |
| **Prioridade** | P0 |
| **Métrica** | Zero perda de memória após reinício |
| **Verificação** | Integration test com restart |

**Tipos de memória:**
1. Episódica (sessões)
2. Semântica (conceitos aprendidos)
3. Procedural (como o utilizador aprende)
4. Preferências (configurações inferidas)
5. Metas (objectivos activos)
6. Erros (padrões de erro)
7. Revisões (schedule de spaced repetition)

---

## NFR-DATA — Dados

### NFR-DATA-001 — Integridade SQLite

| Atributo | Valor |
|----------|-------|
| **Descrição** | Base de dados resistente a corrupção e crashes |
| **Prioridade** | P0 |
| **Métrica** | WAL mode; recovery automático após crash |
| **Verificação** | Chaos test (kill durante write) |

---

### NFR-DATA-002 — Migrations Versionadas

| Atributo | Valor |
|----------|-------|
| **Descrição** | Schema evolve via Drizzle migrations reversíveis |
| **Prioridade** | P0 |
| **Métrica** | Toda alteração de schema tem migration up + down |
| **Verificação** | CI migration test |

---

## NFR-UX — Usabilidade

### NFR-UX-001 — Time to First Lesson

| Atributo | Valor |
|----------|-------|
| **Descrição** | Utilizador chega à primeira lição rapidamente |
| **Prioridade** | P0 |
| **Métrica** | < 10 minutos desde instalação até primeira lição |
| **Verificação** | E2E test de onboarding |
| **AC** | AC-UX-001 |

---

### NFR-UX-002 — Onboarding

| Atributo | Valor |
|----------|-------|
| **Descrição** | Onboarding em passos mínimos e claros |
| **Prioridade** | P0 |
| **Métrica** | ≤ 5 ecrãs até dashboard |
| **Verificação** | UX review + E2E |

**Fluxo:**
1. Boas-vindas + valor proposition
2. Criar perfil (nome + meta)
3. Configurar auth (PIN/biometria)
4. (Opcional) Download de modelo se não embarcado
5. Dashboard com pack English pré-instalado

---

### NFR-UX-003 — Feedback Visual

| Atributo | Valor |
|----------|-------|
| **Descrição** | Utilizador sempre sabe o que o sistema está a fazer |
| **Prioridade** | P0 |
| **Métrica** | Loading states para toda operação > 500ms |
| **Verificação** | UX audit |

---

### NFR-UX-004 — Tratamento de Erros

| Atributo | Valor |
|----------|-------|
| **Descrição** | Erros apresentados em linguagem humana com acção sugerida |
| **Prioridade** | P0 |
| **Métrica** | Zero stack traces visíveis ao utilizador |
| **Verificação** | Error scenario E2E tests |

---

## NFR-OPS — Operabilidade

### NFR-OPS-001 — Logging Local

| Atributo | Valor |
|----------|-------|
| **Descrição** | Logs estruturados para diagnóstico |
| **Prioridade** | P1 |
| **Métrica** | JSON logs rotativos, max 50 MB |
| **Verificação** | Log inspection test |

---

### NFR-OPS-002 — Versionamento Semver

| Atributo | Valor |
|----------|-------|
| **Descrição** | App e Knowledge Packs seguem semver |
| **Prioridade** | P1 |
| **Métrica** | MAJOR.MINOR.PATCH em app e manifest de pack |
| **Verificação** | Build verification |

---

### NFR-OPS-003 — Backup Local

| Atributo | Valor |
|----------|-------|
| **Descrição** | Utilizador pode criar backup local dos dados |
| **Prioridade** | P1 |
| **Métrica** | Backup/restore funcional em < 30s |
| **Verificação** | Integration test |

---

## NFR-COMPAT — Compatibilidade

### NFR-COMPAT-001 — Plataformas MVP

| Atributo | Valor |
|----------|-------|
| **Descrição** | Suporte a plataformas mobile principais |
| **Prioridade** | P0 |
| **Métrica** | Android 10+ (API 29); iOS 15+ |
| **Verificação** | CI matrix build |

---

### NFR-COMPAT-002 — Knowledge Pack Schema

| Atributo | Valor |
|----------|-------|
| **Descrição** | Packs seguem schema versionado |
| **Prioridade** | P0 |
| **Métrica** | Schema v1.0 documentado; validação na importação |
| **Verificação** | Schema validation test |

---

### NFR-COMPAT-003 — Forward Compatibility

| Atributo | Valor |
|----------|-------|
| **Descrição** | App v(N+1) importa packs v(N) sem migração manual |
| **Prioridade** | P1 |
| **Métrica** | Migration automática de pack schema |
| **Verificação** | Compatibility test |

---

## NFR-A11Y — Acessibilidade

### NFR-A11Y-001 — Screen Reader

| Atributo | Valor |
|----------|-------|
| **Descrição** | Componentes principais acessíveis via screen reader |
| **Prioridade** | P1 |
| **Métrica** | TalkBack/VoiceOver funcional em Dashboard e Sessão |
| **Verificação** | A11y audit |

---

### NFR-A11Y-002 — Contraste e Tamanho

| Atributo | Valor |
|----------|-------|
| **Descrição** | Contraste WCAG AA; texto escalável |
| **Prioridade** | P1 |
| **Métrica** | Ratio ≥ 4.5:1; suporte a system font size |
| **Verificação** | A11y audit |

---

### NFR-A11Y-003 — Navegação por Teclado

| Atributo | Valor |
|----------|-------|
| **Descrição** | Navegação funcional sem touch (futuro desktop) |
| **Prioridade** | P2 |
| **Métrica** | Tab order lógico em todos os ecrãs |
| **Verificação** | Manual test (fase desktop) |

---

## Matriz de NFR vs RF

| NFR | RF-001 | RF-002 | RF-003 | RF-004 | RF-005 | RF-006 | RF-007 | RF-008 | RF-009 | RF-010 |
|-----|--------|--------|--------|--------|--------|--------|--------|--------|--------|--------|
| NFR-OFF-001 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| NFR-SEC-001 | — | ✅ | ✅ | ✅ | — | ✅ | — | — | ✅ | — |
| NFR-SEC-002 | ✅ | ✅ | — | — | — | — | ✅ | ✅ | ✅ | — |
| NFR-PERF-001 | — | — | ✅ | ✅ | — | ✅ | — | — | — | ✅ |
| NFR-AI-001 | — | — | ✅ | — | ✅ | ✅ | — | — | — | — |
| NFR-MEM-001 | — | — | — | — | ✅ | — | ✅ | ✅ | — | — |
| NFR-UX-001 | ✅ | ✅ | — | — | — | — | — | — | ✅ | ✅ |

---

## Referências

- Requisitos funcionais: [05_Functional_Requirements.md](./05_Functional_Requirements.md)
- Princípios: [04_Principles.md](./04_Principles.md)
- Performance benchmarks: [Part 10 — Performance](../CogniLearnOS_Part10_Quality_Testing/06_Performance.md)
- Security tests: [Part 10 — Security Tests](../CogniLearnOS_Part10_Quality_Testing/07_Security_Tests.md)
