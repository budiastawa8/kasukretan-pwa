import { describe, expect, it } from "vitest";
import { authorizeSql } from "./policy";

const INSERT_PATURUNAN = `INSERT INTO paturunan_pembayaran
  (id, krama_id, iuran_id, jenis, jumlah, tanggal, petugas_id, akun_keuangan_id, keterangan,
   tanggal_setor, created_at)
 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, datetime('now'))`;

describe("authorizeSql — petugas lapangan", () => {
  it("boleh membaca data", () => {
    expect(authorizeSql("petugas", "SELECT * FROM krama WHERE id = ?")).toEqual({ allow: true });
  });

  it("INSERT pembayaran satu baris lolos dengan guard baris", () => {
    expect(authorizeSql("petugas", INSERT_PATURUNAN)).toEqual({
      allow: true,
      petugasGuard: { verb: "insert", table: "paturunan_pembayaran" },
    });
  });

  it("DELETE pembayaran per id lolos dengan guard baris", () => {
    expect(authorizeSql("petugas", "DELETE FROM dudukan_pembayaran WHERE id = $1")).toEqual({
      allow: true,
      petugasGuard: { verb: "delete", table: "dudukan_pembayaran" },
    });
  });

  it("menolak UPDATE pembayaran", () => {
    const d = authorizeSql(
      "petugas",
      "UPDATE paturunan_pembayaran SET jumlah = ? WHERE id = ?"
    );
    expect(d.allow).toBe(false);
  });

  it("INSERT pembayaran beberapa baris lolos dengan guard yang sama", () => {
    const sql = `INSERT INTO dudukan_pembayaran
      (id, krama_id, tahun, bulan, jumlah, tanggal, petugas_id, akun_keuangan_id, keterangan,
       jenis_krama_tamiu_id, jenis_tamiu_id, jenis_nama, tanggal_setor, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, datetime('now')),
            ($14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, datetime('now'))`;
    expect(authorizeSql("petugas", sql)).toEqual({
      allow: true,
      petugasGuard: { verb: "insert", table: "dudukan_pembayaran" },
    });
  });

  it("menolak DELETE massal, INSERT ... SELECT, dan beberapa perintah", () => {
    expect(authorizeSql("petugas", "DELETE FROM paturunan_pembayaran WHERE krama_id = ?").allow).toBe(
      false
    );
    expect(
      authorizeSql(
        "petugas",
        "INSERT INTO dudukan_pembayaran (id, krama_id) SELECT id, krama_id FROM dudukan_pembayaran"
      ).allow
    ).toBe(false);
    expect(
      authorizeSql(
        "petugas",
        "INSERT INTO dudukan_pembayaran (id, krama_id, jumlah) VALUES (?, ?, ?); INSERT INTO dudukan_pembayaran (id, krama_id, jumlah) VALUES (?, ?, ?)"
      ).allow
    ).toBe(false);
  });

  it("menolak tulis ke tabel lain (setoran, keringanan, krama)", () => {
    expect(authorizeSql("petugas", "INSERT INTO setoran (id) VALUES (?)").allow).toBe(false);
    expect(authorizeSql("petugas", "DELETE FROM dudukan_keringanan WHERE id = ?").allow).toBe(false);
    expect(authorizeSql("petugas", "UPDATE krama SET alamat = ? WHERE id = ?").allow).toBe(false);
  });

  it("tetap boleh menulis penanda app_sync_meta", () => {
    expect(
      authorizeSql(
        "petugas",
        "INSERT INTO app_sync_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      )
    ).toEqual({ allow: true });
  });

  it("peran keuangan tidak terkena guard petugas", () => {
    expect(authorizeSql("keuangan", INSERT_PATURUNAN)).toEqual({ allow: true });
  });
});

describe("keringanan dudukan: INSERT ... SELECT bersyarat", () => {
  const sql = `INSERT INTO dudukan_keringanan (id, krama_id, tahun, bulan, jumlah, tanggal, petugas_id, keterangan, created_at)
    SELECT $1, $2, $3, $4, $5, $6, $7, $8, datetime('now')
    WHERE $5 <= $9 - COALESCE((SELECT SUM(jumlah) FROM dudukan_pembayaran WHERE krama_id = $2 AND tahun = $3 AND bulan = $4), 0)`;
  it("diizinkan untuk admin dan keuangan", () => {
    for (const role of ["admin", "keuangan"] as const) {
      expect(authorizeSql(role, sql).allow).toBe(true);
    }
  });
  it("ditolak untuk operator, prajuru, dan petugas", () => {
    expect(authorizeSql("operator", sql).allow).toBe(false);
    expect(authorizeSql("prajuru", sql).allow).toBe(false);
    expect(authorizeSql("petugas", sql).allow).toBe(false);
  });
});
