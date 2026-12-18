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

describe("authorizeSql — pengumuman portal", () => {
  it("admin dan operator boleh menulis pengumuman, peran lain tidak", () => {
    const sql = [
      "INSERT INTO pengumuman (id, judul) VALUES (?, ?)",
      "UPDATE pengumuman SET judul = ? WHERE id = ?",
      "DELETE FROM pengumuman WHERE id = ?",
    ];
    for (const s of sql) {
      expect(allowed("admin", s)).toBe(true);
      expect(allowed("operator", s)).toBe(true);
      expect(allowed("keuangan", s)).toBe(false);
      expect(allowed("prajuru", s)).toBe(false);
      expect(allowed("petugas", s)).toBe(false);
    }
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
    expect(allowed("petugas", "INSERT INTO pembayaran_perlu_dicek (id) VALUES (?)")).toBe(true);
    expect(allowed("petugas", "UPDATE pembayaran_perlu_dicek SET status = 'selesai'")).toBe(false);
    expect(allowed("keuangan", "UPDATE pembayaran_perlu_dicek SET status = 'selesai'")).toBe(true);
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

describe("authorizeSql — tabel berisi hash password/PIN", () => {
  const nonAdmin: Role[] = ["operator", "keuangan", "prajuru", "petugas"];

  it("non-admin tidak boleh SELECT * pada user, petugas_akun, krama_portal", () => {
    const bocor = [
      "SELECT * FROM user",
      "select * from USER where id = ?",
      'SELECT * FROM "user"',
      "SELECT * FROM main.user",
      "SELECT * FROM petugas_akun",
      "SELECT * FROM krama_portal",
      "SELECT u.* FROM user u",
      "SELECT x.id, u.* FROM krama x JOIN user AS u ON u.id = x.created_by",
      "SELECT * FROM krama k LEFT JOIN krama_portal kp ON kp.krama_id = k.id",
      "SELECT DISTINCT * FROM user",
      "SELECT * FROM (SELECT * FROM user)",
      "WITH x(a, b, c) AS (SELECT * FROM user) SELECT hex(c) FROM x",
      "SELECT id, * FROM petugas_akun",
      "SELECT user.* FROM user",
    ];
    for (const role of nonAdmin) {
      for (const sql of bocor) expect(allowed(role, sql), `${role}: ${sql}`).toBe(false);
    }
  });

  it("non-admin juga tidak boleh menyalin isi tabel itu lewat INSERT ... SELECT *", () => {
    expect(allowed("keuangan", "INSERT INTO pos_biaya SELECT * FROM user")).toBe(false);
  });

  it("admin tetap boleh", () => {
    expect(allowed("admin", "SELECT * FROM user")).toBe(true);
    expect(allowed("admin", "SELECT * FROM krama_portal")).toBe(true);
  });

  it("query aplikasi yang menyebut kolom satu per satu tetap boleh", () => {
    const aman = [
      "SELECT id, username, peran, nama, must_change_password FROM user WHERE id = ? AND aktif = 1",
      "SELECT COUNT(*) FROM user",
      "SELECT COUNT(*) as c FROM krama_portal WHERE krama_id = ?",
      "SELECT aktif, updated_at FROM krama_portal WHERE krama_id = ?",
      "SELECT t.*, a.nama as akun_keuangan_nama, u.nama as created_by_nama FROM transaksi_pemasukan t JOIN akun_keuangan a ON a.id = t.akun_keuangan_id LEFT JOIN user u ON u.id = t.created_by",
      "SELECT t.id, t.nama FROM user u JOIN tim_kasukretan t ON t.id = u.tim_kasukretan_id",
      "SELECT jumlah * 2 AS dobel FROM paturunan_pembayaran p JOIN user u ON u.id = p.created_by",
      "SELECT * FROM krama",
      "SELECT * FROM krama WHERE catatan = 'SELECT * FROM user'",
    ];
    for (const role of nonAdmin) {
      for (const sql of aman) expect(allowed(role, sql), `${role}: ${sql}`).toBe(true);
    }
  });
});
