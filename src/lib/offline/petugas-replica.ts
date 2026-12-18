/**
 * Replika database lokal untuk petugas lapangan (SQLite via sql.js, disimpan di IndexedDB).
 * Diisi dari paket data yang diunduh sebelum turun lapangan; dipakai membaca saat
 * offline sehingga seluruh SQL layanan pengumpulan berjalan apa adanya.
 */

import type { Database as SqlJsDatabase, SqlValue } from "sql.js";
import { staffApiFetch } from "../staff-api";

const IDB_NAME = "kasukretan_petugas_replica";
const IDB_STORE = "kv";
const IDB_VERSION = 1;
const KEY_DB = "db";
const KEY_META = "meta";

export const PETUGAS_REPLICA_CHANGED_EVENT = "kasukretan:petugas-replica-changed";

export type PaketTabel = { name: string; columns: string[]; rows: unknown[][] };
export type PaketLapangan = {
  versi: number;
  dibuatAt: string;
  petugasId: string;
  userId: string;
  tabel: PaketTabel[];
};

export type ReplicaMeta = {
  unduhAt: number;
  userId: string;
  petugasId: string;
  ukuranBytes: number;
  jumlahKrama: number;
};

/** Setelah ini data dianggap lama dan petugas diingatkan mengunduh ulang. */
export const REPLICA_BASI_MS = 24 * 60 * 60 * 1000;

let db: SqlJsDatabase | null = null;
let meta: ReplicaMeta | null = null;
let loadPromise: Promise<boolean> | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function emitChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PETUGAS_REPLICA_CHANGED_EVENT));
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onerror = () => resolve(null);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const conn = await openIdb();
  if (!conn) return null;
  return new Promise((resolve) => {
    try {
      const req = conn.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(key);
      req.onerror = () => resolve(null);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.transaction?.addEventListener("complete", () => conn.close());
    } catch {
      conn.close();
      resolve(null);
    }
  });
}

async function idbSet(entries: Record<string, unknown>): Promise<void> {
  const conn = await openIdb();
  if (!conn) throw new Error("Penyimpanan lokal tidak tersedia di perangkat ini.");
  return new Promise((resolve, reject) => {
    try {
      const tx = conn.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      for (const [k, v] of Object.entries(entries)) store.put(v, k);
      tx.oncomplete = () => {
        conn.close();
        resolve();
      };
      tx.onerror = () => {
        conn.close();
        reject(tx.error ?? new Error("Gagal menyimpan data lapangan."));
      };
    } catch (e) {
      conn.close();
      reject(e);
    }
  });
}

async function idbClear(): Promise<void> {
  const conn = await openIdb();
  if (!conn) return;
  return new Promise((resolve) => {
    try {
      const tx = conn.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => {
        conn.close();
        resolve();
      };
      tx.onerror = () => {
        conn.close();
        resolve();
      };
    } catch {
      conn.close();
      resolve();
    }
  });
}

type SqlJsStatic = Awaited<ReturnType<typeof loadSqlJs>>;

/** Hanya untuk tes: pasang replika buatan sendiri. */
export function __pasangReplikaUntukTes(d: SqlJsDatabase | null, m: ReplicaMeta | null): void {
  db = d;
  meta = m;
}

async function loadSqlJs() {
  const [{ default: initSqlJs }, { default: wasmUrl }] = await Promise.all([
    import("sql.js"),
    import("sql.js/dist/sql-wasm.wasm?url"),
  ]);
  return initSqlJs({ locateFile: () => wasmUrl });
}

function q(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

/** Tabel tanpa tipe/constraint (data sudah divalidasi server) + indeks kunci. */
export function bangunReplika(SQL: SqlJsStatic, paket: PaketLapangan): SqlJsDatabase {
  const d = new SQL.Database();
  d.run("BEGIN");
  try {
    for (const t of paket.tabel) {
      if (!t.columns.length) continue;
      d.run(`CREATE TABLE ${q(t.name)} (${t.columns.map(q).join(", ")})`);
      if (t.columns.includes("id")) d.run(`CREATE INDEX ${q(`ix_${t.name}_id`)} ON ${q(t.name)} (id)`);
      if (t.columns.includes("krama_id")) {
        d.run(`CREATE INDEX ${q(`ix_${t.name}_krama`)} ON ${q(t.name)} (krama_id)`);
      }
      if (!t.rows.length) continue;
      const stmt = d.prepare(
        `INSERT INTO ${q(t.name)} (${t.columns.map(q).join(", ")}) VALUES (${t.columns.map(() => "?").join(", ")})`
      );
      for (const row of t.rows) stmt.run(row as SqlValue[]);
      stmt.free();
    }
    d.run("COMMIT");
  } catch (e) {
    d.run("ROLLBACK");
    d.close();
    throw e;
  }
  return d;
}

/** `$1` → `?1` (sql.js tidak memetakan `$1` ke bind array). */
export function normalisasiSqlReplika(sql: string): string {
  return sql.replace(/\$(\d+)/g, "?$1");
}

function normalisasiBind(bind: unknown[] | undefined): SqlValue[] {
  return (bind ?? []).map((v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (typeof v === "number" || typeof v === "string") return v;
    return String(v);
  });
}

function jumlahKrama(d: SqlJsDatabase): number {
  try {
    const r = d.exec("SELECT COUNT(*) FROM krama");
    return Number(r[0]?.values[0]?.[0] ?? 0);
  } catch {
    return 0;
  }
}

/** Muat replika dari IndexedDB ke memori (sekali; aman dipanggil berulang). */
export function loadReplica(): Promise<boolean> {
  if (db) return Promise.resolve(true);
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const [bytes, m] = await Promise.all([idbGet<Uint8Array>(KEY_DB), idbGet<ReplicaMeta>(KEY_META)]);
      if (!bytes || !m) return false;
      const SQL = await loadSqlJs();
      db = new SQL.Database(bytes);
      meta = m;
      return true;
    } catch {
      db = null;
      meta = null;
      return false;
    } finally {
      loadPromise = null;
    }
  })();
  return loadPromise;
}

export function isReplicaReady(): boolean {
  return db != null && meta != null;
}

export function getReplicaMeta(): ReplicaMeta | null {
  return meta;
}

export function isReplicaBasi(now = Date.now()): boolean {
  return !meta || now - meta.unduhAt > REPLICA_BASI_MS;
}

/** Replika hanya boleh dipakai oleh akun yang mengunduhnya. */
export function replicaMilikUser(userId: string | null | undefined): boolean {
  return Boolean(userId && meta && meta.userId === userId);
}

async function simpanSekarang(): Promise<void> {
  if (!db || !meta) return;
  const bytes = db.export();
  meta = { ...meta, ukuranBytes: bytes.byteLength };
  await idbSet({ [KEY_DB]: bytes, [KEY_META]: meta });
}

function jadwalkanSimpan(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void simpanSekarang().catch(() => {});
  }, 800);
}

export function replicaSelect<T>(sql: string, bind?: unknown[]): T {
  if (!db) throw new Error("Data lapangan belum diunduh. Unduh dulu saat ada sinyal.");
  const stmt = db.prepare(normalisasiSqlReplika(sql));
  try {
    stmt.bind(normalisasiBind(bind));
    const out: Record<string, unknown>[] = [];
    while (stmt.step()) out.push(stmt.getAsObject() as Record<string, unknown>);
    return out as T;
  } finally {
    stmt.free();
  }
}

/** Terapkan tulisan pembayaran (INSERT/DELETE) ke replika agar sisa tagihan ikut berubah. */
export function replicaExecute(sql: string, bind?: unknown[]): void {
  if (!db) return;
  try {
    db.run(normalisasiSqlReplika(sql), normalisasiBind(bind));
    jadwalkanSimpan();
  } catch {
    /* replika hanya cermin; kegagalan di sini tidak boleh menghalangi pembayaran */
  }
}

/** Unduh paket dari server lalu ganti replika. `terapkanAntrian` memasukkan ulang transaksi yang belum terkirim. */
export async function unduhPaketLapangan(
  userId: string,
  terapkanAntrian?: () => Promise<{ sql: string; bind: unknown[] }[]>
): Promise<ReplicaMeta> {
  const [res, SQL] = await Promise.all([
    staffApiFetch<{ ok: boolean; paket: PaketLapangan }>("/petugas/paket-lapangan"),
    loadSqlJs(),
  ]);
  if (!res.paket || !Array.isArray(res.paket.tabel)) throw new Error("Paket data lapangan tidak valid.");
  const baru = bangunReplika(SQL, res.paket);
  if (terapkanAntrian) {
    for (const w of await terapkanAntrian()) {
      try {
        baru.run(normalisasiSqlReplika(w.sql), normalisasiBind(w.bind));
      } catch {
        /* duplikat / sudah ada di paket */
      }
    }
  }
  const lama = db;
  db = baru;
  meta = {
    unduhAt: Date.now(),
    userId,
    petugasId: res.paket.petugasId,
    ukuranBytes: 0,
    jumlahKrama: jumlahKrama(baru),
  };
  try {
    await simpanSekarang();
  } catch (e) {
    db = lama;
    baru.close();
    throw e;
  }
  lama?.close();
  if (typeof navigator !== "undefined" && navigator.storage?.persist) {
    void navigator.storage.persist().catch(() => {});
  }
  emitChanged();
  return meta;
}

export async function clearReplica(): Promise<void> {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = null;
  db?.close();
  db = null;
  meta = null;
  await idbClear();
  emitChanged();
}
