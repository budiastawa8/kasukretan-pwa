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
  // Nama & alamat dicocokkan dari awal kata (agar "i/" tidak ikut menemukan "II/");
  // nomor kartu boleh cocok di bagian mana pun.
  const PEMISAH = ["", " ", "/", "-", ".", ",", "("];
  const awalKata = (kol: string) =>
    `(${PEMISAH.map(() => `${kol} LIKE ? ESCAPE '\\'`).join(" OR ")})`;
  for (const kata of (params.q ?? "").trim().split(/\s+/).filter(Boolean)) {
    const esc = kata.replace(/[\\%_]/g, (c) => `\\${c}`);
    if (/^\p{L}$/u.test(kata)) {
      // Satu huruf ("A" pada "Blok A") harus berupa kata utuh, bukan awalan kata lain
      // (kalau tidak, "A" ikut menemukan "Adi", "Abian", dst. → semua blok muncul).
      const utuh = (kol: string) =>
        `(' ' || REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(${kol}, '/', ' '), '-', ' '), '.', ' '), ',', ' '), '(', ' ') || ' ') LIKE ? ESCAPE '\\'`;
      banjarSql += ` AND (${utuh("pd.nama_lengkap")} OR ${utuh("k.alamat")})`;
      args.push(`% ${esc} %`, `% ${esc} %`);
      continue;
    }
    const awal = PEMISAH.map((p) => `${p ? "%" + p : ""}${esc}%`);
    banjarSql += ` AND (${awalKata("pd.nama_lengkap")} OR k.nomor_kartu LIKE ? ESCAPE '\\' OR ${awalKata("k.alamat")})`;
    args.push(...awal, `%${esc}%`, ...awal);
  }
  if (params.rtBtn) {
    banjarSql += " AND TRIM(k.rt_btn) = ?";
    args.push(params.rtBtn.trim());
  }
  const rows = await db.select<StikerRumahItem[]>(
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
  // Urut menurut alamat (natural: "No 2" sebelum "No 10"); alamat kosong di akhir.
  const kunci = (r: StikerRumahItem) => (r.alamat ?? "").trim();
  return rows.sort((a, b) => {
    const x = kunci(a);
    const y = kunci(b);
    if (!x !== !y) return x ? -1 : 1;
    return x.localeCompare(y, "id", { numeric: true, sensitivity: "base" }) || a.nomor_kartu.localeCompare(b.nomor_kartu, "id", { numeric: true });
  });
}
