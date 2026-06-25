import type { SqliteConnection } from './connection.js';
import { getSqlCipherAdapter } from './sqlcipher-adapter.js';

export interface SecureDatabaseOptions {
  readonly encryptionKey?: string;
  readonly useDeviceKey?: boolean;
}

export async function applySqlCipherIfConfigured(
  connection: SqliteConnection,
  options: SecureDatabaseOptions = {},
): Promise<{ encrypted: boolean }> {
  const cipher = getSqlCipherAdapter();
  const supported = await cipher.isSupported();

  let key = options.encryptionKey;
  if (!key && options.useDeviceKey) {
    key = (await cipher.resolveDeviceKey()) ?? undefined;
  }

  if (!key || !supported) {
    return { encrypted: false };
  }

  await cipher.applyKey(connection, key);
  return { encrypted: true };
}
