import schemaSql from "./schema.sql?raw";
import Database from "./database";
import { probeStaffApi } from "../staff-api";
import { ensureDudukanKeringananTable, setDbInstance } from "./client";
import { runMasterDataMigrations } from "./migrations";

/**
 * Perbarui berkas .db (mis. backup desktop lama) ke skema baseline sebelum restore.
 * Migrasi bernomor server/migrations.ts dijalankan server setelah restore selesai.
 */
export async function applySchemaMigrations(db: Database): Promise<void> {
  // Komentar blok /* … */ di schema.sql memuat ";" — wajib dibuang sebelum split (sama dengan db-tools).
  const parts = schemaSql
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/--[^\n]*/g, "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of parts) {
    await db.execute(stmt);
  }
  await runMasterDataMigrations(db);
  await ensureDudukanKeringananTable(db);
}

/** Siapkan koneksi API setelah login (skema dan migrasi diurus server). */
export async function initStaffDatabase(): Promise<void> {
  const ok = await probeStaffApi(true);
  if (!ok) {
    throw new Error("Server tidak dapat dijangkau. Periksa koneksi internet lalu coba lagi.");
  }
  setDbInstance(await Database.load());
  /* Prefetch master agar filter halaman pertama tidak menunggu round-trip baru. */
  void import("../services/master")
    .then((m) => m.prefetchMasterLists())
    .catch(() => {
      /* login belum / RBAC — halaman akan memuat ulang sendiri */
    });
}
