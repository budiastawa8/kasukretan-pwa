import { describe, expect, it } from "vitest";
import { authorizeSql, normalizeRole, stripSql, type Role } from "./policy";

function allowed(role: Role, sql: string): boolean {
  return authorizeSql(role, sql).allow === true;
}

describe("normalizeRole", () => {
  it("memetakan peran lama viewer ke prajuru dan menolak nilai tak dikenal", () => {
    expect(normalizeRole("viewer")).toBe("prajuru");
    expect(normalizeRole("admin")).toBe("admin");
    expect(normalizeRole("root")).toBeNull();
    expect(normalizeRole(undefined)).toBeNull();
  });
});

describe("authorizeSql — tulis data krama", () => {
  it("admin dan operator boleh menghapus krama", () => {
    expect(allowed("admin", "DELETE FROM krama WHERE id = ?")).toBe(true);
    expect(allowed("operator", "DELETE FROM krama WHERE id = ?")).toBe(true);
  });

  it("keuangan boleh mengubah krama tetapi tidak menghapusnya", () => {
    expect(allowed("keuangan", "UPDATE krama SET nama = ? WHERE id = ?")).toBe(true);
    expect(allowed("keuangan", "DELETE FROM krama WHERE id = ?")).toBe(false);
    expect(allowed("keuangan", "DELETE FROM penduduk WHERE id = ?")).toBe(false);
  });

  it("prajuru hanya boleh membaca", () => {
    expect(allowed("prajuru", "SELECT * FROM krama")).toBe(true);
    expect(allowed("prajuru", "UPDATE krama SET nama = ? WHERE id = ?")).toBe(false);
    expect(allowed("prajuru", "INSERT INTO krama (id) VALUES (?)")).toBe(false);
  });
});

describe("authorizeSql — keuangan dan tabel master", () => {
  it("keuangan boleh menulis transaksi, operator tidak", () => {
    expect(allowed("keuangan", "INSERT INTO transaksi_pengeluaran (id) VALUES (?)")).toBe(true);
    expect(allowed("operator", "INSERT INTO transaksi_pengeluaran (id) VALUES (?)")).toBe(false);
  });

  it("operator hanya boleh mencatat pemasukan dari pendaftaran pemasih", () => {
    expect(allowed("operator", "INSERT INTO transaksi_pemasukan (id) VALUES (?)")).toBe(true);
  });

  it("tabel master (desa_adat) hanya untuk admin", () => {
    expect(allowed("operator", "UPDATE desa_adat SET nama_desa_adat = ?")).toBe(false);
    expect(allowed("keuangan", "UPDATE desa_adat SET nama_desa_adat = ?")).toBe(false);
    expect(allowed("admin", "UPDATE desa_adat SET nama_desa_adat = ?")).toBe(true);
  });

  it("akses kolom password_hash hanya untuk admin", () => {
    expect(allowed("operator", "SELECT password_hash FROM users")).toBe(false);
    expect(allowed("prajuru", "SELECT id, password_hash FROM users")).toBe(false);
    expect(allowed("admin", "SELECT password_hash FROM users")).toBe(true);
  });
});

describe("authorizeSql — petugas tambahan", () => {
  it("tidak boleh menulis krama atau master", () => {
    expect(allowed("petugas", "INSERT INTO krama (id) VALUES (?)")).toBe(false);
    expect(allowed("petugas", "DELETE FROM krama WHERE id = ?")).toBe(false);
  });

  it("boleh menulis jejak hapus pembayaran", () => {
    expect(allowed("petugas", "INSERT INTO pembayaran_hapus_log (id) VALUES (?)")).toBe(true);
  });

  it("tidak boleh membaca password_hash", () => {
    expect(allowed("petugas", "SELECT password_hash FROM users")).toBe(false);
  });
});

describe("authorizeSql — perintah berbahaya", () => {
  it("menolak ATTACH dan DETACH untuk semua peran, termasuk admin", () => {
    expect(allowed("admin", "ATTACH DATABASE 'x.db' AS x")).toBe(false);
    expect(allowed("admin", "DETACH DATABASE x")).toBe(false);
  });

  it("menolak beberapa perintah dalam satu permintaan untuk non-admin", () => {
    expect(allowed("operator", "DELETE FROM krama WHERE id = ?; DROP TABLE krama")).toBe(false);
    expect(allowed("prajuru", "SELECT 1; SELECT 2")).toBe(false);
  });

  it("PRAGMA yang mengubah pengaturan hanya untuk admin", () => {
    expect(allowed("operator", "PRAGMA foreign_keys = ON")).toBe(false);
    expect(allowed("admin", "PRAGMA foreign_keys = ON")).toBe(true);
    expect(allowed("operator", "PRAGMA table_info(krama)")).toBe(true);
  });

  it("DDL (DROP, ALTER, CREATE TABLE biasa) hanya untuk admin", () => {
    expect(allowed("operator", "DROP TABLE krama")).toBe(false);
    expect(allowed("keuangan", "ALTER TABLE krama ADD COLUMN x TEXT")).toBe(false);
    expect(allowed("keuangan", "CREATE TABLE foo (id TEXT)")).toBe(false);
    expect(allowed("admin", "DROP TABLE krama")).toBe(true);
  });

  it("perintah tak dikenal ditolak untuk non-admin", () => {
    expect(allowed("operator", "VACUUM")).toBe(false);
  });
});

describe("authorizeSql — teks di dalam string tidak dibaca sebagai SQL", () => {
  it("kata DELETE di dalam literal tidak dianggap penulisan", () => {
    expect(allowed("prajuru", "SELECT 'DELETE FROM krama' AS contoh")).toBe(true);
  });

  it("titik koma di dalam literal tidak memicu penolakan multi-perintah", () => {
    expect(allowed("prajuru", "SELECT * FROM krama WHERE nama = 'a; DROP TABLE krama'")).toBe(true);
  });

  it("stripSql membuang isi literal dan komentar", () => {
    expect(stripSql("SELECT 'abc' -- komentar\n")).not.toContain("abc");
    expect(stripSql("SELECT /* DELETE */ 1")).not.toContain("DELETE");
  });
});
