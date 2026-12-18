import { getDb } from "../db/client";

export type PembayaranPerluDicek = {
  id: string;
  tabel: string;
  pembayaran_id: string;
  jumlah: number;
  sisa_saat_sinkron: number | null;
  catatan: string | null;
  created_at: string;
  nomor_kartu: string | null;
  kepala_nama: string | null;
  petugas_nama: string | null;
};

/** Pembayaran dari antrian offline yang sisa tagihannya sudah berubah saat sinkron. */
export async function listPembayaranPerluDicek(): Promise<PembayaranPerluDicek[]> {
  const db = await getDb();
  return db.select<PembayaranPerluDicek[]>(
    `SELECT d.id, d.tabel, d.pembayaran_id, d.jumlah, d.sisa_saat_sinkron, d.catatan, d.created_at,
            k.nomor_kartu, pd.nama_lengkap AS kepala_nama, t.nama AS petugas_nama
     FROM pembayaran_perlu_dicek d
     LEFT JOIN krama k ON k.id = d.krama_id
     LEFT JOIN penduduk pd ON pd.id = k.kepala_penduduk_id
     LEFT JOIN tim_kasukretan t ON t.id = d.petugas_id
     WHERE d.status = 'baru'
     ORDER BY d.created_at DESC
     LIMIT 100`
  );
}

export async function tandaiPerluDicekSelesai(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(`UPDATE pembayaran_perlu_dicek SET status = 'selesai' WHERE id = ?`, [id]);
}
