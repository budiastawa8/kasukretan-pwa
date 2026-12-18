import Database, { replikaTersedia } from "./database";
import { isStaffApiReady, probeStaffApi } from "../staff-api";

export class ServerUnreachableError extends Error {
  constructor() {
    super("Server tidak dapat dijangkau. Periksa koneksi internet lalu muat ulang aplikasi.");
    this.name = "ServerUnreachableError";
  }
}

let dbInstance: Database | null = null;
let dbOffline: Database | null = null;

export function setDbInstance(db: Database): void {
  dbInstance = db;
}

/**
 * Tabel keringanan Dudukan — dipakai saat memperbarui berkas .db lama sebelum
 * restore (lihat db/init.ts applySchemaMigrations).
 */
export async function ensureDudukanKeringananTable(db: Pick<Database, "execute">): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS dudukan_keringanan (
      id TEXT PRIMARY KEY,
      krama_id TEXT NOT NULL REFERENCES krama(id),
      tahun INTEGER NOT NULL,
      bulan INTEGER NOT NULL,
      jumlah REAL NOT NULL,
      tanggal TEXT NOT NULL,
      petugas_id TEXT REFERENCES tim_kasukretan(id),
      keterangan TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (krama_id, tahun, bulan)
    )
  `);
  await db.execute(`
    CREATE INDEX IF NOT EXISTS idx_dudukan_keringanan_periode
      ON dudukan_keringanan (tahun, bulan, krama_id)
  `);
}

/** Koneksi ke database desa lewat API. Skema & migrasi diurus server. */
export async function getDb(): Promise<Database> {
  if (!isStaffApiReady()) {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    if (offline || !(await probeStaffApi(true))) {
      // Petugas dengan data lapangan terunduh: lanjut offline (hanya baca).
      if (await replikaTersedia()) return (dbOffline ??= Database.offline());
      throw new ServerUnreachableError();
    }
    dbInstance = null;
  }
  if (!dbInstance) dbInstance = await Database.load();
  return dbInstance;
}
