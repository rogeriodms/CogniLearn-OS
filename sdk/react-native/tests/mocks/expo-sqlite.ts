export type SQLiteDatabase = {
  execAsync: (sql: string) => Promise<void>;
  getFirstAsync: <T>(sql: string, params?: unknown[]) => Promise<T | null>;
  runAsync: (sql: string, params?: unknown[]) => Promise<void>;
};

const databases = new Map<string, SQLiteDatabase>();

function createMockDb(): SQLiteDatabase {
  return {
    execAsync: async () => undefined,
    getFirstAsync: async () => null,
    runAsync: async () => undefined,
  };
}

export async function openDatabaseAsync(name: string): Promise<SQLiteDatabase> {
  const existing = databases.get(name);
  if (existing) return existing;
  const db = createMockDb();
  databases.set(name, db);
  return db;
}
