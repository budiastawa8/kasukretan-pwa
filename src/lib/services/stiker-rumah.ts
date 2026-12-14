import { getDb } from "../db/client";
import type { StikerRumahItem } from "../stiker-rumah-pdf";

export type StikerKlasifikasi = "KRAMA_TAMIU" | "TAMIU" | "MIPIL";

/** Krama (Mipil/Tamiu/Krama Tamiu) aktif untuk dicetak jadi stiker rumah. */
export async function listKramaUntukStiker(params: {
  klasifikasi: StikerKlasifikasi[];
  banjarId?: string;
  tempekId?: string;
  rtBtn?: string;
  /** Hanya untuk Krama Mipil; kosong = semua jenis. */
  jenisMipilIds?: string[];
  /** Pencarian bebas: nama kepala, nomor kartu, alamat. */
  q?: string;
}): Promise<StikerRumahItem[]> {
  if (params.klasifikasi.length === 0) return [];
  const db = await getDb();
  const ph = params.klasifikasi.map(() => "?").join(",");
  const args: string[] = [...params.klasifikasi];
  let banjarSql = "";
  if (params.banjarId) {
    banjarSql += " AND k.banjar_id = ?";
    args.push(params.banjarId);
  }
  if (params.tempekId) {
    banjarSql += " AND k.tempek_id = ?";
    args.push(params.tempekId);
  }
  if (params.jenisMipilIds?.length) {
    banjarSql += ` AND k.jenis_krama_mipil_id IN (${params.jenisMipilIds.map(() => "?").join(",")})`;
    args.push(...params.jenisMipilIds);
  }
  // Pencarian bebas: tiap kata harus cocok di nama kepala, nomor kartu, atau alamat.
  for (const kata of (params.q ?? "").trim().split(/\s+/).filter(Boolean)) {
    const pola = `%${kata.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    banjarSql +=
      " AND (pd.nama_lengkap LIKE ? ESCAPE '\\' OR k.nomor_kartu LIKE ? ESCAPE '\\' OR k.alamat LIKE ? ESCAPE '\\')";
    args.push(pola, pola, pola);
  }
  if (params.rtBtn) {
    banjarSql += " AND TRIM(k.rt_btn) = ?";
    args.push(params.rtBtn.trim());
  }
  return db.select<StikerRumahItem[]>(
    `SELECT k.nomor_kartu, pd.nama_lengkap as kepala_nama, b.nama as banjar_nama, t.nama as tempek_nama, k.alamat as alamat,
            COALESCE(NULLIF(TRIM(jm.nama), ''), jkt.nama, jt.nama) as jenis_nama
     FROM krama k
     JOIN penduduk pd ON pd.id = k.kepala_penduduk_id
     JOIN banjar b ON b.id = k.banjar_id
     JOIN klasifikasi_krama kk ON kk.id = k.klasifikasi_krama_id
     LEFT JOIN tempek t ON t.id = k.tempek_id
     LEFT JOIN jenis_krama_mipil jm ON jm.id = k.jenis_krama_mipil_id
     LEFT JOIN jenis_krama_tamiu jkt ON jkt.id = k.jenis_krama_tamiu_id
     LEFT JOIN jenis_tamiu jt ON jt.id = k.jenis_tamiu_id
     WHERE k.status_krama = 'aktif' AND kk.kode IN (${ph})${banjarSql}
     ORDER BY b.kode ASC, t.nama ASC, k.nomor_kartu ASC`,
    args
  );
}
