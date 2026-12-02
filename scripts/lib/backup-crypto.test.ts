import { describe, expect, it } from "vitest";
import { backupKeys, decryptBackup, encryptBackup, slugDesa } from "./backup-crypto";

const SANDI = "kata-sandi-uji-yang-cukup-panjang";

describe("encryptBackup / decryptBackup", () => {
  const isi = Buffer.concat([Buffer.from("SQLite format 3\0"), Buffer.alloc(50_000, 7)]);

  it("bolak-balik menghasilkan isi yang sama dan lebih kecil (terkompres)", () => {
    const enc = encryptBackup(isi, SANDI);
    expect(enc.length).toBeLessThan(isi.length);
    expect(enc.includes(Buffer.from("SQLite format 3"))).toBe(false);
    expect(decryptBackup(enc, SANDI).equals(isi)).toBe(true);
  });

  it("setiap enkripsi berbeda (salt & iv acak)", () => {
    expect(encryptBackup(isi, SANDI).equals(encryptBackup(isi, SANDI))).toBe(false);
  });

  it("kata sandi salah ditolak", () => {
    const enc = encryptBackup(isi, SANDI);
    expect(() => decryptBackup(enc, SANDI + "x")).toThrow(/Kata sandi salah/);
  });

  it("berkas yang diubah satu byte ditolak", () => {
    const enc = encryptBackup(isi, SANDI);
    enc[enc.length - 40] ^= 1;
    expect(() => decryptBackup(enc, SANDI)).toThrow(/Kata sandi salah, atau berkas backup rusak/);
  });

  it("menolak berkas yang bukan backup dan kata sandi terlalu pendek", () => {
    expect(() => decryptBackup(Buffer.from("SQLite format 3\0 polos"), SANDI)).toThrow(/Bukan berkas backup/);
    expect(() => encryptBackup(isi, "pendek")).toThrow(/minimal 16/);
  });
});

describe("slugDesa", () => {
  it("menormalkan nama desa untuk path", () => {
    expect(slugDesa("Desa Adat Baluk")).toBe("desa-adat-baluk");
    expect(slugDesa("  BB Agung ")).toBe("bb-agung");
    expect(() => slugDesa("../")).toThrow();
  });
});

describe("backupKeys", () => {
  it("hari biasa: hanya harian, tanggal menurut WITA", () => {
    // 16:00 UTC Selasa 1 Des = 00:00 WITA Rabu 2 Des
    expect(backupKeys("baluk", new Date("2026-12-01T16:00:00Z"))).toEqual([
      "harian/baluk/baluk-2026-12-02.db.gz.enc",
    ]);
  });

  it("Minggu (WITA) juga mingguan; tanggal 1 juga bulanan", () => {
    // 00:00 WITA Minggu 6 Des 2026
    expect(backupKeys("baluk", new Date("2026-12-05T16:00:00Z"))).toEqual([
      "harian/baluk/baluk-2026-12-06.db.gz.enc",
      "mingguan/baluk/baluk-2026-12-06.db.gz.enc",
    ]);
    // 00:00 WITA Jumat 1 Jan 2027
    expect(backupKeys("baluk", new Date("2026-12-31T16:00:00Z"))).toEqual([
      "harian/baluk/baluk-2027-01-01.db.gz.enc",
      "bulanan/baluk/baluk-2027-01-01.db.gz.enc",
    ]);
  });
});
