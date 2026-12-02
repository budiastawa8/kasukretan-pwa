/**
 * Akses database desa dari aplikasi: setiap query dikirim ke API server
 * (/api/sql/*) dan diperiksa hak aksesnya di sana (server/policy.ts).
 */

import { StaffApiDatabase, type SqlStatement } from "../staff-api";
import { invalidateQueryCache } from "../query-cache";

export default class Database {
  private constructor(private readonly api: StaffApiDatabase) {}

  /** Memeriksa server terjangkau (/api/health) sebelum dipakai. */
  static async load(): Promise<Database> {
    return new Database(await StaffApiDatabase.load());
  }

  async execute(sql: string, bind?: unknown[]): Promise<{ rowsAffected: number }> {
    try {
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
      return await this.api.batch(statements);
    } finally {
      invalidateQueryCache();
    }
  }

  async select<T>(sql: string, bind?: unknown[]): Promise<T> {
    return this.api.select<T>(sql, bind);
  }

  async close(): Promise<void> {
    invalidateQueryCache();
  }
}
