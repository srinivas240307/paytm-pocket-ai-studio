import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

let db: DatabaseSync | undefined;
// A single-file database. Serverless hosts such as Vercel only allow /tmp,
// which is wiped between instances: use a hosted database there.
export function sql() {
  if (db) return db;
  const path =
    process.env.POCKET_DB ||
    (process.env.VERCEL ? "/tmp/pocket.db" : ".data/pocket.db");
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL, mobile TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL, profile TEXT NOT NULL, wallet TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user TEXT NOT NULL,
      expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS flows(id TEXT PRIMARY KEY, data TEXT NOT NULL,
      expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS hits(key TEXT NOT NULL, at INTEGER NOT NULL);
  `);
  return db;
}
