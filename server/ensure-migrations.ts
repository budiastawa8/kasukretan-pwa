/**
 * Jalankan migrasi skema (`server/migrations.ts`) pada database cloud saat API dipakai.
 * Sekali per proses: setelah semua migrasi tercatat, cek berikutnya cukup satu SELECT.
 */

import { dbExecute, dbSelect } from "./db.js";
import { runMigrations, type MigrationDb } from "./migrations.js";

const serverDb: MigrationDb = {
  async execute(sql, args) {
    await dbExecute(sql, args);
  },
  select: (sql, args) => dbSelect(sql, args),
};

let ensurePromise: Promise<void> | null = null;

/** Idempoten; aman dipanggil tiap request (hanya sekali benar-benar jalan per cold start). */
export function ensureServerMigrations(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = runMigrations(serverDb).then(
      () => undefined,
      (err) => {
        ensurePromise = null;
        throw err;
      }
    );
  }
  return ensurePromise;
}

/** Setelah restore, isi database berganti — migrasi harus dicek ulang pada request berikutnya. */
export function resetServerMigrations(): void {
  ensurePromise = null;
}
