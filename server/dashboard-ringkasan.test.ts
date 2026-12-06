import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Client } from "@libsql/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fileUrl, initSchema } from "../scripts/lib/db-tools";
import { createDbClient, rowsToObjects } from "./db";
import { authorizeSql, type Role } from "./policy";
import { convertSql } from "./sql-convert";

/**
 * Menjalankan servis dashboard terhadap SQLite sungguhan lewat jalur yang sama dengan
 * produksi (convertSql + authorizeSql per peran), supaya query baru dipastikan lolos policy.
 */
const state: { client: Client | null; dipakai: string[] } = { client: null, dipakai: [] };

vi.mock("../src/lib/db/client", () => ({
  getDb: async () => ({
    async select(sql: string, bind?: unknown[]) {
      state.dipakai.push(sql);
      const { sql: s, args } = convertSql(sql, bind ?? []);
      return rowsToObjects(await state.client!.execute({ sql: s, args }));
    },
    async execute() {
      throw new Error("dashboard tidak boleh menulis");
    },
  }),
}));

import { getDashboardRingkasan, rentangBulan } from "../src/lib/services/dashboard-ringkasan";
import { invalidateQueryCache } from "../src/lib/query-cache";

const dir = mkdtempSync(join(tmpdir(), "kasukretan-dashboard-"));

beforeAll(async () => {
  state.client = await createDbClient({ url: fileUrl(join(dir, "dashboard.db")) });
  await initSchema(state.client, () => {});
  const c = state.client;
  const now = new Date();
  const bulanIni = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-10`;

  await c.execute(`PRAGMA foreign_keys = OFF`);
  await c.execute(
    `INSERT INTO akun_keuangan (id, nama, jenis, aktif) VALUES ('a1', 'Kas Desa', 'kas', 1)`
  );
  await c.execute(`INSERT INTO pos_pemasukan (id, nama) VALUES ('pp1', 'Donasi')`);
  await c.execute(`INSERT INTO pos_biaya (id, nama) VALUES ('pb1', 'Upacara')`);
  await c.execute(`INSERT INTO penduduk (id, nama_lengkap, jenis_kelamin) VALUES ('pd1', 'I Wayan Uji', 'L')`);
  await c.execute({
    sql: `INSERT INTO transaksi_pemasukan (id, akun_keuangan_id, tanggal, keterangan) VALUES ('tm1', 'a1', ?, 'Donasi bulan ini')`,
    args: [bulanIni],
  });
  await c.execute(
    `INSERT INTO transaksi_pemasukan_pos (id, transaksi_id, pos_pemasukan_id, jumlah) VALUES ('tmp1', 'tm1', 'pp1', 150000)`
  );
  await c.execute({
    sql: `INSERT INTO transaksi_pemasukan (id, akun_keuangan_id, tanggal, keterangan) VALUES ('tm0', 'a1', '2020-01-05', 'Lama')`,
    args: [],
  });
  await c.execute(
    `INSERT INTO transaksi_pemasukan_pos (id, transaksi_id, pos_pemasukan_id, jumlah) VALUES ('tmp0', 'tm0', 'pp1', 999999)`
  );
  await c.execute({
    sql: `INSERT INTO transaksi_pengeluaran (id, akun_keuangan_id, tanggal, keterangan) VALUES ('tk1', 'a1', ?, 'Beli kain')`,
    args: [bulanIni],
  });
  await c.execute(
    `INSERT INTO transaksi_pengeluaran_pos (id, transaksi_id, pos_biaya_id, jumlah) VALUES ('tkp1', 'tk1', 'pb1', 40000)`
  );
  await c.execute({
    sql: `INSERT INTO krama (id, nomor_kartu, jenis_kartu, desa_adat_id, banjar_id, klasifikasi_krama_id, kepala_penduduk_id, tanggal_terdaftar)
          VALUES ('k1', 'K-1', 'mipil', 'd1', 'b1', (SELECT id FROM klasifikasi_krama WHERE kode = 'MIPIL'), 'pd1', '2020-01-01')`,
    args: [],
  });
  await c.execute({
    sql: `INSERT INTO paturunan_pembayaran (id, krama_id, iuran_id, jumlah, tanggal, tanggal_setor)
          VALUES ('pay1', 'k1', 'iu1', 25000, ?, ?)`,
    args: [bulanIni, bulanIni],
  });
  await c.execute({
    sql: `INSERT INTO dudukan_pembayaran (id, krama_id, tahun, bulan, jumlah, tanggal)
          VALUES ('dud1', 'k1', 2026, 1, 10000, ?)`,
    args: [bulanIni],
  });
});

afterAll(() => {
  state.client?.close();
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    /* berkas .db kadang masih terkunci di Windows */
  }
});

describe("rentangBulan", () => {
  it("bulan biasa", () => {
    expect(rentangBulan(2026, 3)).toEqual({ tahun: 2026, bulan: 3, awal: "2026-03-01", akhir: "2026-04-01" });
  });
  it("Desember pindah ke Januari tahun berikutnya", () => {
    expect(rentangBulan(2026, 12)).toMatchObject({ awal: "2026-12-01", akhir: "2027-01-01" });
  });
});

describe("getDashboardRingkasan", () => {
  it("menghitung pemasukan, pengeluaran, dan aktivitas", async () => {
    invalidateQueryCache();
    state.dipakai = [];
    const r = await getDashboardRingkasan({ paksaMuatUlang: true });

    // 150.000 (transaksi) + 25.000 (paturunan sudah disetor); transaksi 2020 tidak ikut.
    expect(r.pemasukan_bulan).toBe(175000);
    expect(r.pengeluaran_bulan).toBe(40000);
    expect(r.aktivitas.length).toBeGreaterThan(0);
    expect(r.aktivitas.length).toBeLessThanOrEqual(8);
    const jenis = new Set(r.aktivitas.map((a) => a.jenis));
    expect(jenis.has("paturunan")).toBe(true);
    expect(jenis.has("pengeluaran")).toBe(true);
    const bayar = r.aktivitas.find((a) => a.jenis === "paturunan");
    expect(bayar?.label).toBe("I Wayan Uji");
    expect(r.aktivitas.find((a) => a.jenis === "pemasukan")?.jumlah).toBe(150000);
  });

  it("semua query lolos authorizeSql untuk peran yang melihat dashboard", async () => {
    expect(state.dipakai.length).toBeGreaterThan(0);
    const peran: Role[] = ["admin", "operator", "keuangan", "prajuru"];
    for (const role of peran) {
      for (const sql of state.dipakai) {
        const d = authorizeSql(role, sql);
        expect(d.allow, `${role}: ${sql.slice(0, 80)}`).toBe(true);
      }
    }
  });
});
