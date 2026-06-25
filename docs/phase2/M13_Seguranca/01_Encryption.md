# M13 — Encriptação

> **Documento:** `01_Encryption.md`  
> **Implementação:** `core/security/encryption/`  
> **Alinhamento:** [Part 8 — 08_Encryption.md](../../CogniLearnOS_Part8_Data_Layer/08_Encryption.md)

---

## 1. Objetivo e Escopo

Especificar a **estratégia de encriptação at-rest** do CogniLearn OS em três camadas evolutivas:

1. **v1.0 MVP** — SQLite plaintext (dados pedagógicos, sem PII financeira)
2. **v1.1** — Field-level AES-256-GCM em colunas sensíveis
3. **v1.2** — SQLCipher full-database **opt-in** pelo utilizador

### Fora do escopo

- TLS (sem rede obrigatória no MVP)
- Encriptação de embeddings indexados (mantidos como BLOB plain para vector search)
- Hardware Security Module dedicado

---

## 2. Contexto e Ameaças

| Ameaça | Impacto | Mitigação | Fase |
|--------|---------|-----------|------|
| Dispositivo perdido/roubado | Alto | SQLCipher opt-in | v1.2 |
| Backup exportado interceptado | Alto | Backup encriptado password | v1.1 |
| Root/jailbreak | Médio | Best-effort; aviso na UI | Contínuo |
| Outra app no dispositivo | Médio | Sandbox SO + SQLCipher | v1.2 |
| Twin/memória exposta em DB plain | Médio | Field-level | v1.1 |

**Decisão MVP (Part 8):** SQLite **sem** encriptação na v1.0 — trade-off consciente de performance e simplicidade de migração.

---

## 3. Estratégias Disponíveis

### 3.1 SQLCipher (Full-Database)

Encripta o ficheiro `cognilearn.db` completo.

| Prós | Contras |
|------|---------|
| Transparente para queries Drizzle | Overhead ~5–15% |
| Protege todas as tabelas | Migração plaintext→encrypted complexa |
| Standard da indústria | Aumenta tamanho do backup |

### 3.2 Field-Level Encryption

Encripta colunas específicas antes de persistir.

| Prós | Contras |
|------|---------|
| Granular, rollout incremental | Queries/índices limitados em colunas encriptadas |
| Sem overhead global | Gestão de chaves por campo |
| MVP parcial rápido (v1.1) | Embeddings não encriptáveis com índice |

### 3.3 Tabela de Decisão

| Fase | Abordagem | Default |
|------|-----------|---------|
| v1.0 MVP | Sem encriptação | — |
| v1.1 | Field-level: `digital_twins.data`, `memories.content` | Automático |
| v1.2 | SQLCipher opt-in | OFF até utilizador activar |

---

## 4. Gestão de Chaves

```mermaid
flowchart TD
    A[App Install] --> B{Chave existe?}
    B -->|Não| C[Gerar 256-bit key]
    C --> D[SecureStore / Keystore]
    B -->|Sim| E[Ler chave]
    D --> F[FieldEncryptor / SQLCipher]
    E --> F
    F --> G[(SQLite)]
```

### 4.1 KeyManager

```typescript
// core/security/encryption/KeyManager.ts
export interface IKeyManager {
  getOrCreateDatabaseKey(): Promise<HexKey>;
  getFieldEncryptionKey(): Promise<Buffer>;
  rotateFieldKey(): Promise<void>; // v1.2+, re-encrypt background job
  wipeKeys(): Promise<void>; // após purge total
}

export type HexKey = string & { readonly __brand: 'HexKey' };

const KEY_ALIAS_DB = 'cognilearn_db_key';
const KEY_ALIAS_FIELD = 'cognilearn_field_key';

export async function getOrCreateDatabaseKey(): Promise<HexKey> {
  let key = await SecureStore.getItemAsync(KEY_ALIAS_DB);
  if (!key) {
    const bytes = await getRandomBytes(32);
    key = Buffer.from(bytes).toString('hex');
    await SecureStore.setItemAsync(KEY_ALIAS_DB, key, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  }
  return key as HexKey;
}
```

| Plataforma | Storage | Acessibilidade |
|------------|---------|----------------|
| iOS | Keychain via expo-secure-store | WHEN_UNLOCKED_THIS_DEVICE_ONLY |
| Android | Keystore via expo-secure-store | Hardware-backed quando disponível |

**Regra INV-SEC-01:** chave nunca em MMKV, AsyncStorage ou logs.

---

## 5. Field-Level Encryption (v1.1)

### 5.1 Algoritmo

- **AES-256-GCM** via `expo-crypto` ou `react-native-aes-crypto`
- IV único por valor (12 bytes), serializado em JSON
- Auth tag GCM incluído no payload

```typescript
export interface EncryptedValue {
  v: 1;
  alg: 'AES-256-GCM';
  ciphertext: string; // base64
  iv: string;         // base64
  tag: string;      // base64
}

export interface IFieldEncryptor {
  encrypt(plaintext: string): Promise<string>;
  decrypt(serialized: string): Promise<string>;
  isEncrypted(value: string): boolean;
}

async function encryptField(plaintext: string): Promise<string> {
  const key = await getFieldEncryptionKey();
  const iv = await getRandomBytes(12);
  const { ciphertext, tag } = await aesGcmEncrypt(key, iv, plaintext);
  const payload: EncryptedValue = {
    v: 1,
    alg: 'AES-256-GCM',
    ciphertext: base64(ciphertext),
    iv: base64(iv),
    tag: base64(tag),
  };
  return JSON.stringify(payload);
}
```

### 5.2 Colunas Alvo

| Tabela | Coluna | Razão | v1.1 |
|--------|--------|-------|------|
| `digital_twins` | `data` | Perfil cognitivo detalhado | ✅ |
| `memories` | `content` | Conteúdo pedagógico pessoal | ✅ |
| `learners` | `metadata` | Extensões futuras PII | ⚠️ preparado |
| `analytics_events` | `payload` | Se contiver texto livre | ❌ minimizado no schema |

**Não encriptar:** IDs, timestamps, scores numéricos, `embedding` BLOB (necessários para índices e agregações).

### 5.3 Repositório Transparente

```typescript
async function mapToMemory(row: MemoryRow): Promise<MemoryRecord> {
  const content = fieldEncryptor.isEncrypted(row.content)
    ? await fieldEncryptor.decrypt(row.content)
    : row.content; // backward compat plaintext

  return {
    ...row,
    content,
    topicIds: JSON.parse(row.topicIds),
    metadata: JSON.parse(row.metadata),
    embedding: row.embedding ? deserializeEmbedding(row.embedding) : undefined,
  };
}
```

---

## 6. SQLCipher (v1.2)

### 6.1 Dependências

```
expo-sqlite (build com SQLCipher)
ou
@op-engineering/op-sqlite (SQLCipher support)
```

### 6.2 Abertura da Base

```typescript
export interface ISqlCipherAdapter {
  isEnabled(): Promise<boolean>;
  enableEncryption(onProgress?: MigrationProgress): Promise<void>;
  openDatabase(): Promise<DrizzleDatabase>;
}

async function openEncryptedDatabase(): Promise<DrizzleDatabase> {
  const key = await getOrCreateDatabaseKey();
  const sqlite = await SQLite.openDatabaseAsync('cognilearn.db');

  await sqlite.execAsync(`PRAGMA key = "x'${key}'";`);
  await sqlite.execAsync('PRAGMA cipher_page_size = 4096;');
  await sqlite.execAsync('PRAGMA foreign_keys = ON;');
  await sqlite.execAsync('PRAGMA journal_mode = WAL;');

  const result = await sqlite.getFirstAsync('SELECT count(*) as c FROM sqlite_master');
  if (!result) throw new EncryptionError('INVALID_KEY');

  return drizzle(sqlite, { schema });
}
```

### 6.3 Migração Plaintext → Encrypted

```typescript
async function migrateToSqlCipher(plaintextPath: string): Promise<void> {
  const key = await getOrCreateDatabaseKey();
  const encryptedPath = `${plaintextPath}.encrypted`;

  await db.execAsync(`ATTACH DATABASE '${encryptedPath}' AS encrypted KEY "x'${key}'";`);
  await db.execAsync('SELECT sqlcipher_export("encrypted");');
  await db.execAsync('DETACH DATABASE encrypted;');

  await FileSystem.moveAsync({ from: encryptedPath, to: plaintextPath });
}
```

**Job background:** migração pode demorar 2–5 min em DBs > 200 MB; UI mostra progresso e bloqueia writes.

---

## 7. Encriptação de Backups

Ver [02_Backup.md](./02_Backup.md) para formato ZIP. Resumo criptográfico:

```typescript
export interface EncryptedBackupOptions extends BackupOptions {
  password: string;
}

// PBKDF2-SHA256, 100k iterations, salt 16 bytes
// AES-256-GCM do ficheiro zip completo
async function encryptBackup(zipPath: string, password: string): Promise<string> {
  const salt = await getRandomBytes(16);
  const key = await pbkdf2(password, salt, 100_000, 32);
  // ...
  return outputPath; // .zip.enc com header { salt, iv, tag }
}
```

---

## 8. Impacto em Performance

| Operação | SQLCipher | Field-level |
|----------|-----------|-------------|
| SELECT simples | +5–10% | +2% (colunas encriptadas) |
| INSERT memory | +10–15% | +5% por campo |
| Full table scan | +15% | N/A |
| Embedding search | Sem impacto (BLOB plain) | — |
| Migração SQLCipher | One-time, 2–5 min | — |

Benchmarks obrigatórios antes de activar SQLCipher por default (v2.0).

---

## 9. UI — Opt-in SQLCipher (SCR-018)

```
┌─────────────────────────────┐
│  Segurança dos dados        │
├─────────────────────────────┤
│  Encriptação da base        │
│  [ OFF ]  →  [ ON ]         │
│                             │
│  ⓘ Protege os teus dados    │
│    se o dispositivo for     │
│    perdido. Pode demorar    │
│    alguns minutos a activar.│
│                             │
│  ⚠️ Sem recuperação se      │
│    desinstalares a app      │
│    sem backup               │
└─────────────────────────────┘
```

---

## 10. Compliance

| Regulação | Medida |
|-----------|--------|
| RGPD Art. 17 | Purge via `DataDeletionService` |
| RGPD Art. 20 | Export via `ExportService` |
| Minimização | MVP sem email/telefone |
| Localização | Dados no dispositivo; utilizador controla backup |

---

## 11. Critérios de Aceite

| ID | Critério | Tipo |
|----|----------|------|
| AC-M13-01-01 | Round-trip encrypt/decrypt field-level | Unit |
| AC-M13-01-02 | Lê plaintext legacy sem decrypt | Unit |
| AC-M13-01-03 | Ciphertext não contém substring do plain | Unit |
| AC-M13-01-04 | SQLCipher open falha com chave errada | Integration |
| AC-M13-01-05 | Field-level activo em v1.1+ para twin e memories | Integration |
| AC-M13-01-06 | Migração SQLCipher preserva row counts | Integration |
| AC-M13-01-07 | Chaves ausentes de logs (grep CI) | CI script |

---

## 12. Testes de Referência

```typescript
describe('Field encryption', () => {
  it('AC-M13-01-01: round-trip', async () => {
    const plain = 'O aluno tem dificuldade em grammar';
    const encrypted = await fieldEncryptor.encrypt(plain);
    expect(encrypted).not.toContain('grammar');
    expect(await fieldEncryptor.decrypt(encrypted)).toBe(plain);
  });

  it('AC-M13-01-02: legacy plaintext', async () => {
    const row = { content: 'plaintext antigo' };
    const memory = await mapToMemory(row);
    expect(memory.content).toBe('plaintext antigo');
  });
});
```

---

## 13. Referências

- [Part 8 — 08_Encryption.md](../../CogniLearnOS_Part8_Data_Layer/08_Encryption.md)
- [M13 — 02_Backup.md](./02_Backup.md)
- [M02 SQLite Design](../M02_SQLite_Design/00_README.md)

---

## 14. Key Derivation — Parâmetros

| Parâmetro | Valor | Justificação |
|-----------|-------|--------------|
| Algoritmo KDF | PBKDF2-HMAC-SHA256 | Disponível em expo-crypto |
| Iterações | 600_000 | OWASP 2023 mobile |
| Salt length | 16 bytes | Random por instalação |
| Key length | 32 bytes | AES-256 |
| IV length | 12 bytes | GCM standard |

```typescript
interface KeyDerivationParams {
  algorithm: 'PBKDF2';
  hash: 'SHA-256';
  iterations: 600_000;
  saltLength: 16;
  keyLength: 32;
}
```

---

## 15. Tabelas e Colunas Encriptadas (v1.1)

| Tabela | Coluna | Classificação |
|--------|--------|---------------|
| `memories` | `content` | P1 |
| `memories` | `metadata_json` | P1 |
| `digital_twin_snapshots` | `vector_json` | P1 |
| `learners` | `display_name` | P1 |
| `session_events` | `payload_json` | P2 |
| `error_memories` | `context` | P2 |

Colunas de índice (IDs, timestamps) permanecem plain para queries.

---

## 16. Performance — Benchmarks Encriptação

| Operação | Target P95 | Device referência |
|----------|------------|-------------------|
| Encrypt field 1KB | < 5ms | iPhone 12 |
| Decrypt field 1KB | < 5ms | iPhone 12 |
| SQLCipher open DB | < 500ms | 50MB DB |
| Migration 10k rows | < 30s | Background thread |
| Full DB rekey | < 60s | User-initiated |

Ver `BENCH-SEC-01` em M11.

---

## 17. Rotação de Chaves (v1.2+)

```mermaid
flowchart LR
    A[User muda PIN] --> B[Derive new key]
    B --> C[Re-encrypt all P1 fields]
    C --> D[Update Keychain entry]
    D --> E[Invalidate old key material]
```

**Nota:** Rotação é síncrona com progress UI; interrompível com rollback para key anterior se falhar a meio.

---

## 18. Integração Keychain / Keystore

| Plataforma | API | Key alias |
|------------|-----|-----------|
| iOS | Keychain Services | `com.cognilearn.db.master` |
| Android | Android Keystore | `cognilearn_master_key` |

Fallback se biometria indisponível: derivar de PIN (menos seguro, documentado na UI).

---

## 19. Erros e Recuperação

| Erro | Código | Acção UI |
|------|--------|----------|
| Wrong PIN | `SEC_PIN_INVALID` | Retry + lockout após 5 |
| Keychain unavailable | `SEC_KEYSTORE_ERROR` | Modo degradado plain + aviso |
| Corrupt ciphertext | `SEC_DECRYPT_FAIL` | Log + skip row + support export |
| Migration interrupted | `SEC_MIG_PARTIAL` | Resume on next launch |

---

## 20. Checklist Implementação Encryption

- [ ] `FieldEncryptor` interface + AES-GCM impl
- [ ] `SqlCipherAdapter` behind feature flag
- [ ] Migration script v001 → v002 field-level
- [ ] Keychain wrapper iOS/Android
- [ ] Unit tests AC-M13-01-01 a 07
- [ ] CI grep keys in logs
- [ ] Settings toggle SQLCipher (SCR-018)
- [ ] Benchmark BENCH-SEC-01 baseline

