import type { SqliteConnection } from './connection.js';
import type { ISqlCipherAdapter } from './sqlcipher-adapter.js';

const SECURE_STORE_KEY = 'cognilearn.sqlcipher.device_key';
const SECURE_STORE_AVAILABLE_KEY = 'cognilearn.sqlcipher.enabled';

type SecureStoreModule = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

async function loadSecureStore(): Promise<SecureStoreModule | null> {
  try {
    const mod = await import('expo-secure-store');
    return mod as SecureStoreModule;
  } catch {
    return null;
  }
}

function generateDeviceKey(): string {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

declare global {
  // Set true when using a custom expo-sqlite build with SQLCipher.
  // eslint-disable-next-line no-var
  var __COGNILEARN_SQLCIPHER_ENABLED__: boolean | undefined;
}

/**
 * SQLCipher adapter for Expo — stores key in SecureStore and applies PRAGMA key
 * when the native SQLite build supports encryption.
 */
export class ExpoSqlCipherAdapter implements ISqlCipherAdapter {
  private pendingConnection: SqliteConnection | null = null;

  async isSupported(): Promise<boolean> {
    if (globalThis.__COGNILEARN_SQLCIPHER_ENABLED__ === true) {
      return true;
    }

    try {
      const SQLite = await import('expo-sqlite');
      const probe = await SQLite.openDatabaseAsync(':memory:');
      await probe.execAsync(`PRAGMA key = "x'${'00'.repeat(32)}'"`);
      const row = await probe.getFirstAsync<{ cipher_version: string }>(
        'PRAGMA cipher_version',
      );
      await probe.closeAsync();
      return Boolean(row?.cipher_version);
    } catch {
      return false;
    }
  }

  async applyKey(connection: SqliteConnection, key: string): Promise<void> {
    const escaped = key.replace(/'/g, "''");
    await connection.exec(`PRAGMA key = '${escaped}'`);
    await connection.getFirst('SELECT count(*) AS c FROM sqlite_master');
  }

  async resolveDeviceKey(): Promise<string | null> {
    const secureStore = await loadSecureStore();
    if (!secureStore) {
      return null;
    }

    const existing = await secureStore.getItemAsync(SECURE_STORE_KEY);
    if (existing) {
      return existing;
    }

    const key = generateDeviceKey();
    await secureStore.setItemAsync(SECURE_STORE_KEY, key);
    await secureStore.setItemAsync(SECURE_STORE_AVAILABLE_KEY, '1');
    return key;
  }

  async clearDeviceKey(): Promise<void> {
    const secureStore = await loadSecureStore();
    if (!secureStore) return;
    await secureStore.deleteItemAsync(SECURE_STORE_KEY);
    await secureStore.deleteItemAsync(SECURE_STORE_AVAILABLE_KEY);
  }
}

export async function registerExpoSqlCipherAdapter(): Promise<ExpoSqlCipherAdapter> {
  const { setSqlCipherAdapter } = await import('./sqlcipher-adapter.js');
  const adapter = new ExpoSqlCipherAdapter();
  setSqlCipherAdapter(adapter);
  return adapter;
}
