/**
 * Paket data lapangan untuk petugas: potongan database (krama di wilayah petugas,
 * iuran, riwayat pembayaran) yang diunduh ke HP supaya pengumpulan tetap jalan offline.
 * Tidak memuat NIK, foto, hash password/PIN, atau data banjar lain (kecuali petugas
 * berhak semua banjar).
 */

import { isJabatanPenerimaSemuaBanjar } from "../src/lib/petugas-jabatan.js";
import { HttpError, type PublicUser } from "./auth.js";
import { dbSelect, getClient } from "./db.js";

export type PaketTabel = { name: string; columns: string[]; rows: unknown[][] };

export type PaketLapangan = {
  versi: 1;
  dibuatAt: string;
  petugasId: string;
  userId: string;
  tabel: PaketTabel[];
};

/** Sel teks lebih panjang dari ini (logo/TTD base64) dibuang dari paket. */
const MAX_CELL_CHARS = 20_000;

type TabelSpec = {
  name: string;
  /** SELECT yang mengembalikan kolom paket. Placeholder `{KRAMA}` = subquery id krama wilayah. */
  sql: string;
  bind?: unknown[];
};

function nilai(v: unknown): unknown {
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "string" && v.length > MAX_CELL_CHARS) return null;
  if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) return null;
  return v ?? null;
}

async function ambilTabel(spec: TabelSpec): Promise<PaketTabel> {
  const client = await getClient();
  const rs = await client.execute({ sql: spec.sql, args: (spec.bind ?? []) as never[] });
  const columns = [...rs.columns];
  return {
    name: spec.name,
    columns,
    rows: rs.rows.map((r) => columns.map((_, i) => nilai(r[i]))),
  };
}

export async function buildPaketLapangan(user: PublicUser): Promise<PaketLapangan> {
  if (user.peran !== "petugas") {
    throw new HttpError(403, "Paket data lapangan hanya untuk akun petugas.");
  }
  const timRows = (await dbSelect(
    `SELECT t.id, t.banjar_id, t.jabatan, COALESCE(t.tipe, 'banjar') AS tipe
     FROM user u JOIN tim_kasukretan t ON t.id = u.tim_kasukretan_id
     WHERE u.id = ? AND u.aktif = 1`,
    [user.id]
  )) as { id: string; banjar_id: string; jabatan: string; tipe: string }[];
  const tim = timRows[0];
  if (!tim) {
    throw new HttpError(403, "Akun petugas belum dihubungkan ke nama di Tim Kasukretan. Hubungi admin.");
  }
  const semuaBanjar = tim.tipe !== "bantuan" && isJabatanPenerimaSemuaBanjar(tim.jabatan);

  const kramaWhere = semuaBanjar ? "" : "WHERE banjar_id = ?";
  const kramaBind = semuaBanjar ? [] : [tim.banjar_id];
  const kramaIds = `(SELECT id FROM krama ${kramaWhere})`;

  const specs: TabelSpec[] = [
    { name: "krama", sql: `SELECT * FROM krama ${kramaWhere}`, bind: kramaBind },
    {
      name: "penduduk",
      sql: `SELECT id, nama_lengkap, NULL AS nik_kependudukan, NULL AS nik_atau_nika
            FROM penduduk WHERE id IN (SELECT kepala_penduduk_id FROM krama ${kramaWhere})`,
      bind: kramaBind,
    },
    { name: "banjar", sql: `SELECT * FROM banjar` },
    { name: "tempek", sql: `SELECT * FROM tempek` },
    { name: "arahan", sql: `SELECT * FROM arahan` },
    { name: "klasifikasi_krama", sql: `SELECT * FROM klasifikasi_krama` },
    { name: "jenis_krama_mipil", sql: `SELECT * FROM jenis_krama_mipil` },
    { name: "jenis_krama_tamiu", sql: `SELECT * FROM jenis_krama_tamiu` },
    { name: "jenis_tamiu", sql: `SELECT * FROM jenis_tamiu` },
    { name: "desa_adat", sql: `SELECT * FROM desa_adat` },
    { name: "akun_keuangan", sql: `SELECT * FROM akun_keuangan` },
    { name: "pos_pemasukan", sql: `SELECT * FROM pos_pemasukan` },
    { name: "lembaga_badan", sql: `SELECT id, nama FROM lembaga_badan` },
    {
      name: "penerimaan_dana_lain",
      sql: `SELECT * FROM penerimaan_dana_lain WHERE petugas_id = ?`,
      bind: [tim.id],
    },
    { name: "iuran_paturunan", sql: `SELECT * FROM iuran_paturunan WHERE aktif = 1` },
    {
      name: "tim_kasukretan",
      sql: `SELECT id, nama, jabatan, banjar_id, tipe FROM tim_kasukretan`,
    },
    {
      name: "user",
      sql: `SELECT id, username, peran, nama, must_change_password, tim_kasukretan_id, 1 AS aktif
            FROM user WHERE id = ?`,
      bind: [user.id],
    },
    {
      name: "paturunan_pembayaran",
      sql: `SELECT * FROM paturunan_pembayaran
            WHERE krama_id IN ${kramaIds}
              AND iuran_id IN (SELECT id FROM iuran_paturunan WHERE aktif = 1)`,
      bind: kramaBind,
    },
    {
      name: "dudukan_pembayaran",
      sql: `SELECT * FROM dudukan_pembayaran WHERE krama_id IN ${kramaIds}`,
      bind: kramaBind,
    },
    {
      name: "dudukan_keringanan",
      sql: `SELECT * FROM dudukan_keringanan WHERE krama_id IN ${kramaIds}`,
      bind: kramaBind,
    },
  ];

  const tabel: PaketTabel[] = [];
  for (const spec of specs) {
    tabel.push(await ambilTabel(spec));
  }
  return {
    versi: 1,
    dibuatAt: new Date().toISOString(),
    petugasId: tim.id,
    userId: user.id,
    tabel,
  };
}
