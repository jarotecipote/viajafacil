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
        CREATE TABLE IF NOT EXISTS places (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          tripId INTEGER NOT NULL,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'otro',
          address TEXT,
          notes TEXT,
          latitude REAL,
          longitude REAL,
          source TEXT NOT NULL DEFAULT 'manual',
          isFavorite INTEGER NOT NULL DEFAULT 0,
          visited INTEGER NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL,
          FOREIGN KEY (tripId) REFERENCES trips(id) ON DELETE CASCADE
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
  await db.runAsync('DELETE FROM places WHERE tripId = ?', [id]);
  await db.runAsync('DELETE FROM trips WHERE id = ?', [id]);
}

export type Place = {
  id: number;
  tripId: number;
  name: string;
  category: string;
  address: string | null;
  notes: string | null;
  latitude: number | null;
  longitude: number | null;
  source: string;
  isFavorite: number;
  visited: number;
  createdAt: string;
};

export type PlaceInput = {
  name: string;
  category: string;
  address: string | null;
  notes: string | null;
};

export async function listPlaces(tripId: number): Promise<Place[]> {
  const db = await getDb();
  return db.getAllAsync<Place>('SELECT * FROM places WHERE tripId = ? ORDER BY createdAt ASC', [tripId]);
}

export async function countPlaces(): Promise<Record<number, number>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ tripId: number; n: number }>('SELECT tripId, COUNT(*) AS n FROM places GROUP BY tripId');
  const out: Record<number, number> = {};
  rows.forEach((r) => (out[r.tripId] = r.n));
  return out;
}

export async function getPlace(id: number): Promise<Place | null> {
  const db = await getDb();
  return db.getFirstAsync<Place>('SELECT * FROM places WHERE id = ?', [id]);
}

export async function createPlace(tripId: number, p: PlaceInput): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO places (tripId, name, category, address, notes, source, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [tripId, p.name, p.category, p.address, p.notes, 'manual', new Date().toISOString()]
  );
  return r.lastInsertRowId;
}

export async function updatePlace(id: number, p: PlaceInput) {
  const db = await getDb();
  await db.runAsync('UPDATE places SET name = ?, category = ?, address = ?, notes = ? WHERE id = ?', [p.name, p.category, p.address, p.notes, id]);
}

export async function deletePlace(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM places WHERE id = ?', [id]);
}
