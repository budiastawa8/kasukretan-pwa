import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Client } from "@libsql/client";
import { afterAll, describe, expect, it } from "vitest";
import { fileUrl, initSchema } from "../scripts/lib/db-tools";
import { createDbClient, rowsToObjects } from "./db";
import { MIGRATIONS, runMigrations, type MigrationDb } from "./migrations";

/**
 * Hash baseline beku. Bila test ini gagal karena Anda mengubah salah satu berkas:
 * kembalikan perubahannya, lalu tulis perubahan skema sebagai entri baru di
 * server/migrations.ts — database desa yang sudah berjalan tidak menjalankan
 * schema.sql maupun src/lib/db/migrations.ts lagi.
 */
const FROZEN: Record<string, string> = {
  "src/lib/db/schema.sql": "07a569bdfd4448f09f1f28edd03cbf0190a9f77c4b506fc51bff4d4fe164b0c1",
  "src/lib/db/migrations.ts": "8e7dbb177f024cc187e49405d2a21d739dd0d95c755103b5f4c3b6bb30fa2e5a",
};

function sha256(path: string): string {
  const text = readFileSync(path, "utf8").replace(/\r\n/g, "\n");
  return createHash("sha256").update(text).digest("hex");
}

const dir = mkdtempSync(join(tmpdir(), "kasukretan-migrasi-"));
const clients: Client[] = [];
let seq = 0;

afterAll(() => {
  for (const c of clients) c.close();
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    // Windows kadang masih mengunci berkas .db sesaat setelah ditutup; folder sementara saja.
  }
});

async function freshClient(): Promise<Client> {
  const c = await createDbClient({ url: fileUrl(join(dir, `db-${++seq}.db`)) });
  clients.push(c);
  return c;
}

function asMigrationDb(c: Client, counter?: { n: number }): MigrationDb {
  return {
    async execute(sql, args) {
      if (counter) counter.n++;
      await c.execute({ sql, args: (args ?? []) as never });
    },
    async select(sql, args) {
      if (counter) counter.n++;
      return rowsToObjects(await c.execute({ sql, args: (args ?? []) as never }));
    },
  };
}

async function applySchemaSql(c: Client): Promise<void> {
  const statements = readFileSync("src/lib/db/schema.sql", "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/--[^\n]*/g, "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const s of statements) await c.execute(s);
}

/** Tabel, kolom, dan indeks (tanpa objek internal SQLite). */
async function schemaSnapshot(c: Client): Promise<string[]> {
  const objects = rowsToObjects(
    await c.execute(`SELECT type, name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name`)
  );
  const out: string[] = [];
  for (const o of objects) {
    out.push(`${o.type}:${o.name}`);
    if (o.type !== "table") continue;
    for (const col of rowsToObjects(await c.execute(`PRAGMA table_info("${o.name}")`))) {
      out.push(`col:${o.name}.${col.name}`);
    }
  }
  return out.sort();
}

describe("baseline skema beku", () => {
  it.each(Object.keys(FROZEN))("%s tidak berubah — tambah migrasi di server/migrations.ts", (path) => {
    expect(sha256(path)).toBe(FROZEN[path]);
  });
});

describe("runMigrations", () => {
  it("id migrasi unik", () => {
    const ids = MIGRATIONS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("db:init menghasilkan skema yang sama dengan schema.sql + migrasi server", async () => {
    const viaInit = await freshClient();
    await initSchema(viaInit, () => {});

    const viaRuntime = await freshClient();
    await applySchemaSql(viaRuntime);
    await runMigrations(asMigrationDb(viaRuntime));

    // Bila berbeda: ada perubahan skema yang hanya ditulis di migrasi desktop lama.
    expect(await schemaSnapshot(viaRuntime)).toEqual(await schemaSnapshot(viaInit));
  });

  it("mencatat migrasi; panggilan berikutnya cukup satu query", async () => {
    const c = await freshClient();
    await applySchemaSql(c);
    expect(await runMigrations(asMigrationDb(c))).toEqual(MIGRATIONS.map((m) => m.id));

    const counter = { n: 0 };
    expect(await runMigrations(asMigrationDb(c, counter))).toEqual([]);
    expect(counter.n).toBe(1);
  });

  it("membuat indeks tanggal untuk dashboard", async () => {
    const c = await freshClient();
    await applySchemaSql(c);
    await runMigrations(asMigrationDb(c));
    const rs = await c.execute(`SELECT name FROM sqlite_master WHERE type = 'index'`);
    const nama = new Set(rs.rows.map((r) => String(r.name)));
    for (const idx of [
      "idx_dudukan_pembayaran_tanggal",
      "idx_transaksi_pemasukan_tanggal",
      "idx_transaksi_pengeluaran_tanggal",
      "idx_transaksi_pemasukan_pos_transaksi",
      "idx_transaksi_pengeluaran_pos_transaksi",
    ]) {
      expect(nama.has(idx)).toBe(true);
    }
  });

  it("menyusulkan objek yang hilang di database lama / hasil restore", async () => {
    const c = await freshClient();
    await initSchema(c, () => {});
    const lengkap = await schemaSnapshot(c);

    // Tiru database desa yang diimpor sebelum objek-objek ini ada.
    await c.execute(`DROP INDEX idx_krama_klasifikasi_status`);
    await c.execute(`DROP INDEX idx_krama_nomor_kartu_norm`);
    await c.execute(`DROP TABLE ringkasan_cache`);
    await c.execute(`ALTER TABLE pos_biaya DROP COLUMN is_system`);
    await c.execute(`ALTER TABLE desa_adat DROP COLUMN charge_biaya_admin_pemasih`);
    await c.execute(`ALTER TABLE desa_adat DROP COLUMN jenis_balu_ngempu_mipil_id`);
    await c.execute(`DROP INDEX idx_paturunan_pembayaran_setoran`);
    await c.execute(`DROP INDEX idx_paturunan_pembayaran_tanggal_setor`);
    await c.execute(`ALTER TABLE paturunan_pembayaran DROP COLUMN setoran_id`);
    await c.execute(`ALTER TABLE paturunan_pembayaran DROP COLUMN tanggal_setor`);
    await c.execute(`ALTER TABLE user DROP COLUMN tim_kasukretan_id`);
    await c.execute(`DROP TABLE schema_migrations`);

    expect(await runMigrations(asMigrationDb(c))).toEqual(MIGRATIONS.map((m) => m.id));
    expect(await schemaSnapshot(c)).toEqual(lengkap);
  });

  it("aman dijalankan ulang tanpa catatan (restore berkas .db tanpa schema_migrations)", async () => {
    const c = await freshClient();
    await initSchema(c, () => {});
    const akunSebelum = rowsToObjects(await c.execute(`SELECT COUNT(*) AS n FROM akun_keuangan`))[0]?.n;

    await c.execute(`DROP TABLE schema_migrations`);
    await runMigrations(asMigrationDb(c));

    const akunSesudah = rowsToObjects(await c.execute(`SELECT COUNT(*) AS n FROM akun_keuangan`))[0]?.n;
    expect(akunSesudah).toBe(akunSebelum);
  });
});

describe("0009-banjar-pada-pembayaran-dudukan", () => {
  it("mengisi banjar_id data lama dari petugas; petugas semua-banjar memakai banjar krama", async () => {
    const c = await freshClient();
    await c.executeMultiple(`
      CREATE TABLE tim_kasukretan (id TEXT PRIMARY KEY, banjar_id TEXT, jabatan TEXT);
      CREATE TABLE krama (id TEXT PRIMARY KEY, banjar_id TEXT);
      CREATE TABLE dudukan_pembayaran (id TEXT PRIMARY KEY, krama_id TEXT, petugas_id TEXT);
      INSERT INTO tim_kasukretan VALUES ('tA', 'bA', 'Kelian'), ('tK', 'bA', 'Ketua');
      INSERT INTO krama VALUES ('k1', 'bB');
      INSERT INTO dudukan_pembayaran VALUES
        ('d1', 'k1', 'tA'), ('d2', 'k1', 'tK'), ('d3', 'k1', NULL);
    `);
    const m = MIGRATIONS.find((x) => x.id === "0009-banjar-pada-pembayaran-dudukan")!;
    await m.up(asMigrationDb(c));
    await m.up(asMigrationDb(c)); // idempotent
    const rs = await c.execute(`SELECT id, banjar_id FROM dudukan_pembayaran ORDER BY id`);
    expect(rs.rows.map((r) => [r.id, r.banjar_id])).toEqual([
      ["d1", "bA"],
      ["d2", "bB"],
      ["d3", "bB"],
    ]);
  });
});

describe("0010-banjar-pada-pembayaran-paturunan", () => {
  it("mengisi banjar_id data lama dari petugas; petugas semua-banjar memakai banjar krama", async () => {
    const c = await freshClient();
    await c.executeMultiple(`
      CREATE TABLE tim_kasukretan (id TEXT PRIMARY KEY, banjar_id TEXT, jabatan TEXT);
      CREATE TABLE krama (id TEXT PRIMARY KEY, banjar_id TEXT);
      CREATE TABLE paturunan_pembayaran (id TEXT PRIMARY KEY, krama_id TEXT, petugas_id TEXT);
      INSERT INTO tim_kasukretan VALUES ('tA', 'bA', 'Kelian'), ('tB', 'bA', 'Bendahara Banjar');
      INSERT INTO krama VALUES ('k1', 'bB');
      INSERT INTO paturunan_pembayaran VALUES ('p1', 'k1', 'tA'), ('p2', 'k1', 'tB'), ('p3', 'k1', NULL);
    `);
    const mg = MIGRATIONS.find((x) => x.id === "0010-banjar-pada-pembayaran-paturunan")!;
    await mg.up(asMigrationDb(c));
    await mg.up(asMigrationDb(c));
    const rs = await c.execute(`SELECT id, banjar_id FROM paturunan_pembayaran ORDER BY id`);
    expect(rs.rows.map((r) => [r.id, r.banjar_id])).toEqual([["p1", "bA"], ["p2", "bB"], ["p3", "bB"]]);
  });
});
