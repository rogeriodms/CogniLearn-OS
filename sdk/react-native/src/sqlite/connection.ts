import type { SQLiteDatabase } from 'expo-sqlite';
import * as SQLite from 'expo-sqlite';

export interface SqliteConnection {
  readonly db: SQLiteDatabase;
  exec(sql: string): Promise<void>;
  getFirst<T>(sql: string, ...params: (string | number | null)[]): Promise<T | null>;
  run(sql: string, ...params: (string | number | null)[]): Promise<void>;
}

const BOOTSTRAP_SQL = `
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS bootstrap_meta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
`;

export async function openCogniLearnDatabase(dbName = 'cognilearn.db'): Promise<SqliteConnection> {
  const db = await SQLite.openDatabaseAsync(dbName);
  await db.execAsync(BOOTSTRAP_SQL);

  return {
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
}
