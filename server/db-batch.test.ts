import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const dir = mkdtempSync(join(tmpdir(), "kasukretan-batch-"));

beforeAll(() => {
  vi.stubEnv("TURSO_DATABASE_URL", `file:${join(dir, "batch.db").replace(/\\/g, "/")}`);
  vi.stubEnv("TURSO_AUTH_TOKEN", "");
});

afterAll(async () => {
  const { getClient } = await import("./db");
  (await getClient()).close();
  vi.unstubAllEnvs();
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    // Windows kadang masih mengunci berkas .db sesaat setelah ditutup.
  }
});

describe("dbBatchWrite", () => {
  it("menyimpan semua perintah dan mengembalikan rowsAffected per perintah", async () => {
    const { dbBatchWrite, dbExecute, dbSelect } = await import("./db");
    await dbExecute(`CREATE TABLE trx (id TEXT PRIMARY KEY, total REAL NOT NULL)`);
    await dbExecute(`CREATE TABLE trx_pos (id TEXT PRIMARY KEY, trx_id TEXT NOT NULL, jumlah REAL NOT NULL)`);

    const res = await dbBatchWrite([
      { sql: `INSERT INTO trx (id, total) VALUES (?, ?)`, bind: ["t1", 300] },
      { sql: `INSERT INTO trx_pos (id, trx_id, jumlah) VALUES (?, ?, ?)`, bind: ["p1", "t1", 100] },
      { sql: `INSERT INTO trx_pos (id, trx_id, jumlah) VALUES ($1, $2, $3)`, bind: ["p2", "t1", 200] },
      { sql: `UPDATE trx_pos SET jumlah = jumlah WHERE trx_id = ?`, bind: ["t1"] },
    ]);
    expect(res.map((r) => r.rowsAffected)).toEqual([1, 1, 1, 2]);
    expect(await dbSelect(`SELECT COUNT(*) AS n FROM trx_pos`)).toEqual([{ n: 2 }]);
  });

  it("satu perintah gagal → tidak ada yang tersimpan", async () => {
    const { dbBatchWrite, dbSelect } = await import("./db");
    await expect(
      dbBatchWrite([
        { sql: `INSERT INTO trx (id, total) VALUES (?, ?)`, bind: ["t2", 50] },
        { sql: `INSERT INTO trx_pos (id, trx_id, jumlah) VALUES (?, ?, ?)`, bind: ["p3", "t2", 50] },
        // id duplikat → gagal di tengah transaksi
        { sql: `INSERT INTO trx_pos (id, trx_id, jumlah) VALUES (?, ?, ?)`, bind: ["p1", "t2", 0] },
      ])
    ).rejects.toThrow();
    expect(await dbSelect(`SELECT id FROM trx WHERE id = 't2'`)).toEqual([]);
    expect(await dbSelect(`SELECT id FROM trx_pos WHERE id = 'p3'`)).toEqual([]);
  });

  it("menolak beberapa statement dalam satu perintah", async () => {
    const { dbBatchWrite } = await import("./db");
    await expect(
      dbBatchWrite([{ sql: `DELETE FROM trx; DELETE FROM trx_pos` }])
    ).rejects.toThrow(/satu statement/);
  });
});
