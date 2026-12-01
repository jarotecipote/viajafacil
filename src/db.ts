import * as SQLite from 'expo-sqlite';

export type Trip = {
  id: number;
  name: string;
  destination: string;
  startDate: string; // AAAA-MM-DD
  endDate: string; // AAAA-MM-DD
  travelers: number;
  budget: number | null;
  description: string | null;
  createdAt: string;
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('viajafacil.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS trips (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          destination TEXT NOT NULL,
          startDate TEXT NOT NULL,
          endDate TEXT NOT NULL,
          travelers INTEGER NOT NULL DEFAULT 1,
          budget REAL,
          description TEXT,
          createdAt TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

export async function listTrips(): Promise<Trip[]> {
  const db = await getDb();
  return db.getAllAsync<Trip>('SELECT * FROM trips ORDER BY startDate ASC');
}

export async function getTrip(id: number): Promise<Trip | null> {
  const db = await getDb();
  return db.getFirstAsync<Trip>('SELECT * FROM trips WHERE id = ?', [id]);
}

export async function createTrip(t: Omit<Trip, 'id' | 'createdAt'>): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO trips (name, destination, startDate, endDate, travelers, budget, description, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [t.name, t.destination, t.startDate, t.endDate, t.travelers, t.budget, t.description, new Date().toISOString()]
  );
  return r.lastInsertRowId;
}

export async function deleteTrip(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM trips WHERE id = ?', [id]);
}
