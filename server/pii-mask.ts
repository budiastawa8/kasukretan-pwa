/**
 * Penyamaran data pribadi (NIK, nomor HP, alamat) pada hasil SELECT untuk peran
 * yang tidak mengelola data identitas. Dilakukan di memori setelah query —
 * tidak menambah query/baca baris ke Turso.
 *
 * Batasan: dikenali dari nama kolom pada hasil, sehingga alias (`SELECT nik_kependudukan AS x`)
 * tidak tersamarkan. Admin & operator selalu melihat data lengkap.
 */
import type { Role } from "./policy.js";

type Kategori = "nik" | "hp" | "alamat";

/**
 * Peran yang disamarkan beserta kategorinya.
 * - keuangan TIDAK disamarkan: boleh mengedit krama (form akan menyimpan balik "****" dan merusak data)
 *   dan mencetak surat penagihan/bukti setoran yang memuat alamat.
 * - petugas: alamat tetap tampil (dipakai mencari rumah & tercetak di nota).
 * - prajuru: hanya-baca, semua kategori disamarkan.
 */
const ROLE_DISAMARKAN: Partial<Record<Role, ReadonlySet<Kategori>>> = {
  prajuru: new Set<Kategori>(["nik", "hp", "alamat"]),
  petugas: new Set<Kategori>(["nik", "hp"]),
};

export function perluSamarkan(role: Role): boolean {
  return role in ROLE_DISAMARKAN;
}

function kategoriKolom(kolom: string): Kategori | null {
  if (/^(nik[a-z_]*|[a-z_]*_nik)$/i.test(kolom)) return "nik";
  if (/^no_hp$/i.test(kolom)) return "hp";
  if (/^alamat[a-z_]*$/i.test(kolom)) return "alamat";
  return null;
}

function samarNik(v: string): string {
  const s = v.trim();
  if (s.length <= 6) return "*".repeat(s.length);
  return s.slice(0, 4) + "*".repeat(s.length - 6) + s.slice(-2);
}

function samarHp(v: string): string {
  const s = v.trim();
  if (s.length <= 3) return "*".repeat(s.length);
  return "*".repeat(s.length - 3) + s.slice(-3);
}

function samarNilai(kolom: string, v: unknown): unknown {
  if (v === null || v === undefined || v === "") return v;
  const s = String(v);
  if (/nik/i.test(kolom)) return samarNik(s);
  if (/^no_hp$/i.test(kolom)) return samarHp(s);
  return "****";
}

export function samarkanBaris<T>(role: Role, rows: T[]): T[] {
  const kategori = ROLE_DISAMARKAN[role];
  if (!kategori || !Array.isArray(rows)) return rows;
  return rows.map((row) => {
    if (!row || typeof row !== "object") return row;
    const out: Record<string, unknown> = { ...(row as Record<string, unknown>) };
    for (const k of Object.keys(out)) {
      const kat = kategoriKolom(k);
      if (kat && kategori.has(kat)) out[k] = samarNilai(k, out[k]);
    }
    return out as T;
  });
}
