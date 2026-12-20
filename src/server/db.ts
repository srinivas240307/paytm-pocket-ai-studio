import { AsyncLocalStorage } from "node:async_hooks";
import { createClient, type Transaction, type InValue } from "@libsql/client";
import { simulated } from "./deliver";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export class StorageUnavailable extends Error {}
export function databaseConfig(env: NodeJS.ProcessEnv = process.env) {
  const url = env.TURSO_DATABASE_URL,
    authToken = env.TURSO_AUTH_TOKEN;
  if (url || authToken || env.VERCEL) {
    if (!url || !/^(libsql|https):\/\//.test(url) || !authToken)
      throw new StorageUnavailable();
    return { url, authToken };
  }
  const file = env.POCKET_DB || ".data/pocket.db";
  return {
    url: "file:" + file + (file !== ":memory:" && simulated() ? ".demo" : ""),
  };
}
const migration = [
  "CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, mobile TEXT UNIQUE NOT NULL, password TEXT NOT NULL, profile TEXT NOT NULL, wallet TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS flows(id TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS hits(key TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS hits_lookup ON hits(key,at)",
  "CREATE INDEX IF NOT EXISTS hits_expiry ON hits(at)",
  "CREATE TABLE IF NOT EXISTS upi(user TEXT PRIMARY KEY, vpa TEXT UNIQUE, data TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY)",
  "INSERT OR IGNORE INTO migrations VALUES (1)",
];
async function connect() {
  const config = databaseConfig();
  if (config.url.startsWith("file:"))
    mkdirSync(dirname(config.url.slice(5)), { recursive: true });
  const client = createClient(config);
  try {
    await client.batch(migration, "write");
    return client;
  } catch (e) {
    client.close();
    throw e;
  }
}
let ready: ReturnType<typeof connect> | undefined;
const get = () =>
  (ready ??= connect().catch((e) => {
    ready = undefined;
    throw e;
  }));
const active = new AsyncLocalStorage<Transaction>();
export async function run(sql: string, ...args: InValue[]) {
  const connection = active.getStore() ?? (await get());
  return connection.execute({ sql, args });
}
export async function one(sql: string, ...args: InValue[]) {
  return (await run(sql, ...args)).rows[0] as
    Record<string, unknown> | undefined;
}
// SQLite has one writer. Queue work within each worker and use a database
// write transaction for isolation across workers and deployments.
let queue = Promise.resolve();
export async function atomic<T>(fn: () => Promise<T>): Promise<T> {
  if (active.getStore()) return fn();
  const work = queue.then(async () => {
    const tx = await (await get()).transaction("write");
    try {
      const result = await active.run(tx, fn);
      await tx.commit();
      return result;
    } catch (e) {
      if (!tx.closed) await tx.rollback();
      throw e;
    } finally {
      tx.close();
    }
  });
  queue = work.then(
    () => {},
    () => {},
  );
  return work;
}
