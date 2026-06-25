export interface SqlCipherConfig {
  readonly enabled: boolean;
  readonly key?: string;
}

export interface ISqlCipherAdapter {
  /** Returns true when the native SQLite build supports PRAGMA key / SQLCipher. */
  isSupported(): Promise<boolean>;
  /** Applies encryption key to an opened database connection. */
  applyKey(key: string): Promise<void>;
  /** Derives or loads a per-device encryption key (e.g. from SecureStore). */
  resolveDeviceKey(): Promise<string | null>;
}

/** No-op adapter when SQLCipher native module is not linked. */
export class PlainSqliteAdapter implements ISqlCipherAdapter {
  async isSupported(): Promise<boolean> {
    return false;
  }

  async applyKey(_key: string): Promise<void> {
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
