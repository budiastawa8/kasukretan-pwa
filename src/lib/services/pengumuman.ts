import { getDb } from "../db/client";
import { uuid } from "../utils";

export type PengumumanRow = {
  id: string;
  judul: string;
  isi: string;
  disematkan: number;
  tanggal_terbit: string;
  tanggal_berakhir: string | null;
  aktif: number;
  tautan: string | null;
  label_tautan: string | null;
  foto_url: string | null;
};

export type PengumumanInput = {
  judul: string;
  isi: string;
  disematkan: boolean;
  tanggalTerbit: string;
  tanggalBerakhir: string | null;
  tautan: string | null;
  labelTautan: string | null;
  fotoUrl: string | null;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function validasi(input: PengumumanInput) {
  const judul = input.judul.trim();
  const isi = input.isi.trim();
  if (!judul) throw new Error("Judul wajib diisi");
  if (!isi) throw new Error("Isi pengumuman wajib diisi");
  if (!ISO_DATE.test(input.tanggalTerbit)) throw new Error("Tanggal terbit wajib diisi");
  if (input.tanggalBerakhir) {
    if (!ISO_DATE.test(input.tanggalBerakhir)) throw new Error("Tanggal berakhir tidak valid");
    if (input.tanggalBerakhir < input.tanggalTerbit) {
      throw new Error("Tanggal berakhir tidak boleh sebelum tanggal terbit");
    }
  }
  const tautan = input.tautan?.trim() || null;
  if (tautan && !/^https:\/\/\S+$/i.test(tautan)) {
    throw new Error("Tautan harus diawali https://");
  }
  return {
    judul,
    isi,
    tautan,
    labelTautan: tautan ? input.labelTautan?.trim() || null : null,
  };
}

/** Daftar tanpa foto (ringan); foto dimuat terpisah saat form dibuka. */
export async function listPengumuman(): Promise<Omit<PengumumanRow, "foto_url">[]> {
  const db = await getDb();
  return db.select(
    `SELECT id, judul, isi, disematkan, tanggal_terbit, tanggal_berakhir, aktif,
            tautan, label_tautan
     FROM pengumuman
     ORDER BY disematkan DESC, tanggal_terbit DESC, created_at DESC`
  );
}

export async function getFotoPengumuman(id: string): Promise<string | null> {
  const db = await getDb();
  const rows = await db.select<{ foto_url: string | null }[]>(
    `SELECT foto_url FROM pengumuman WHERE id = $1`,
    [id]
  );
  return rows[0]?.foto_url ?? null;
}

export async function createPengumuman(input: PengumumanInput): Promise<string> {
  const v = validasi(input);
  const db = await getDb();
  const id = uuid();
  await db.execute(
    `INSERT INTO pengumuman
       (id, judul, isi, disematkan, tanggal_terbit, tanggal_berakhir, aktif,
        tautan, label_tautan, foto_url, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, 1, $7, $8, $9, datetime('now'), datetime('now'))`,
    [
      id,
      v.judul,
      v.isi,
      input.disematkan ? 1 : 0,
      input.tanggalTerbit,
      input.tanggalBerakhir || null,
      v.tautan,
      v.labelTautan,
      input.fotoUrl,
    ]
  );
  return id;
}

export async function updatePengumuman(id: string, input: PengumumanInput): Promise<void> {
  const v = validasi(input);
  const db = await getDb();
  await db.execute(
    `UPDATE pengumuman SET
       judul = $1, isi = $2, disematkan = $3, tanggal_terbit = $4, tanggal_berakhir = $5,
       tautan = $6, label_tautan = $7, foto_url = $8, updated_at = datetime('now')
     WHERE id = $9`,
    [
      v.judul,
      v.isi,
      input.disematkan ? 1 : 0,
      input.tanggalTerbit,
      input.tanggalBerakhir || null,
      v.tautan,
      v.labelTautan,
      input.fotoUrl,
      id,
    ]
  );
}

export async function setPengumumanAktif(id: string, aktif: boolean): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE pengumuman SET aktif = $1, updated_at = datetime('now') WHERE id = $2`,
    [aktif ? 1 : 0, id]
  );
}

export async function deletePengumuman(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM pengumuman WHERE id = $1`, [id]);
}
