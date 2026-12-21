import { getDb } from "../db/client";
import {
  formatPeriodeDudukanRentang,
  type PeriodeBulanTahun,
} from "../dudukan-hitung";
import { compareBanjarKode } from "../wilayah-order";

export type RekapPembayaranDudukanFilter = {
  dari?: string;
  sampai?: string;
  banjarId?: string;
  tempekId?: string;
  rtBtn?: string;
};

/** Satu baris hasil query: satu pembayaran. */
export type RekapPembayaranDudukanRaw = {
  krama_id: string;
  nomor_kartu: string;
  nama: string;
  banjar_kode: string;
  tempek_nama: string | null;
  rt_btn: string | null;
  jenis_nama: string;
  tarif: number;
  tahun: number;
  bulan: number;
  jumlah: number;
  petugas_nama?: string | null;
};

export type RekapPembayaranDudukanRow = {
  krama_id: string;
  nomor_kartu: string;
  nama: string;
  jenis_nama: string;
  tarif: number;
  periode: string;
  total: number;
  petugas: string;
};

export type RekapPembayaranDudukan = {
  rows: RekapPembayaranDudukanRow[];
  grandTotal: number;
};

function urut(p: PeriodeBulanTahun): number {
  return Number(p.tahun) * 100 + Number(p.bulan);
}

/** Agregasi per krama: periode = rentang bulan terkecil–terbesar, total = jumlah semua pembayaran. */
export function buildRekapPembayaranDudukan(raw: RekapPembayaranDudukanRaw[]): RekapPembayaranDudukan {
  type Acc = {
    first: RekapPembayaranDudukanRaw;
    min: PeriodeBulanTahun;
    max: PeriodeBulanTahun;
    total: number;
    petugas: string[];
  };
  const byKrama = new Map<string, Acc>();
  for (const r of raw) {
    const jumlah = Math.round(Number(r.jumlah) || 0);
    if (jumlah <= 0) continue;
    const p = { tahun: Number(r.tahun), bulan: Number(r.bulan) };
    const pt = r.petugas_nama?.trim() ?? "";
    const acc = byKrama.get(r.krama_id);
    if (!acc) {
      byKrama.set(r.krama_id, { first: r, min: p, max: p, total: jumlah, petugas: pt ? [pt] : [] });
      continue;
    }
    if (pt && !acc.petugas.includes(pt)) acc.petugas.push(pt);
    if (urut(p) < urut(acc.min)) acc.min = p;
    if (urut(p) > urut(acc.max)) acc.max = p;
    acc.total += jumlah;
  }

  const sorted = [...byKrama.values()].sort((a, b) => {
    const k = compareBanjarKode(a.first.banjar_kode, b.first.banjar_kode);
    if (k !== 0) return k;
    const t = (a.first.tempek_nama ?? "").localeCompare(b.first.tempek_nama ?? "", "id", {
      numeric: true,
    });
    if (t !== 0) return t;
    const n = a.first.nama.localeCompare(b.first.nama, "id");
    if (n !== 0) return n;
    return a.first.nomor_kartu.localeCompare(b.first.nomor_kartu, "id", { numeric: true });
  });

  const rows = sorted.map((a) => ({
    krama_id: a.first.krama_id,
    nomor_kartu: a.first.nomor_kartu,
    nama: a.first.nama,
    jenis_nama: a.first.jenis_nama,
    tarif: Math.round(Number(a.first.tarif) || 0),
    periode: formatPeriodeDudukanRentang(a.min, a.max),
    total: a.total,
    petugas: a.petugas.join(", ") || "—",
  }));
  return { rows, grandTotal: rows.reduce((s, r) => s + r.total, 0) };
}

export async function getRekapPembayaranDudukan(
  filter: RekapPembayaranDudukanFilter
): Promise<RekapPembayaranDudukan> {
  const db = await getDb();
  let sql = `
    SELECT k.id as krama_id,
           k.nomor_kartu,
           pd.nama_lengkap as nama,
           b.kode as banjar_kode,
           t.nama as tempek_nama,
           k.rt_btn,
           COALESCE(
             NULLIF(TRIM(p.jenis_nama), ''),
             jt_snap.nama,
             jkt_snap.nama,
             jt.nama,
             jkt.nama,
             '—'
           ) as jenis_nama,
           COALESCE(jkt.dudukan_nominal, jt.dudukan_nominal, 0) as tarif,
           p.tahun,
           p.bulan,
           p.jumlah,
           tk.nama as petugas_nama
    FROM dudukan_pembayaran p
    JOIN krama k ON k.id = p.krama_id
    JOIN klasifikasi_krama kk ON kk.id = k.klasifikasi_krama_id
      AND kk.kode IN ('KRAMA_TAMIU', 'TAMIU')
    JOIN penduduk pd ON pd.id = k.kepala_penduduk_id
    JOIN banjar b ON b.id = COALESCE(p.banjar_id, k.banjar_id)
    LEFT JOIN tempek t ON t.id = k.tempek_id
    LEFT JOIN tim_kasukretan tk ON tk.id = p.petugas_id
    LEFT JOIN jenis_tamiu jt ON jt.id = k.jenis_tamiu_id
    LEFT JOIN jenis_krama_tamiu jkt ON jkt.id = k.jenis_krama_tamiu_id
    LEFT JOIN jenis_tamiu jt_snap ON jt_snap.id = p.jenis_tamiu_id
    LEFT JOIN jenis_krama_tamiu jkt_snap ON jkt_snap.id = p.jenis_krama_tamiu_id
    WHERE p.jumlah > 0
  `;
  const args: unknown[] = [];
  let n = 1;
  if (filter.dari?.trim()) {
    sql += ` AND p.tanggal >= $${n++}`;
    args.push(filter.dari.trim());
  }
  if (filter.sampai?.trim()) {
    sql += ` AND p.tanggal <= $${n++}`;
    args.push(filter.sampai.trim());
  }
  if (filter.banjarId) {
    sql += ` AND COALESCE(p.banjar_id, k.banjar_id) = $${n++}`;
    args.push(filter.banjarId);
  }
  if (filter.tempekId) {
    sql += ` AND k.tempek_id = $${n++}`;
    args.push(filter.tempekId);
  }
  if (filter.rtBtn?.trim()) {
    sql += ` AND TRIM(k.rt_btn) = $${n++}`;
    args.push(filter.rtBtn.trim());
  }
  const raw = await db.select<RekapPembayaranDudukanRaw[]>(sql, args);
  return buildRekapPembayaranDudukan(raw);
}
