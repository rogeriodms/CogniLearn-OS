# Backup e Restore

## Objetivo

Especificar os procedimentos de **backup e restore** dos dados do CogniLearn OS: exportação da base SQLite, ficheiros associados, formato do arquivo, validação e recuperação após falhas.

---

## Escopo do Backup

| Incluído | Excluído |
|----------|----------|
| `cognilearn.db` | Modelo GGUF (opcional, separado) |
| `cognilearn.db-wal` (checkpoint) | Cache in-memory |
| `packs/{packId}/` assets | Ficheiros temporários |
| `settings` MMKV export | Logs de debug |
| Metadados de versão schema | |

**Tamanho típico backup**: 50–300 MB (sem GGUF).

---

## Formato do Arquivo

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
  "exportedAt": "2026-01-15T10:30:00.000Z",
  "appVersion": "1.0.0",
  "schemaVersion": 1,
  "learnerId": "uuid-...",
  "learnerName": "Maria",
  "includesPacks": ["pack-english-b1", "pack-nodejs"],
  "includesModel": false,
  "dbSizeBytes": 157286400,
  "packsSizeBytes": 67108864,
  "platform": "android"
}
```

---

## API de Backup

```typescript
// packages/shared/src/infrastructure/backup/BackupService.ts
export interface BackupOptions {
  learnerId: string;
  includePacks?: boolean;
  includeModel?: boolean;
  destinationPath?: string;
  onProgress?: (progress: BackupProgress) => void;
}

export interface BackupProgress {
  phase: 'preparing' | 'database' | 'packs' | 'compressing' | 'complete';
  bytesProcessed: number;
  totalBytes: number;
}

export interface BackupResult {
  filePath: string;
  sizeBytes: number;
  checksum: string;
  manifest: BackupManifest;
}

export interface IBackupService {
  export(options: BackupOptions): Promise<BackupResult>;
  validate(archivePath: string): Promise<ValidationResult>;
  restore(archivePath: string, options?: RestoreOptions): Promise<RestoreResult>;
}
```

---

## Fluxo de Export

```mermaid
sequenceDiagram
    participant UI as SettingsScreen
    participant BS as BackupService
    participant DB as SQLite
    participant FS as FileSystem
    participant ZIP as ZipArchive

    UI->>BS: export({ learnerId })
    BS->>DB: PRAGMA wal_checkpoint(FULL)
    BS->>FS: copy cognilearn.db to temp
    BS->>FS: copy packs/ to temp
    BS->>BS: generate manifest + checksums
    BS->>ZIP: compress temp dir
    ZIP-->>UI: BackupResult
```

### Checkpoint WAL

Antes do copy, forçar checkpoint para consistência:

```typescript
async function prepareDatabaseForBackup(db: DrizzleDatabase): Promise<void> {
  await db.run(sql`PRAGMA wal_checkpoint(FULL)`);
}
```

---

## Fluxo de Restore

```mermaid
sequenceDiagram
    participant UI as SettingsScreen
    participant BS as BackupService
    participant DB as SQLite
    participant FS as FileSystem

    UI->>BS: validate(archivePath)
    BS-->>UI: ValidationResult OK
    UI->>BS: restore(archivePath)
    BS->>DB: close connection
    BS->>FS: backup current DB (safety)
    BS->>FS: extract archive
    BS->>FS: replace cognilearn.db
    BS->>DB: open + verify schema version
    BS-->>UI: RestoreResult
```

### Opções de Restore

```typescript
export interface RestoreOptions {
  mergeStrategy?: 'replace' | 'merge'; // MVP: só replace
  skipPacks?: boolean;
  onProgress?: (progress: RestoreProgress) => void;
}

export interface RestoreResult {
  success: boolean;
  learnerId: string;
  restoredAt: Date;
  warnings: string[];
}
```

**MVP**: apenas estratégia `replace` (substituição completa).

---

## Validação Pré-Restore

```typescript
async function validateBackup(archivePath: string): Promise<ValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Verificar checksums
  const checksumValid = await verifyChecksums(archivePath);
  if (!checksumValid) errors.push('CHECKSUM_MISMATCH');

  // 2. Ler manifest
  const manifest = await readManifest(archivePath);
  if (!manifest) errors.push('MANIFEST_MISSING');

  // 3. Verificar versão schema compatível
  if (manifest.schemaVersion > CURRENT_SCHEMA_VERSION) {
    errors.push('SCHEMA_TOO_NEW');
  }

  // 4. Verificar integridade SQLite
  const dbValid = await verifySqliteIntegrity(extractedDbPath);
  if (!dbValid) errors.push('DATABASE_CORRUPT');

  return { valid: errors.length === 0, errors, warnings, manifest };
}
```

```sql
-- Integridade SQLite
PRAGMA integrity_check;
-- Deve retornar 'ok'
```

---

## Export Parcial (Memória / Learner)

Para debug ou migração selectiva:

```typescript
export interface MemoryExport {
  version: '1.0';
  exportedAt: Date;
  learnerId: string;
  memories: MemoryRecord[];
  digitalTwin: DigitalTwin | null;
  reviews: ReviewItem[];
  masteryScores: MasteryScore[];
}

async function exportLearnerMemory(learnerId: string): Promise<MemoryExport> {
  return {
    version: '1.0',
    exportedAt: new Date(),
    learnerId,
    memories: await memoryRepo.findActiveByLearner(learnerId),
    digitalTwin: await twinRepo.get(learnerId),
    reviews: await reviewRepo.findByLearner(learnerId),
    masteryScores: await masteryRepo.findByLearner(learnerId),
  };
}
```

Formato JSON — não inclui embeddings por defeito (flag `includeEmbeddings`).

---

## UI (Settings)

```
┌─────────────────────────────┐
│  Backup e Restauro          │
├─────────────────────────────┤
│  Último backup: há 3 dias   │
│                             │
│  [ Criar backup ]           │
│  [ Restaurar de ficheiro ]  │
│                             │
│  ⓘ O backup inclui o teu    │
│    progresso e packs.       │
│    O modelo IA (~2.4 GB)    │
│    não é incluído.          │
└─────────────────────────────┘
```

### Progresso

```typescript
onProgress({
  phase: 'compressing',
  bytesProcessed: 45_000_000,
  totalBytes: 120_000_000,
});
// UI: ProgressBar variant="download"
```

---

## Segurança

| Aspecto | Medida |
|---------|--------|
| Backup local | Ficheiro no `documentDirectory` do utilizador |
| Partilha | Via share sheet SO — responsabilidade do utilizador |
| Encriptação backup | Fase 2 — password opcional AES-256 |
| PII | Apenas `display_name`; sem email no MVP |

---

## Recuperação de Desastres

| Cenário | Acção |
|---------|-------|
| Migration falhou | Restore último backup automático |
| DB corrupto ao abrir | `integrity_check` → prompt restore |
| Restore falhou | Safety copy da DB anterior |

### Backup Automático (Pré-Migration)

```typescript
const SAFETY_BACKUP_DIR = `${documentDirectory}/backups/safety/`;

async function createSafetyBackup(): Promise<void> {
  const timestamp = Date.now();
  await BackupService.export({
    learnerId: currentLearnerId,
    includePacks: false,
    destinationPath: `${SAFETY_BACKUP_DIR}pre-migration-${timestamp}.zip`,
  });

  // Manter apenas últimos 3
  await pruneOldBackups(SAFETY_BACKUP_DIR, 3);
}
```

---

## Retenção

| Tipo | Retenção |
|------|----------|
| Backups manuais | Indefinida (utilizador gere) |
| Safety backups | Últimos 3 |
| Export JSON memória | Indefinida |

---

## Testes

```typescript
describe('BackupService', () => {
  it('export e validate round-trip', async () => {
    await seedFullDatabase(db);
    const result = await backupService.export({ learnerId: 'l1' });
    const validation = await backupService.validate(result.filePath);
    expect(validation.valid).toBe(true);
  });

  it('restore recupera learner', async () => {
    const backup = await backupService.export({ learnerId: 'l1' });
    await clearDatabase(db);
    await backupService.restore(backup.filePath);
    const learner = await learnerRepo.findById('l1');
    expect(learner).not.toBeNull();
  });
});
```

---

## Próximo Documento

[08_Encryption.md](./08_Encryption.md) — SQLCipher e encriptação campo-a-campo.
