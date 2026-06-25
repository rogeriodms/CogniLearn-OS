# M13 — Backup e Restore

> **Documento:** `02_Backup.md`  
> **Implementação:** `packages/shared/src/infrastructure/backup/`  
> **Alinhamento:** [Part 8 — 07_Backup.md](../../CogniLearnOS_Part8_Data_Layer/07_Backup.md)

---

## 1. Objetivo e Escopo

Especificar **backup e restore** dos dados locais do CogniLearn OS: exportação da base SQLite, packs, settings, formato ZIP, validação, recuperação após falhas e evolução para backups encriptados (v1.1).

### Dentro do escopo

- Backup manual via Settings
- Safety backup automático pré-migration
- Restore com estratégia `replace` (MVP)
- Validação checksum + integridade SQLite
- Encriptação opcional por password (v1.1+)

### Fora do escopo

- Sync cloud (Fase 6, RF-011)
- Backup incremental delta (v2.0+)
- Backup do modelo GGUF (~2.5 GB) — opcional separado

---

## 2. Escopo do Backup

| Incluído | Excluído |
|----------|----------|
| `cognilearn.db` | Modelo GGUF (flag `includeModel`, default false) |
| `cognilearn.db-wal` (após checkpoint) | Cache in-memory |
| `packs/{packId}/` assets | Ficheiros temporários |
| `settings` MMKV export | Logs de debug |
| Metadados versão schema | Embeddings regeneráveis (opcional) |

**Tamanho típico:** 50–300 MB (sem GGUF).

---

## 3. Formato do Arquivo

```
cognilearn-backup-{learnerId}-{timestamp}.zip
├── manifest.json
├── database/
│   └── cognilearn.db
├── packs/
│   └── {packId}/
│       └── ...
├── mmkv/
│   └── settings.json
└── checksums.sha256
```

### manifest.json

```json
{
  "version": "1.0",
  "format": "cognilearn-backup",
  "exportedAt": "2026-06-25T10:30:00.000Z",
  "appVersion": "1.0.0",
  "schemaVersion": 1,
  "learnerId": "uuid-...",
  "learnerName": "Maria",
  "includesPacks": ["pack-english-b1"],
  "includesModel": false,
  "encrypted": false,
  "encryptionAlg": null,
  "dbSizeBytes": 157286400,
  "packsSizeBytes": 67108864,
  "platform": "android"
}
```

### manifest v1.1 (encrypted)

```json
{
  "encrypted": true,
  "encryptionAlg": "AES-256-GCM+PBKDF2-SHA256",
  "kdfIterations": 100000,
  "salt": "base64..."
}
```

---

## 4. Contratos TypeScript

```typescript
// packages/shared/src/infrastructure/backup/BackupService.ts
export interface BackupOptions {
  learnerId: string;
  includePacks?: boolean;      // default true
  includeModel?: boolean;      // default false
  encrypt?: boolean;           // v1.1+, default false → v1.2 default true
  password?: string;           // required if encrypt
  destinationPath?: string;
  onProgress?: (progress: BackupProgress) => void;
}

export interface BackupProgress {
  phase: 'preparing' | 'database' | 'packs' | 'compressing' | 'encrypting' | 'complete';
  bytesProcessed: number;
  totalBytes: number;
}

export interface BackupResult {
  filePath: string;
  sizeBytes: number;
  checksum: string;
  manifest: BackupManifest;
  encrypted: boolean;
}

export interface RestoreOptions {
  mergeStrategy?: 'replace' | 'merge'; // MVP: só replace
  skipPacks?: boolean;
  password?: string;                   // se backup encriptado
  onProgress?: (progress: RestoreProgress) => void;
}

export interface RestoreResult {
  success: boolean;
  learnerId: string;
  restoredAt: Date;
  warnings: string[];
}

export interface ValidationResult {
  valid: boolean;
  errors: BackupErrorCode[];
  warnings: string[];
  manifest?: BackupManifest;
}

export type BackupErrorCode =
  | 'CHECKSUM_MISMATCH'
  | 'MANIFEST_MISSING'
  | 'SCHEMA_TOO_NEW'
  | 'DATABASE_CORRUPT'
  | 'DECRYPTION_FAILED'
  | 'UNSUPPORTED_FORMAT';

export interface IBackupService {
  export(options: BackupOptions): Promise<BackupResult>;
  validate(archivePath: string, password?: string): Promise<ValidationResult>;
  restore(archivePath: string, options?: RestoreOptions): Promise<RestoreResult>;
}
```

---

## 5. Fluxo de Export

```mermaid
sequenceDiagram
    participant UI as SCR-019 Settings
    participant BS as BackupService
    participant DB as SQLite
    participant FS as FileSystem
    participant ENC as BackupEncryptor
    participant ZIP as ZipArchive

    UI->>BS: export({ learnerId, encrypt?, password? })
    BS->>DB: PRAGMA wal_checkpoint(FULL)
    BS->>FS: copy cognilearn.db to temp
    BS->>FS: copy packs/ to temp
    BS->>BS: generate manifest + checksums
    BS->>ZIP: compress temp dir
    alt encrypt v1.1+
        BS->>ENC: AES-256-GCM(zip, PBKDF2 password)
    end
    ZIP-->>UI: BackupResult
```

### Checkpoint WAL

```typescript
async function prepareDatabaseForBackup(db: DrizzleDatabase): Promise<void> {
  await db.run(sql`PRAGMA wal_checkpoint(FULL)`);
}
```

---

## 6. Fluxo de Restore

```mermaid
sequenceDiagram
    participant UI as SCR-019 Settings
    participant BS as BackupService
    participant DB as SQLite
    participant FS as FileSystem

    UI->>BS: validate(archivePath)
    BS-->>UI: ValidationResult OK
    UI->>User: Confirmar substituição
    UI->>BS: restore(archivePath)
    BS->>DB: close connection
    BS->>FS: safety copy current DB
    BS->>FS: extract archive (+ decrypt if needed)
    BS->>FS: replace cognilearn.db + packs
    BS->>DB: open + verify schema version
    BS-->>UI: RestoreResult
```

**MVP:** apenas estratégia `replace` — substituição completa dos dados do learner.

---

## 7. Validação Pré-Restore

```typescript
async function validateBackup(archivePath: string): Promise<ValidationResult> {
  const errors: BackupErrorCode[] = [];
  const warnings: string[] = [];

  if (!(await verifyChecksums(archivePath))) {
    errors.push('CHECKSUM_MISMATCH');
  }

  const manifest = await readManifest(archivePath);
  if (!manifest) errors.push('MANIFEST_MISSING');

  if (manifest && manifest.schemaVersion > CURRENT_SCHEMA_VERSION) {
    errors.push('SCHEMA_TOO_NEW');
  }

  const dbValid = await verifySqliteIntegrity(extractedDbPath);
  if (!dbValid) errors.push('DATABASE_CORRUPT');

  return { valid: errors.length === 0, errors, warnings, manifest };
}
```

```sql
PRAGMA integrity_check; -- deve retornar 'ok'
```

---

## 8. Encriptação de Backup (v1.1)

Integração com [01_Encryption.md](./01_Encryption.md):

| Parâmetro | Valor |
|-----------|-------|
| KDF | PBKDF2-SHA256 |
| Iterações | 100.000 |
| Salt | 16 bytes random |
| Cipher | AES-256-GCM |
| Ficheiro output | `.zip.enc` ou ZIP interno encriptado |

```typescript
async function encryptBackupFile(
  zipPath: string,
  password: string,
): Promise<EncryptedBackupHeader> {
  const salt = await getRandomBytes(16);
  const key = await pbkdf2(password, salt, 100_000, 32);
  const iv = await getRandomBytes(12);
  // stream encrypt zip → output
  return { salt, iv, alg: 'AES-256-GCM+PBKDF2-SHA256', iterations: 100_000 };
}
```

**UI:** checkbox "Proteger backup com password" + confirmação de password.

---

## 9. Safety Backup (Pré-Migration)

```typescript
const SAFETY_BACKUP_DIR = `${documentDirectory}/backups/safety/`;

async function createSafetyBackup(learnerId: string): Promise<void> {
  const timestamp = Date.now();
  await backupService.export({
    learnerId,
    includePacks: false,
    destinationPath: `${SAFETY_BACKUP_DIR}pre-migration-${timestamp}.zip`,
  });
  await pruneOldBackups(SAFETY_BACKUP_DIR, 3);
}
```

| Tipo | Retenção |
|------|----------|
| Backups manuais | Indefinida (utilizador gere) |
| Safety backups | Últimos 3 |
| Export JSON | Indefinida |

---

## 10. Recuperação de Desastres

| Cenário | Acção |
|---------|-------|
| Migration falhou | Restore último safety backup |
| DB corrupto ao abrir | `integrity_check` → prompt restore |
| Restore falhou | Reverter para safety copy |
| Password backup errada | `DECRYPTION_FAILED`; não alterar DB |
| Schema newer than app | Bloquear restore; pedir update app |

---

## 11. UI (SCR-019)

```
┌─────────────────────────────┐
│  Backup e Restauro          │
├─────────────────────────────┤
│  Último backup: há 3 dias   │
│                             │
│  [ Criar backup ]           │
│  [ Restaurar de ficheiro ]  │
│                             │
│  ☐ Proteger com password    │
│                             │
│  ⓘ Inclui progresso e packs │
│    Modelo IA (~2.4 GB)      │
│    não incluído por defeito │
└─────────────────────────────┘
```

---

## 12. Segurança do Backup

| Aspecto | Medida |
|---------|--------|
| Localização | `documentDirectory` ou destino escolhido pelo utilizador |
| Partilha | Share sheet SO — responsabilidade do utilizador |
| Encriptação | Password opcional v1.1; recomendada v1.2 |
| PII | Apenas `display_name`; sem email no MVP |
| Aviso cloud | Alerta se utilizador partilha para iCloud/Drive |

---

## 13. Critérios de Aceite

| ID | Critério | Tipo |
|----|----------|------|
| AC-M13-02-01 | Export + validate round-trip | Integration |
| AC-M13-02-02 | Restore recupera learner e mastery | Integration |
| AC-M13-02-03 | Safety backup criado antes de migration | Integration |
| AC-M13-02-04 | Restore falhado não corrompe DB (safety revert) | Integration |
| AC-M13-02-05 | Backup encriptado requer password correcta | Unit |
| AC-M13-02-06 | CHECKSUM_MISMATCH bloqueia restore | Unit |
| AC-M13-02-07 | Funciona offline (airplane mode) | E2E |

---

## 14. Testes

```typescript
describe('BackupService', () => {
  it('AC-M13-02-01: export e validate round-trip', async () => {
    await seedFullDatabase(db);
    const result = await backupService.export({ learnerId: 'l1' });
    const validation = await backupService.validate(result.filePath);
    expect(validation.valid).toBe(true);
  });

  it('AC-M13-02-02: restore recupera learner', async () => {
    const backup = await backupService.export({ learnerId: 'l1' });
    await clearDatabase(db);
    await backupService.restore(backup.filePath);
    expect(await learnerRepo.findById('l1')).not.toBeNull();
  });
});
```

---

## 15. Referências

- [Part 8 — 07_Backup.md](../../CogniLearnOS_Part8_Data_Layer/07_Backup.md)
- [M13 — 01_Encryption.md](./01_Encryption.md)
- [M13 — 03_Export.md](./03_Export.md)

---

## 16. Formato ZIP — Estrutura Detalhada

```
cognilearn-backup-{learnerId}-{timestamp}.zip
├── manifest.json           # schemaVersion, checksums, appVersion
├── database/
│   └── cognilearn.db       # SQLite snapshot (WAL checkpointed)
├── mmkv/
│   └── preferences.json    # Export MMKV serializado
├── meta/
│   ├── learner.json        # Perfil resumido
│   └── packs.json          # Lista packs instalados
└── checksums.sha256        # Hash de cada ficheiro
```

### manifest.json exemplo

```json
{
  "schemaVersion": 1,
  "backupId": "bkp_01HQXYZ",
  "createdAt": "2025-06-25T12:00:00Z",
  "appVersion": "0.1.0",
  "learnerId": "learner_abc",
  "encrypted": false,
  "databaseSizeBytes": 5242880,
  "includesModel": false,
  "includesPacks": false
}
```

---

## 17. Política de Retenção de Backups

| Tipo | Local | Máximo | Evicção |
|------|-------|--------|---------|
| Manual | User-selected | Ilimitado | User |
| Safety auto | `DocumentDirectory/backups/safety/` | 3 | LRU |
| Pre-migration | `backups/migration/` | 1 | Após sucesso |
| Pre-purge | `backups/purge/` | 1 | 7 dias |

---

## 18. Restore — Máquina de Estados

```mermaid
stateDiagram-v2
    [*] --> Validating
    Validating --> SafetyCopy: valid
    Validating --> Error: invalid checksum
    SafetyCopy --> Replacing
    Replacing --> Verifying
    Verifying --> Success: row counts OK
    Verifying --> Rollback: mismatch
    Rollback --> Error
    Success --> [*]
    Error --> [*]
```

---

## 19. Cenários de Teste Manual

| # | Passos | Resultado esperado |
|---|--------|-------------------|
| 1 | Criar perfil → estudar 1 sessão → backup → desinstalar → reinstalar → restore | Mastery preservado |
| 2 | Backup → corromper ZIP → restore | Erro CHECKSUM_MISMATCH |
| 3 | Restore com app versão mais antiga | Aviso minAppVersion |
| 4 | Backup encriptado password errada | Erro sem alterar DB |
| 5 | Airplane mode → backup → share para Files | Funciona |

---

## 20. Limitações Conhecidas MVP

- Backup **não** inclui ficheiro GGUF (demasiado grande)
- Backup **não** inclui embeddings de packs (re-indexar após restore)
- Restore entre iOS e Android **não** suportado (paths nativos)
- Backup cloud security é responsabilidade do utilizador

