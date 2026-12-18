/**
 * Akses database desa dari aplikasi: setiap query dikirim ke API server
 * (/api/sql/*) dan diperiksa hak aksesnya di sana (server/policy.ts).
 */

import { StaffApiDatabase, type SqlStatement } from "../staff-api";
import { invalidateQueryCache } from "../query-cache";
import { isLikelyNetworkError, storedSessionUser } from "../offline/network-error";
import { isReplicaReady, loadReplica, replicaMilikUser, replicaSelect } from "../offline/petugas-replica";

/** Replika lokal boleh dipakai: akun petugas yang sama dengan yang mengunduh. */
export async function replikaTersedia(): Promise<boolean> {
  const u = storedSessionUser();
  if (!u || u.peran !== "petugas") return false;
  if (!isReplicaReady() && !(await loadReplica())) return false;
  return replicaMilikUser(u.id);
}

const PESAN_OFFLINE = "Tidak dapat terhubung ke server. Periksa koneksi internet.";

export default class Database {
  private constructor(private readonly api: StaffApiDatabase | null) {}

  /** Mode offline: baca dari replika lokal, tulis ditolak (pembayaran lewat antrian). */
  static offline(): Database {
    return new Database(null);
  }

  /** Memeriksa server terjangkau (/api/health) sebelum dipakai. */
  static async load(): Promise<Database> {
    return new Database(await StaffApiDatabase.load());
  }

  async execute(sql: string, bind?: unknown[]): Promise<{ rowsAffected: number }> {
    try {
      if (!this.api) throw new Error(PESAN_OFFLINE);
      return await this.api.execute(sql, bind);
    } finally {
      invalidateQueryCache();
    }
  }

  /**
   * Beberapa perintah tulis dalam satu transaksi: semua tersimpan, atau tidak sama
   * sekali. Lakukan semua validasi/SELECT dulu, lalu kirim tulisannya lewat sini.
   */
  async batch(statements: SqlStatement[]): Promise<{ rowsAffected: number }[]> {
    try {
      if (!this.api) throw new Error(PESAN_OFFLINE);
      return await this.api.batch(statements);
    } finally {
      invalidateQueryCache();
    }
  }

  async select<T>(sql: string, bind?: unknown[]): Promise<T> {
    if (!this.api) return replicaSelect<T>(sql, bind);
    try {
      return await this.api.select<T>(sql, bind);
    } catch (err) {
      // Sinyal hilang di tengah jalan: petugas tetap bisa membaca dari data yang sudah diunduh.
      if (isLikelyNetworkError(err) && (await replikaTersedia())) return replicaSelect<T>(sql, bind);
      throw err;
    }
  }

  async close(): Promise<void> {
    invalidateQueryCache();
  }
}
