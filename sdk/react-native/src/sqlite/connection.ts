import type { SQLiteDatabase } from 'expo-sqlite';
import * as SQLite from 'expo-sqlite';

import { applySqlCipherIfConfigured, type SecureDatabaseOptions } from './secure-connection.js';
import { getSqlCipherAdapter } from './sqlcipher-adapter.js';

export interface SqliteConnection {
  readonly db: SQLiteDatabase;
  exec(sql: string): Promise<void>;
  getFirst<T>(sql: string, ...params: (string | number | null)[]): Promise<T | null>;
  run(sql: string, ...params: (string | number | null)[]): Promise<void>;
}

export interface OpenDatabaseOptions extends SecureDatabaseOptions {
  readonly dbName?: string;
}

const BOOTSTRAP_SQL = `
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS bootstrap_meta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
`;

export async function openCogniLearnDatabase(
  dbNameOrOptions: string | OpenDatabaseOptions = 'cognilearn.db',
): Promise<SqliteConnection> {
  const options =
    typeof dbNameOrOptions === 'string' ? { dbName: dbNameOrOptions } : dbNameOrOptions;
  const dbName = options.dbName ?? 'cognilearn.db';

  const db = await SQLite.openDatabaseAsync(dbName);
  const connection: SqliteConnection = {
    db,
    exec: (sql) => db.execAsync(sql),
    getFirst: async <T>(sql: string, ...params: (string | number | null)[]) => {
      const row = await db.getFirstAsync<T>(sql, params);
      return row ?? null;
    },
    run: async (sql: string, ...params: (string | number | null)[]) => {
      await db.runAsync(sql, params);
    },
  };

  const cipher = getSqlCipherAdapter();
  if (options.encryptionKey && (await cipher.isSupported())) {
    await cipher.applyKey(options.encryptionKey);
  }

  await connection.exec(BOOTSTRAP_SQL);
  await applySqlCipherIfConfigured(connection, options);

  return connection;
}
