# M13 — Privacidade e Threat Model (STRIDE)

> **Documento:** `04_Privacy.md`  
> **Implementação:** políticas + `core/security/` + analytics privacy settings  
> **Alinhamento:** [Part 9 — 08_Privacy.md](../../CogniLearnOS_Part9_Analytics_Engine/08_Privacy.md)

---

## 1. Objetivo e Escopo

Estabelecer o **modelo de ameaças STRIDE** do CogniLearn OS, políticas de privacidade by design, compromissos verificáveis e ligação aos controlos implementados nos documentos M13-01 a M13-03.

### Princípio Fundamental

> **Os dados de aprendizagem pertencem ao utilizador.** Analytics existe para servir o aprendiz, não para monetizar atenção ou alimentar servidores de terceiros.

---

## 2. Compromissos Verificáveis (MVP)

| Compromisso | NFR | Verificação | AC |
|-------------|-----|-------------|-----|
| Zero telemetria em release default | NFR-SEC-004 | Network monitor E2E | AC-M13-04-02 |
| Zero inferência externa | NFR-SEC-001 | Security test suite | AC-M13-04-01 |
| Dados encriptados at-rest (v1.1+) | NFR-SEC-002 | File inspection | AC-M13-01-05 |
| Export e eliminação completos | NFR-SEC-003 | Integration test | AC-M13-03-04 |
| Analytics 100% offline | NFR-OFF-001 | Airplane mode E2E | AC-M13-04-03 |

---

## 3. O Que NÃO Fazemos

| Prática | Status |
|---------|--------|
| Firebase Analytics / Google Analytics | ❌ Proibido |
| Crash reporting automático (Sentry, etc.) | ❌ Apenas opt-in futuro |
| A/B testing remoto | ❌ |
| Fingerprinting de dispositivo | ❌ |
| Envio de eventos para backend próprio | ❌ MVP |
| Venda ou partilha de dados | ❌ |
| Tracking de publicidade | ❌ |
| LLM cloud por defeito | ❌ |

---

## 4. O Que Fazemos (Localmente)

| Operação | Localização | Encriptado (v1.1+) |
|----------|-------------|-------------------|
| Persistir eventos analytics | SQLite | ✅ field/SQLCipher |
| Calcular KPIs | CPU dispositivo | — |
| Renderizar dashboard | Memória app | — |
| Export JSON/PDF | Filesystem utilizador | ✅ opcional |
| Inferência LLM | CPU/GPU local | — |
| Logs debug | Apenas dev builds | — |

---

## 5. Threat Model STRIDE

STRIDE categoriza ameaças por tipo. Cada entrada mapeia **componente**, **ameaça**, **impacto**, **mitigação** e **residual risk**.

### 5.1 Diagrama de Confiança

```mermaid
flowchart TB
    subgraph Trusted["Zona de Confiança — Dispositivo"]
        APP[CogniLearn App]
        LLM[LLM Local]
        DB[(SQLite)]
        FS[Filesystem]
        SS[SecureStore]
    end

    subgraph Untrusted["Zona Não Confiável"]
        NET[Internet]
        CLOUD[iCloud / Google Drive]
        ATT[Atacante físico]
        MAL[App maliciosa sandbox]
    end

    USER[Utilizador] --> APP
    APP --> DB
    APP --> LLM
    APP --> FS
    APP --> SS
    APP -.->|bloqueado MVP| NET
    FS -.->|backup utilizador| CLOUD
    ATT -.->|acesso físico| DB
    MAL -.->|sandbox limit| APP
```

**Fronteira de confiança:** processo da app + SecureStore. Tudo fora (rede, cloud backup OS, atacante com unlock) é não confiável.

---

### 5.2 Matriz STRIDE Completa

#### S — Spoofing (Falsificação de Identidade)

| ID | Ameaça | Componente | Impacto | Mitigação | Doc | Residual |
|----|--------|------------|---------|-----------|-----|----------|
| S-01 | Impersonação de learner na app | Auth local | Alto | PIN + biometria (RF-002) | Part 1 | Baixo |
| S-02 | Pack .ckp falsificado como oficial | Pack import | Médio | Pack signing v1.7 (Fase 7) | M14 | Médio até F7 |
| S-03 | Restore de backup de outro dispositivo | BackupService | Médio | manifest.learnerId + confirmação UI | 02_Backup | Baixo |

#### T — Tampering (Adulteração)

| ID | Ameaça | Componente | Impacto | Mitigação | Doc | Residual |
|----|--------|------------|---------|-----------|-----|----------|
| T-01 | Alteração de cognilearn.db offline | SQLite | Alto | SQLCipher opt-in; integrity_check | 01_Encryption | Médio sem opt-in |
| T-02 | Backup ZIP modificado | BackupService | Alto | checksums.sha256 | 02_Backup | Baixo |
| T-03 | Downgrade schema malicioso | Migrations | Alto | schemaVersion check no restore | 02_Backup | Baixo |
| T-04 | Man-in-the-middle em download modelo | Setup CDN | Médio | HTTPS + hash verify | M12 DevOps | Baixo |

#### R — Repudiation (Repúdio)

| ID | Ameaça | Componente | Impacto | Mitigação | Doc | Residual |
|----|--------|------------|---------|-----------|-----|----------|
| R-01 | Utilizador nega ter exportado dados | Export | Baixo | Audit log local opt-in v2.0 | 03_Export | Aceitável |
| R-02 | Negar consentimento sync futuro | Cloud sync | Médio | Consentimento explícito + timestamp | M14 | N/A MVP |

#### I — Information Disclosure (Divulgação)

| ID | Ameaça | Componente | Impacto | Mitigação | Doc | Residual |
|----|--------|------------|---------|-----------|-----|----------|
| I-01 | DB plain em dispositivo roubado | SQLite | Alto | SQLCipher opt-in; field-level v1.1 | 01_Encryption | Médio MVP |
| I-02 | Backup cloud OS expõe dados | iCloud/Drive | Alto | Backup encriptado password; aviso UI | 02_Backup | Depende user |
| I-03 | Export partilhado acidentalmente | ExportService | Médio | Confirmação antes share | 03_Export | Médio |
| I-04 | Logs dev com PII | Logging | Médio | PII scrubber; release sem debug logs | M11 | Baixo |
| I-05 | Analytics events com free text | Analytics | Alto | Schema audit; só outcome/score | Part 9 | Baixo |
| I-06 | queryHash reversível | Analytics | Baixo | Salt por instalação | Part 9 | Baixo |
| I-07 | Twin exposto via root | SQLite | Alto | Field encryption; aviso jailbreak | 01_Encryption | Alto em root |
| I-08 | Screenshot de dashboard | UI | Baixo | Fora de scope — dados visíveis ao user | — | Aceitável |

#### D — Denial of Service (Negação de Serviço)

| ID | Ameaça | Componente | Impacto | Mitigação | Doc | Residual |
|----|--------|------------|---------|-----------|-----|----------|
| D-01 | DB corrupta pós-crash | SQLite | Alto | WAL + safety backup + integrity_check | 02_Backup | Baixo |
| D-02 | Disco cheio durante backup | BackupService | Médio | estimateSize; cleanup temp | 02_Backup | Baixo |
| D-03 | OOM durante inferência LLM | AI Runtime | Médio | Queue + memory limits | M07 | Médio |
| D-04 | Migration interrompida | Migrations | Alto | Safety backup pré-migration | 02_Backup | Baixo |

#### E — Elevation of Privilege (Elevação de Privilégio)

| ID | Ameaça | Componente | Impacto | Mitigação | Doc | Residual |
|----|--------|------------|---------|-----------|-----|----------|
| E-01 | App maliciosa lê DB via backup API | OS sandbox | Médio | Sandbox; DB em app private dir | — | Baixo |
| E-02 | Root extrai SecureStore keys | KeyManager | Alto | Hardware keystore; best-effort | 01_Encryption | Alto em root |
| E-03 | Injeção SQL via input LLM | Repositories | Alto | Drizzle parameterized queries | M02 | Baixo |

---

## 6. Priorização de Riscos

```mermaid
quadrantChart
    title Matriz Impacto x Probabilidade (MVP)
    x-axis Baixa Probabilidade --> Alta Probabilidade
    y-axis Baixo Impacto --> Alto Impacto
    quadrant-1 Mitigar antes v1.1
    quadrant-2 Monitorizar
    quadrant-3 Aceitar
    quadrant-4 Mitigar no MVP
    I-01 DB plain roubo: [0.6, 0.85]
    I-02 Backup cloud: [0.7, 0.8]
    I-07 Root twin: [0.4, 0.75]
    T-01 Tamper DB: [0.3, 0.7]
    D-01 DB corrupt: [0.5, 0.8]
    S-02 Pack falso: [0.2, 0.5]
```

**Top 5 mitigações v1.1:**
1. Field-level encryption (I-01, I-07 parcial)
2. Backup encriptado + aviso cloud (I-02)
3. Confirmação export share (I-03)
4. Safety backup migrations (D-01, D-04)
5. Network monitor CI (NFR-SEC-001/004)

---

## 7. Minimização de Dados

### Dados armazenados

| Campo | Armazenado? | Alternativa |
|-------|-------------|-------------|
| `learnerId` (UUID local) | ✅ | — |
| `conceptId` | ✅ | Sem título no evento raw |
| Scores numéricos | ✅ | — |
| Durações e timestamps | ✅ | — |
| Texto de respostas | ❌ | `outcome` + `score` |
| Texto de reflection | ❌ | ratings + `freeTextLength` |
| Query RAG | ❌ | `queryHash` |
| Prompts LLM | ❌ | token counts |

### Retenção

```typescript
interface AnalyticsPrivacySettings {
  retainRawEventsDays: number;        // default 730
  includeInDeviceBackup: boolean;     // default true
  shareAnonymousBenchmarks: boolean;  // default false, futuro
}
```

| Política | Default | Configurável |
|----------|---------|--------------|
| Eventos raw | 2 anos | Settings |
| Agregados diários | Indefinido | — |
| Após purge | KPIs históricos em agregados | — |

---

## 8. Fluxo de Dados (Privacidade)

```mermaid
flowchart LR
    subgraph Device["Dispositivo (trusted)"]
        APP[CogniLearn App]
        SQLITE[(SQLite)]
        EXPORT[Export utilizador]
    end

    subgraph Forbidden["❌ Nunca no MVP"]
        CLOUD[Servidores externos]
        ANALYTICS[Telemetria terceiros]
    end

    APP --> SQLITE
    SQLITE --> EXPORT
    APP -.->|bloqueado| CLOUD
    APP -.->|bloqueado| ANALYTICS
```

---

## 9. Network Monitor — Critérios

```typescript
describe('Privacy — network egress', () => {
  it('AC-M13-04-01: zero inferência externa', async () => {
    const monitor = await startNetworkMonitor();
    await completeFullLearningSession();
    const aiCalls = monitor.getCallsMatching(/openai|anthropic|googleapis.*generative/);
    expect(aiCalls).toHaveLength(0);
  });

  it('AC-M13-04-02: zero analytics egress', async () => {
    const monitor = await startNetworkMonitor();
    await openDashboard();
    await exportWeeklyReport();
    expect(monitor.getCallsExcludingAllowlist()).toHaveLength(0);
  });
});
```

### Allowlist (única rede permitida pós-setup)

| Domínio | Quando | Analytics? |
|---------|--------|------------|
| CDN modelo | Primeiro arranque / update | ❌ |
| — | Sessão normal | — |

---

## 10. Opt-in Futuro (Pós-MVP)

| Feature | Requisitos STRIDE |
|---------|-------------------|
| Sync cloud | Consentimento + E2E encryption + T-04 TLS |
| Crash reports | Toggle separado; sem PII; I-04 |
| Benchmarks anónimos | k-anonymity ≥ 50; agregados apenas |
| Marketplace telemetry | Opt-in creator; sem dados learner |

Nenhum opt-in retroactivo — dados históricos não sobem sem acção explícita.

---

## 11. Ecrã de Privacidade (SCR-020)

> "O CogniLearn OS calcula o teu progresso inteiramente no teu dispositivo. Não enviamos dados de aprendizagem para servidores. Podes exportar ou apagar os teus dados a qualquer momento."

Links: Exportar dados · Apagar todos os dados · Política de retenção

---

## 12. Auditoria por Release

Checklist interno:

- [ ] Nenhum SDK analytics no `package.json` produção
- [ ] Network monitor E2E verde (AC-M13-04-01/02)
- [ ] STRIDE review — novas ameaças documentadas
- [ ] Export inclui todas as tabelas learner
- [ ] Purge elimina 100% rows (verificação SQL)
- [ ] Logs produção sem PII (grep CI)

---

## 13. Relação com Subsistemas

| Subsistema | Dados expostos a Analytics |
|------------|---------------------------|
| Memory Engine | Eventos domínio apenas |
| LLM Runtime | Métricas tokens, não conteúdo |
| RAG | chunkIds, não texto chunks |
| UI | DTOs agregados |

---

## 14. Critérios de Aceite

| ID | Critério | Tipo |
|----|----------|------|
| AC-M13-04-01 | Zero inferência externa em sessão completa | E2E |
| AC-M13-04-02 | Zero analytics egress | E2E |
| AC-M13-04-03 | Dashboard funciona airplane mode | E2E |
| AC-M13-04-04 | STRIDE matrix com ≥20 entradas | Doc review |
| AC-M13-04-05 | Purge 0 rows em todas tabelas learner | Integration |
| AC-M13-04-06 | Release build sem firebase/analytics deps | CI script |

---

## 15. Referências

- [Part 9 — 08_Privacy.md](../../CogniLearnOS_Part9_Analytics_Engine/08_Privacy.md)
- [M13 — 01_Encryption.md](./01_Encryption.md)
- [M13 — 03_Export.md](./03_Export.md)
- Part 1 — `06_Non_Functional_Requirements.md`
- Part 10 — `07_Security_Tests.md`

---

## 16. STRIDE — Ameaças Detalhadas (expansão)

### Spoofing

| ID | Ameaça | Vector | Mitigação | Residual |
|----|--------|--------|-----------|----------|
| S-01 | App falsificado na store | Clone malicioso | Official store only | Baixo |
| S-02 | Pack .ckp falsificado | Sideload | Validator + hash (Fase 7 signing) | Médio |

### Tampering

| ID | Ameaça | Vector | Mitigação | Residual |
|----|--------|--------|-----------|----------|
| T-01 | SQLite modification | Jailbreak | Detection best-effort | Alto em JB |
| T-02 | Backup ZIP alterado | Man-in-middle local | SHA-256 checksums | Baixo |
| T-03 | MMKV prefs tampered | Root | Non-critical data only | Baixo |

### Repudiation

| ID | Ameaça | Vector | Mitigação | Residual |
|----|--------|--------|-----------|----------|
| R-01 | User denies study history | Local only | Export timestamped | N/A local |

### Information Disclosure

| ID | Ameaça | Vector | Mitigação | Residual |
|----|--------|--------|-----------|----------|
| I-01 | Device theft | Physical access | PIN + timeout | Médio |
| I-02 | Screenshot share | User action | Educate user | Baixo |
| I-03 | LLM context leak via logs | Debug build | Redact PII in logs | Baixo |
| I-04 | Backup in iCloud unencrypted | User cloud | Password backup v1.1 | Médio |

### Denial of Service

| ID | Ameaça | Vector | Mitigação | Residual |
|----|--------|--------|-----------|----------|
| D-01 | Huge pack import | Malformed .ckp | Size limits + timeout | Baixo |
| D-02 | LLM infinite loop | Prompt injection | Max tokens + timeout | Baixo |
| D-03 | Storage full | Large model | Pre-check disk space | Baixo |

### Elevation of Privilege

| ID | Ameaça | Vector | Mitigação | Residual |
|----|--------|--------|-----------|----------|
| E-01 | Bypass PIN via debug | Dev build | No debug in production | Baixo |
| E-02 | Access other learner data | Multi-profile future | Single learner MVP | N/A |

---

## 17. Network Allowlist (MVP)

| Domínio | Propósito | Obrigatório | Opt-in |
|---------|-----------|-------------|--------|
| — | Inferência LLM | ❌ Bloqueado | — |
| — | Analytics | ❌ Bloqueado | — |
| `cdn.cognilearn.app` | Model/pack download | — | ✅ User action |
| `expo.dev` | OTA updates | — | ✅ Production |
| App Store / Play | Updates | — | ✅ System |

Implementação: `NetworkSecurityModule` em dev/test; monkey-patch fetch em E2E.

---

## 18. Privacy Nutrition Labels (App Store)

| Data type | Collected | Linked to user | Tracking |
|-----------|-----------|----------------|----------|
| Contact info | No | — | No |
| Health | No | — | No |
| Financial | No | — | No |
| Location | No | — | No |
| User content | No (local only) | — | No |
| Identifiers | No | — | No |
| Usage data | No | — | No |
| Diagnostics | No (MVP) | — | No |

---

## 19. Resposta a Incidentes de Privacidade

| Severidade | Exemplo | Acção |
|------------|---------|-------|
| P0 | Dados enviados a servidor sem consentimento | Hotfix + disclosure |
| P1 | Log contém PII em release | Patch + log audit |
| P2 | Backup sem aviso cloud | Copy update + docs |

**Nota MVP:** Sem DPO obrigatório; documentar contacto privacy@cognilearn.app para Fase 7.

---

## 20. Revisão Anual de Privacidade

Checklist para cada major release:

- [ ] STRIDE matrix actualizada
- [ ] Network allowlist verificada em E2E
- [ ] Privacy labels store actualizados
- [ ] Novos campos SQLite classificados P0–P4
- [ ] Export GDPR inclui novas tabelas
- [ ] Third-party deps audit (npm audit + manual)

