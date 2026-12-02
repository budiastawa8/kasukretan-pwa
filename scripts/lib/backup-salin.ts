import { rmSync } from "node:fs";
import { createClient } from "@libsql/client";
import { createDbClient } from "../../server/db.js";
import { copyDatabase } from "./db-tools.js";

/**
 * Salin database desa (Turso / file) ke berkas SQLite `path`.
 *
 * Salinan dibuat di memori lalu ditulis dengan VACUUM INTO, yang langsung menutup
 * berkasnya — di Windows koneksi libsql ke berkas baru baru melepas kunci saat proses
 * selesai, sehingga berkas sementara tidak bisa dihapus bila ditulis langsung.
 * Gagal (dan tidak meninggalkan berkas) bila salinan tidak lolos integrity_check.
 */
export async function salinDatabaseKeBerkas(url: string, token: string | undefined, path: string): Promise<void> {
  rmSync(path, { force: true });
  const source = await createDbClient({ url, authToken: token || undefined });
  const memory = createClient({ url: ":memory:" });
  try {
    await copyDatabase(source, memory, () => {});
    const check = await memory.execute(`PRAGMA integrity_check`);
    if (String(check.rows[0]?.[0]) !== "ok") throw new Error("salinan database gagal integrity_check");
    const tables = await memory.execute(`SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'`);
    if (Number(tables.rows[0]?.[0] ?? 0) === 0) throw new Error("database kosong (tidak ada tabel)");
    await memory.execute({ sql: `VACUUM INTO ?`, args: [path] });
  } finally {
    source.close();
    memory.close();
  }
}

/** Hapus berkas, dengan coba ulang singkat bila Windows masih menguncinya. */
export function hapusBerkas(path: string): void {
  rmSync(path, { force: true, recursive: true, maxRetries: 10, retryDelay: 200 });
}

/** Pesan error aman dicetak: buang token yang mungkin ikut di URL. */
export function pesanAman(err: unknown): string {
  return String((err as Error)?.message ?? err).replace(/authToken=[^\s&]+/g, "authToken=***");
}
