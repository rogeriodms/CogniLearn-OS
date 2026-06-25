# Encriptação

## Objetivo

Documentar a **estratégia de encriptação** dos dados do CogniLearn OS: SQLCipher para encriptação full-database, encriptação campo-a-campo para dados sensíveis, gestão de chaves e roadmap de implementação.

---

## Contexto e Ameaças

| Ameaça | Mitigação |
|--------|-----------|
| Dispositivo perdido/roubado | Encriptação at-rest |
| Backup exportado interceptado | Encriptação de backup (fase 2) |
| Root/jailbreak | Best-effort; não garantido |
| Outra app no dispositivo | Sandbox SO + SQLCipher |

**MVP (v1.0)**: SQLite **sem** encriptação — dados pedagógicos, não PII financeira. Encriptação planeada para **v1.1**.

---

## Estratégias Disponíveis

### 1. SQLCipher (Full-Database)

Encripta o ficheiro `cognilearn.db` completo.

| Prós | Contras |
|------|---------|
| Transparente para queries | Performance overhead ~5–15% |
| Protege todas as tabelas | Migração de DB existente complexa |
| Standard da indústria | Aumenta tamanho do backup |

### 2. Field-Level Encryption

Encripta colunas específicas (`content`, `data` do twin).

| Prós | Contras |
|------|---------|
| Granular | Queries e índices limitados |
| Sem overhead global | Gestão de chaves por campo |
| MVP parcial rápido | Embeddings não encriptáveis com índice |

### Decisão (Roadmap)

| Fase | Abordagem |
|------|-----------|
| v1.0 MVP | Sem encriptação |
| v1.1 | Field-level para `digital_twins.data` e `memories.content` |
| v1.2 | SQLCipher full-database opcional (opt-in utilizador) |

---

## SQLCipher — Design

### Dependências

```
expo-sqlite (com SQLCipher build)
ou
@op-engineering/op-sqlite (SQLCipher support)
```

### Derivação de Chave

```typescript
import * as SecureStore from 'expo-secure-store';
import { getRandomBytes } from 'expo-crypto';

const KEY_ALIAS = 'cognilearn_db_key';

async function getOrCreateDatabaseKey(): Promise<string> {
  let key = await SecureStore.getItemAsync(KEY_ALIAS);
  if (!key) {
    const bytes = await getRandomBytes(32);
    key = Buffer.from(bytes).toString('hex');
    await SecureStore.setItemAsync(KEY_ALIAS, key, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  }
  return key;
}
```

### Abertura da Base

```typescript
async function openEncryptedDatabase(): Promise<DrizzleDatabase> {
  const key = await getOrCreateDatabaseKey();
  const sqlite = await SQLite.openDatabaseAsync('cognilearn.db');

  await sqlite.execAsync(`PRAGMA key = "x'${key}'";`);
  await sqlite.execAsync('PRAGMA cipher_page_size = 4096;');
  await sqlite.execAsync('PRAGMA foreign_keys = ON;');
  await sqlite.execAsync('PRAGMA journal_mode = WAL;');

  // Verificar chave correcta
  const result = await sqlite.getFirstAsync('SELECT count(*) as c FROM sqlite_master');
  if (!result) throw new EncryptionError('INVALID_KEY');

  return drizzle(sqlite, { schema });
}
```

### Migração Plaintext → Encrypted

```typescript
async function migrateToSqlCipher(plaintextPath: string): Promise<void> {
  const key = await getOrCreateDatabaseKey();
  const encryptedPath = `${plaintextPath}.encrypted`;

  // sqlcipher_export via ATTACH
  await db.execAsync(`ATTACH DATABASE '${encryptedPath}' AS encrypted KEY "x'${key}'";`);
  await db.execAsync('SELECT sqlcipher_export("encrypted");');
  await db.execAsync('DETACH DATABASE encrypted;');

  await FileSystem.moveAsync({
    from: encryptedPath,
    to: plaintextPath,
  });
}
```

---

## Field-Level Encryption

### Algoritmo

- **AES-256-GCM** via `expo-crypto` ou `react-native-aes-crypto`
- IV único por valor (12 bytes), prepended ao ciphertext
- Key em SecureStore (mesma ou derivada por HKDF)

```typescript
interface EncryptedValue {
  ciphertext: string; // base64
  iv: string;         // base64
  tag: string;        // base64 (GCM auth tag)
}

async function encryptField(plaintext: string): Promise<string> {
  const key = await getFieldEncryptionKey();
  const iv = await getRandomBytes(12);
  const { ciphertext, tag } = await aesGcmEncrypt(key, iv, plaintext);
  return JSON.stringify({
    ciphertext: base64(ciphertext),
    iv: base64(iv),
    tag: base64(tag),
  });
}

async function decryptField(encrypted: string): Promise<string> {
  const { ciphertext, iv, tag } = JSON.parse(encrypted);
  const key = await getFieldEncryptionKey();
  return aesGcmDecrypt(key, base64Decode(iv), base64Decode(ciphertext), base64Decode(tag));
}
```

### Colunas Alvo (v1.1)

| Tabela | Coluna | Razão |
|--------|--------|-------|
| `digital_twins` | `data` | Perfil detalhado do aprendiz |
| `memories` | `content` | Conteúdo pedagógico pessoal |
| `learners` | `metadata` | Extensões futuras PII |

**Não encriptar**: IDs, timestamps, scores numéricos (necessários para índices e agregações).

### Repositório Transparente

```typescript
async function mapToMemory(row: MemoryRow): Promise<MemoryRecord> {
  const content = row.content.startsWith('{')
    ? await decryptField(row.content)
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

## Gestão de Chaves

```mermaid
flowchart TD
    A[App Install] --> B{Chave existe?}
    B -->|Não| C[Gerar 256-bit key]
    C --> D[SecureStore / Keystore]
    B -->|Sim| E[Ler chave]
    D --> F[Abrir DB]
    E --> F
```

| Plataforma | Storage |
|------------|---------|
| iOS | Keychain via expo-secure-store |
| Android | Keystore via expo-secure-store |

**Regra**: chave nunca em MMKV, AsyncStorage ou logs.

---

## Encriptação de Backups (Fase 2)

```typescript
export interface EncryptedBackupOptions extends BackupOptions {
  password: string;
}

// PBKDF2-SHA256, 100k iterations, salt 16 bytes
async function encryptBackup(zipPath: string, password: string): Promise<string> {
  const salt = await getRandomBytes(16);
  const key = await pbkdf2(password, salt, 100_000, 32);
  // AES-256-GCM do ficheiro zip
  return outputPath;
}
```

---

## Impacto em Performance

| Operação | Overhead SQLCipher | Overhead field-level |
|----------|-------------------|----------------------|
| SELECT simples | +5–10% | +2% (só colunas encriptadas) |
| INSERT | +10–15% | +5% por campo |
| Full table scan | +15% | N/A |
| Embedding search | Sem impacto (BLOB não encriptado em v1.1) | — |

---

## UI — Opt-in SQLCipher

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
└─────────────────────────────┘
```

---

## Compliance

- **RGPD**: dados no dispositivo; utilizador controla backup.
- **Minimização**: MVP não recolhe email/telefone.
- **Direito ao apagar**: `DELETE FROM learners` + CASCADE ou uninstall app.

---

## Testes

```typescript
describe('Field encryption', () => {
  it('round-trip encrypt/decrypt', async () => {
    const plain = 'O aluno tem dificuldade em grammar';
    const encrypted = await encryptField(plain);
    expect(encrypted).not.toContain('grammar');
    const decrypted = await decryptField(encrypted);
    expect(decrypted).toBe(plain);
  });

  it('lê plaintext legacy sem decrypt', async () => {
    const row = { content: 'plaintext antigo' };
    const memory = await mapToMemory(row);
    expect(memory.content).toBe('plaintext antigo');
  });
});
```

---

## Próximo Documento

[09_Data_Flow.md](./09_Data_Flow.md) — diagramas de fluxo de dados.
