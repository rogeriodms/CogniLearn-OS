# M13 — Segurança e Privacidade

> **Módulo:** `core/security/` + `packages/shared/src/infrastructure/{backup,export,encryption}/`  
> **Fase 2 · Engenharia implementável**  
> **Dependências:** M02 (SQLite Design), M11 (Testing)  
> **Consumidores:** M09 (UI Settings), M14 (Product — compliance), SDK

---

## 1. Objetivo e Escopo

O módulo **M13 Segurança** consolida todas as capacidades de **proteção de dados locais**, **portabilidade**, **backup/recuperação** e **privacidade by design** do CogniLearn OS. O princípio orientador é:

> **Offline-first implica que o dispositivo é o perímetro de segurança.** Não há servidor de confiança; o utilizador controla exportação, encriptação e eliminação.

### Dentro do escopo

| Capacidade | Documento | Versão alvo |
|------------|-----------|-------------|
| Encriptação at-rest (field-level + SQLCipher opt-in) | [01_Encryption.md](./01_Encryption.md) | v1.1–v1.2 |
| Backup e restore de dados locais | [02_Backup.md](./02_Backup.md) | v1.0 (plain) → v1.1 (encrypted) |
| Exportação GDPR / portabilidade | [03_Export.md](./03_Export.md) | v1.0 parcial → v1.1 completo |
| Privacidade e threat model STRIDE | [04_Privacy.md](./04_Privacy.md) | Contínuo |

### Fora do escopo

- Auth local (PIN/biometria) → M02 + Part 1 RF-002
- Security tests CI → M11 `04_Security_Tests.md`
- Sync cloud E2E → Fase 6 (RF-011), referenciado em M14
- Assinatura de Knowledge Packs → M10 + M14 Marketplace

---

## 2. Contexto (Fase 1 → Fase 2)

| Fase 1 | Fase 2 | Evolução |
|--------|--------|----------|
| Part 8 `08_Encryption.md` | `01_Encryption.md` | Contratos TS, migração, AC numerados |
| Part 8 `07_Backup.md` | `02_Backup.md` | Encriptação de backup, safety flows |
| Part 9 `08_Privacy.md` | `04_Privacy.md` | STRIDE completo, matriz de risco |
| Part 1 NFR-SEC-* | Todos | Rastreabilidade AC ↔ NFR |
| — | `03_Export.md` | Novo: bundles unificados de export |

### Roadmap de segurança vs MVP

| Release | Encriptação DB | Backup encriptado | Export completo |
|---------|----------------|-------------------|-----------------|
| **v1.0 MVP** | ❌ Plaintext SQLite | ❌ ZIP plain | ✅ JSON parcial |
| **v1.1** | ✅ Field-level (`twin`, `memories`) | ✅ Password AES-256-GCM | ✅ Bundle GDPR |
| **v1.2** | ✅ SQLCipher opt-in | ✅ Default encrypted | ✅ PDF + CSV |
| **v2.0** | ✅ SQLCipher default | ✅ + sync E2E opt-in | ✅ Audit log export |

Alinhado com [Part 8 — Encriptação](../../CogniLearnOS_Part8_Data_Layer/08_Encryption.md): MVP **não** encripta a base; dados pedagógicos sem PII financeira.

---

## 3. Arquitetura do Módulo

```mermaid
flowchart TB
    subgraph UI["M09 Settings"]
        SCR018[SCR-018 Segurança]
        SCR019[SCR-019 Backup/Export]
        SCR020[SCR-020 Privacidade]
    end

    subgraph SecurityCore["core/security"]
        KM[KeyManager]
        FE[FieldEncryptor]
        SC[SqlCipherAdapter]
        TM[ThreatModelService]
    end

    subgraph Infra["packages/shared/infrastructure"]
        BS[BackupService]
        ES[ExportService]
        DS[DataDeletionService]
    end

    subgraph Storage
        SS[(SecureStore / Keystore)]
        DB[(SQLite / SQLCipher)]
        FS[FileSystem backups]
    end

    SCR018 --> KM
    SCR018 --> SC
    SCR019 --> BS
    SCR019 --> ES
    SCR020 --> ES
    SCR020 --> DS

    KM --> SS
    FE --> KM
    SC --> KM
    SC --> DB
    FE --> DB
    BS --> FS
    ES --> FS
    DS --> DB
    TM -.->|auditoria| SecurityCore
```

---

## 4. Contratos Principais

```typescript
// core/security/index.ts
export interface SecurityModulePort {
  readonly keyManager: IKeyManager;
  readonly fieldEncryptor: IFieldEncryptor;
  readonly sqlCipher: ISqlCipherAdapter;
  readonly backup: IBackupService;
  readonly export: IExportService;
  readonly deletion: IDataDeletionService;
}

export interface SecurityModuleConfig {
  encryptionMode: 'none' | 'field' | 'full';
  backupEncryptionDefault: boolean;
  exportFormats: ExportFormat[];
  privacySettings: AnalyticsPrivacySettings;
}

export type ExportFormat = 'json' | 'csv' | 'pdf' | 'ckp-manifest';

export interface SecurityAuditEntry {
  action: SecurityAction;
  timestamp: Date;
  learnerId: string;
  success: boolean;
  metadata?: Record<string, string>;
}

export type SecurityAction =
  | 'encryption_enabled'
  | 'encryption_migrated'
  | 'backup_created'
  | 'backup_restored'
  | 'export_completed'
  | 'data_deleted'
  | 'privacy_settings_changed';
```

---

## 5. NFRs Rastreados

| NFR | Descrição | Documento | AC principal |
|-----|-----------|-----------|--------------|
| NFR-SEC-001 | Zero inferência externa | 04_Privacy | AC-M13-04-01 |
| NFR-SEC-002 | Dados encriptados at-rest (pós-v1.1) | 01_Encryption | AC-M13-01-05 |
| NFR-SEC-003 | Export e eliminação completos | 03_Export | AC-M13-03-04 |
| NFR-SEC-004 | Zero telemetria default | 04_Privacy | AC-M13-04-02 |
| NFR-DATA-003 | Backup/recuperação | 02_Backup | AC-M13-02-03 |
| NFR-OFF-001 | Operações offline | Todos | AC-M13-00-02 |

---

## 6. Mapa de Documentos

| # | Documento | Linhas alvo | Público |
|---|-----------|-------------|---------|
| 00 | README (este) | Índice + arquitetura | Todos |
| 01 | Encriptação | Implementação SQLCipher + field | Backend |
| 02 | Backup | ZIP, restore, safety | Backend + QA |
| 03 | Export | Bundles GDPR, formatos | Backend + Legal |
| 04 | Privacidade | STRIDE, políticas | Product + Security |

---

## 7. Ordem de Implementação

```mermaid
graph LR
    A[v1.0 Backup plain] --> B[v1.0 Export JSON]
    B --> C[v1.1 Field encryption]
    C --> D[v1.1 Backup encrypted]
    D --> E[v1.2 SQLCipher opt-in]
    E --> F[v2.0 Sync E2E]
```

1. **Sprint S-SEC-01:** `BackupService` + UI SCR-019 (MVP)
2. **Sprint S-SEC-02:** `ExportService` JSON + purge (MVP)
3. **Sprint S-SEC-03:** `FieldEncryptor` + migração legacy (v1.1)
4. **Sprint S-SEC-04:** Backup encriptado + STRIDE review (v1.1)
5. **Sprint S-SEC-05:** SQLCipher opt-in + benchmarks (v1.2)

---

## 8. Invariantes de Segurança

| ID | Invariante |
|----|------------|
| INV-SEC-01 | Chaves de encriptação **nunca** em MMKV, AsyncStorage ou logs |
| INV-SEC-02 | Export **nunca** envia automaticamente para rede |
| INV-SEC-03 | Restore **sempre** cria safety copy antes de substituir DB |
| INV-SEC-04 | Eliminação de dados é **irreversível** sem backup prévio |
| INV-SEC-05 | Release build **não** inclui SDKs de analytics de terceiros |
| INV-SEC-06 | Plaintext legacy legível após upgrade field-level (backward compat) |

---

## 9. Critérios de Aceite do Módulo

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M13-00-01 | `SecurityModulePort` exportado via `core/security` | Integration test |
| AC-M13-00-02 | Backup + export funcionam em airplane mode | E2E offline |
| AC-M13-00-03 | Todos os NFR-SEC-* têm AC filho mapeado | Doc audit |
| AC-M13-00-04 | STRIDE documentado com mitigação por ameaça | Review checklist |
| AC-M13-00-05 | UI Settings liga aos 3 serviços sem duplicar lógica | E2E |

---

## 10. Integração com UI (M09)

| Ecrã | Acções | Serviço |
|------|--------|---------|
| SCR-018 Segurança | Toggle SQLCipher, status encriptação | `SqlCipherAdapter` |
| SCR-019 Backup | Criar/restaurar backup | `BackupService` |
| SCR-019 Export | Exportar dados, partilhar | `ExportService` |
| SCR-020 Privacidade | Texto legal, purge, retenção | `DataDeletionService` |

---

## 11. Referências

- Fase 1 Encriptação: [Part 8 — 08_Encryption.md](../../CogniLearnOS_Part8_Data_Layer/08_Encryption.md)
- Fase 1 Backup: [Part 8 — 07_Backup.md](../../CogniLearnOS_Part8_Data_Layer/07_Backup.md)
- Fase 1 Privacidade Analytics: [Part 9 — 08_Privacy.md](../../CogniLearnOS_Part9_Analytics_Engine/08_Privacy.md)
- Security Tests: [M11 Testing](../M11_Testing/00_README.md)
- Product roadmap: [M14 Product](../M14_Product/01_Roadmap.md)

---

## 12. Matriz NFR-SEC → Documentos

| NFR | Descrição | Documento | AC filho |
|-----|-----------|-----------|----------|
| NFR-SEC-001 | Zero telemetria obrigatória | 04_Privacy.md | AC-M13-04-01 |
| NFR-SEC-002 | Dados em repouso protegidos | 01_Encryption.md | AC-M13-01-05 |
| NFR-SEC-003 | Auth local segura | M09 SCR-004 | AC-RF002-02 |
| NFR-SEC-004 | Inferência sem rede | 04_Privacy.md | AC-M13-04-08 |
| NFR-SEC-005 | Export controlado pelo utilizador | 03_Export.md | AC-M13-03-04 |
| NFR-SEC-006 | Backup recuperável | 02_Backup.md | AC-M13-02-06 |
| NFR-SEC-007 | Eliminação completa | 03_Export.md | AC-M13-03-07 |
| NFR-SEC-008 | Integridade de packs | M10 validator | AC-M10-00-08 |

---

## 13. Modelo de Ameaças — Resumo Executivo

| Categoria | Risco MVP | Mitigação principal |
|-----------|-----------|---------------------|
| Dispositivo perdido | Alto | PIN + timeout lock |
| Backup não encriptado | Médio | Aviso UI; v1.1 password |
| Pack malicioso | Médio | Validator + checksums |
| Exfiltração via share sheet | Baixo | User-initiated only |
| Jailbreak/root | Médio | Best-effort; sem secrets cloud |
| LLM prompt injection | Baixo | Context sandbox RAG |

Detalhe STRIDE: [04_Privacy.md](./04_Privacy.md)

---

## 14. Dados Sensíveis por Classificação

| Classificação | Exemplos | Protecção MVP | Protecção v1.1 |
|---------------|----------|---------------|----------------|
| P0 Crítico | PIN hash, chaves AES | PBKDF2 + Keychain | + SQLCipher |
| P1 Pessoal | Nome, metas, mastery | SQLite plain | Field-level AES |
| P2 Pedagógico | Tentativas, erros | SQLite plain | Field-level |
| P3 Técnico | Logs debug | Rotação 7 dias | Redacção PII |
| P4 Público | Conteúdo pack | Read-only assets | — |

---

## 15. Fluxo de Purge Completo (GDPR-like)

```mermaid
flowchart TD
    A[Utilizador: Eliminar todos os dados] --> B[Modal confirmação dupla]
    B --> C[Export opcional sugerido]
    C --> D[Backup safety automático]
    D --> E[Stop LLM + unload model]
    E --> F[DELETE SQLite tables]
    F --> G[Clear MMKV]
    G --> H[Remove model files]
    H --> I[Remove imported packs]
    I --> J[Reset app state → Onboarding]
```

**Tempo máximo:** 30 segundos em dispositivo médio.

---

## 16. Auditoria e Compliance

| Requisito | Estado MVP | Evidência |
|-----------|------------|-----------|
| LGPD — direito ao apagamento | ✅ Export + purge | 03_Export.md |
| LGPD — portabilidade | ✅ JSON export | 03_Export.md |
| COPPA (menores) | ⚠️ Fora escopo MVP | Age gate futuro |
| App Store Privacy Labels | ✅ No tracking | 04_Privacy.md |
| Google Play Data Safety | ✅ No collection | 04_Privacy.md |

---

## 17. Testes de Segurança (M11 cross-ref)

| Test ID | Descrição | Tipo |
|---------|-----------|------|
| SEC-001 | Zero HTTP durante sessão offline | E2E + network monitor |
| SEC-002 | PIN nunca em plain text | Unit + integration |
| SEC-003 | Purge remove twin + memories | Integration |
| SEC-VAL-01 | Pack inválido rejeitado | Unit |
| SEC-BKP-01 | Restore não corrompe DB | Integration |
| SEC-EXP-01 | Export não auto-upload | E2E |

---

## 18. Decisões de Segurança (ADR resumo)

| ADR | Decisão | Razão |
|-----|---------|-------|
| SEC-ADR-01 | MVP SQLite plain | Velocidade; field-level v1.1 |
| SEC-ADR-02 | PIN local only | Offline-first |
| SEC-ADR-03 | Backup user-initiated | Sem cloud default |
| SEC-ADR-04 | No certificate pinning | Sem API remota MVP |
| SEC-ADR-05 | Pack signing Fase 7 | Marketplace timeline |

---

## 19. FAQ Segurança (suporte)

**P: Os meus dados vão para a cloud?**  
R: Não por defeito. Tudo fica no dispositivo.

**P: O modelo OpenAI/OpenRouter é usado?**  
R: Não. Apenas Qwen3 local via llama.cpp.

**P: Posso encriptar a base de dados?**  
R: A partir da v1.1, SQLCipher opt-in em Definições → Segurança.

**P: O backup na cloud é seguro?**  
R: O utilizador escolhe onde guardar (iCloud Drive, Google Drive). Recomendamos backup com password na v1.1.

---

## 20. Glossário Segurança

| Termo | Definição |
|-------|-----------|
| **Field-level encryption** | AES-256-GCM por coluna sensível |
| **SQLCipher** | SQLite com encriptação full-database |
| **Safety backup** | Cópia automática antes de restore |
| **Purge** | Eliminação irreversível de todos os dados locais |
| **STRIDE** | Spoofing, Tampering, Repudiation, Info disclosure, DoS, Elevation |

---

## 21. Roadmap de Segurança por Versão

| Versão | Features segurança | Prioridade |
|--------|-------------------|------------|
| v0.1.0 MVP | PIN, backup plain, export GDPR | P0 |
| v0.2.0 | Field-level encryption | P1 |
| v0.3.0 | Backup encriptado password | P1 |
| v1.0.0 | SQLCipher opt-in | P2 |
| v1.5.0 | Pack signing marketplace | P2 |
| v2.0.0 | Sync E2E encrypted | P3 |

---

## 22. Contacto e Escalação

| Tipo incidente | Contacto | SLA resposta |
|----------------|----------|--------------|
| Vulnerabilidade reportada | security@cognilearn.app | 72h |
| Pedido GDPR export | Suporte in-app | Imediato (automático) |
| Dúvida privacidade | FAQ + docs M13 | — |


