import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PublicUser } from "./auth";

const dir = mkdtempSync(join(tmpdir(), "petugas-paket-"));
const dbUrl = "file:" + join(dir, "t.db").replace(/\\/g, "/");

type BuildFn = typeof import("./petugas-paket").buildPaketLapangan;
let buildPaketLapangan: BuildFn;

function akun(id: string, peran = "petugas"): PublicUser {
  return { id, username: id, peran, nama: id, mustChangePassword: false } as PublicUser;
}

function baris(paket: Awaited<ReturnType<BuildFn>>, nama: string) {
  const t = paket.tabel.find((x) => x.name === nama);
  if (!t) throw new Error(`tabel ${nama} tidak ada`);
  return t.rows.map((r) => Object.fromEntries(t.columns.map((c, i) => [c, r[i]])));
}

describe("buildPaketLapangan", () => {
  beforeAll(async () => {
    vi.stubEnv("TURSO_DATABASE_URL", dbUrl);
    vi.resetModules();
    const db = await import("./db");
    ({ buildPaketLapangan } = await import("./petugas-paket"));
    const client = await db.getClient();
    const polos = ["banjar", "tempek", "arahan", "klasifikasi_krama", "jenis_krama_mipil", "jenis_krama_tamiu", "jenis_tamiu", "desa_adat", "akun_keuangan", "pos_pemasukan"];
    await client.executeMultiple(`
      ${polos.map((t) => `CREATE TABLE ${t} (id TEXT PRIMARY KEY, nama TEXT);`).join("\n")}
      CREATE TABLE tim_kasukretan (id TEXT PRIMARY KEY, nama TEXT, jabatan TEXT, banjar_id TEXT, tipe TEXT, no_hp TEXT);
      CREATE TABLE user (id TEXT PRIMARY KEY, username TEXT, peran TEXT, nama TEXT, must_change_password INTEGER,
        tim_kasukretan_id TEXT, aktif INTEGER, password_hash TEXT);
      CREATE TABLE penduduk (id TEXT PRIMARY KEY, nama_lengkap TEXT, nik_kependudukan TEXT);
      CREATE TABLE krama (id TEXT PRIMARY KEY, banjar_id TEXT, kepala_penduduk_id TEXT);
      CREATE TABLE lembaga_badan (id TEXT PRIMARY KEY, nama TEXT, no_hp TEXT);
      CREATE TABLE penerimaan_dana_lain (id TEXT PRIMARY KEY, petugas_id TEXT, jumlah REAL);
      INSERT INTO penerimaan_dana_lain VALUES ('dl1','t1',5),('dl2','t2',5);
      CREATE TABLE iuran_paturunan (id TEXT PRIMARY KEY, aktif INTEGER);
      CREATE TABLE paturunan_pembayaran (id TEXT PRIMARY KEY, krama_id TEXT, iuran_id TEXT, jumlah REAL);
      CREATE TABLE dudukan_pembayaran (id TEXT PRIMARY KEY, krama_id TEXT, jumlah REAL);
      CREATE TABLE dudukan_keringanan (id TEXT PRIMARY KEY, krama_id TEXT, jumlah REAL);
      INSERT INTO tim_kasukretan VALUES ('t1','Made','Petugas','ba','banjar','0812'),
        ('t2','Ketut','Bendahara','ba','banjar','0813');
      INSERT INTO user VALUES ('u1','u1','petugas','Made',0,'t1',1,'HASH-RAHASIA'),
        ('u2','u2','petugas','Ketut',0,'t2',1,'HASH2'),
        ('u3','u3','admin','Adm',0,NULL,1,'HASH3');
      INSERT INTO penduduk VALUES ('pa','Kepala A','5171'),('pb','Kepala B','5172');
      INSERT INTO krama VALUES ('ka','ba','pa'),('kb','bb','pb');
      INSERT INTO iuran_paturunan VALUES ('i1',1),('i0',0);
      INSERT INTO paturunan_pembayaran VALUES ('x1','ka','i1',100),('x2','kb','i1',100),('x3','ka','i0',100);
      INSERT INTO dudukan_pembayaran VALUES ('d1','ka',10),('d2','kb',10);
    `);
  });

  afterAll(async () => {
    (await (await import("./db")).getClient()).close();
    vi.unstubAllEnvs();
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // Berkas SQLite di Windows kadang masih terkunci sesaat setelah close.
    }
  });

  it("menolak selain petugas", async () => {
    await expect(buildPaketLapangan(akun("u3", "admin"))).rejects.toMatchObject({ status: 403 });
  });

  it("hanya memuat banjar petugas dan tanpa rahasia/NIK", async () => {
    const paket = await buildPaketLapangan(akun("u1"));
    expect(baris(paket, "krama").map((r) => r.id)).toEqual(["ka"]);
    expect(baris(paket, "penduduk")).toEqual([
      { id: "pa", nama_lengkap: "Kepala A", nik_kependudukan: null, nik_atau_nika: null },
    ]);
    expect(baris(paket, "paturunan_pembayaran").map((r) => r.id)).toEqual(["x1"]);
    expect(baris(paket, "dudukan_pembayaran").map((r) => r.id)).toEqual(["d1"]);
    expect(baris(paket, "penerimaan_dana_lain").map((r) => r.id)).toEqual(["dl1"]);
    expect(baris(paket, "iuran_paturunan").map((r) => r.id)).toEqual(["i1"]);
    expect(JSON.stringify(paket)).not.toMatch(/HASH|5171|0812/);
    expect(paket.tabel.find((t) => t.name === "user")!.columns).not.toContain("password_hash");
  });

  it("bendahara (semua banjar) mendapat semua krama", async () => {
    const paket = await buildPaketLapangan(akun("u2"));
    expect(baris(paket, "krama").map((r) => r.id).sort()).toEqual(["ka", "kb"]);
  });
});
