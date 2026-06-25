export interface SqlCipherConfig {
  readonly enabled: boolean;
  readonly key?: string;
}

export interface ISqlCipherAdapter {
  isSupported(): Promise<boolean>;
  applyKey(connection: import('./connection.js').SqliteConnection, key: string): Promise<void>;
  resolveDeviceKey(): Promise<string | null>;
}

/** No-op adapter when SQLCipher native module is not linked. */
export class PlainSqliteAdapter implements ISqlCipherAdapter {
  async isSupported(): Promise<boolean> {
    return false;
  }

  async applyKey(
    _connection: import('./connection.js').SqliteConnection,
    _key: string,
  ): Promise<void> {
    // Plain SQLite — encryption skipped until native SQLCipher is linked.
  }

  async resolveDeviceKey(): Promise<string | null> {
    return null;
  }
}

let adapter: ISqlCipherAdapter = new PlainSqliteAdapter();

export function setSqlCipherAdapter(next: ISqlCipherAdapter): void {
  adapter = next;
}

export function getSqlCipherAdapter(): ISqlCipherAdapter {
  return adapter;
}
