import { getDb } from "../db/client";
import { cachedQuery } from "../query-cache";
import { pad2 } from "../utils";

/**
 * Sengaja ringkas demi rows read Turso: hanya query berindeks yang membaca puluhan baris.
 * Ringkasan paturunan/dudukan TIDAK dimuat di sini (menghitung ulang semua krama dan
 * pembayaran) — lihat halaman Paturunan / Dudukan.
 */
const MAKS_AKTIVITAS = 5;

export type RentangBulan = {
  tahun: number;
  bulan: number;
  /** Tanggal pertama bulan, `YYYY-MM-DD` (inklusif). */
  awal: string;
  /** Tanggal pertama bulan berikutnya (eksklusif). */
  akhir: string;
};

/** Rentang `[awal, akhir)` — dipakai agar filter tanggal memanfaatkan indeks. */
export function rentangBulan(tahun: number, bulan: number): RentangBulan {
  const t = Math.trunc(tahun);
  const b = Math.min(12, Math.max(1, Math.trunc(bulan)));
  const tAkhir = b === 12 ? t + 1 : t;
  const bAkhir = b === 12 ? 1 : b + 1;
  return {
    tahun: t,
    bulan: b,
    awal: `${t}-${pad2(b)}-01`,
    akhir: `${tAkhir}-${pad2(bAkhir)}-01`,
  };
}

export type DashboardAktivitasJenis =
  | "paturunan"
  | "dudukan"
  | "penerimaan_lain"
  | "pemasukan"
  | "pengeluaran";

export type DashboardAktivitas = {
  jenis: DashboardAktivitasJenis;
  id: string;
  tanggal: string;
  jumlah: number;
  /** Nama krama (pembayaran) atau keterangan transaksi. */
  label: string;
};

export type DashboardRingkasan = {
  periode: RentangBulan;
  pemasukan_bulan: number;
  pengeluaran_bulan: number;
  aktivitas: DashboardAktivitas[];
};

async function loadKeuanganBulan(
  r: RentangBulan
): Promise<{ pemasukan: number; pengeluaran: number }> {
  const db = await getDb();
  const [masuk, keluar] = await Promise.all([
    db.select<{ total: number | null }[]>(
      `SELECT COALESCE(SUM(jumlah), 0) AS total FROM (
         SELECT jumlah FROM paturunan_pembayaran
          WHERE tanggal_setor >= $1 AND tanggal_setor < $2
         UNION ALL
         SELECT jumlah FROM dudukan_pembayaran
          WHERE tanggal_setor >= $1 AND tanggal_setor < $2
         UNION ALL
         SELECT jumlah FROM penerimaan_dana_lain
          WHERE tanggal_setor >= $1 AND tanggal_setor < $2
         UNION ALL
         SELECT pp.jumlah FROM transaksi_pemasukan_pos pp
          WHERE pp.transaksi_id IN (
            SELECT id FROM transaksi_pemasukan WHERE tanggal >= $1 AND tanggal < $2
          )
       )`,
      [r.awal, r.akhir]
    ),
    db.select<{ total: number | null }[]>(
      `SELECT COALESCE(SUM(pp.jumlah), 0) AS total FROM transaksi_pengeluaran_pos pp
        WHERE pp.transaksi_id IN (
          SELECT id FROM transaksi_pengeluaran WHERE tanggal >= $1 AND tanggal < $2
        )`,
      [r.awal, r.akhir]
    ),
  ]);
  return {
    pemasukan: Math.round(Number(masuk[0]?.total) || 0),
    pengeluaran: Math.round(Number(keluar[0]?.total) || 0),
  };
}

/**
 * Aktivitas terbaru lintas tabel. Tiap sumber dibatasi LIMIT lebih dulu (memakai indeks
 * `tanggal`), baru digabung dan dinamai — jadi hanya puluhan baris yang terbaca.
 */
async function loadAktivitasTerbaru(): Promise<DashboardAktivitas[]> {
  const db = await getDb();
  const n = MAKS_AKTIVITAS;
  const rows = await db.select<
    {
      jenis: DashboardAktivitasJenis;
      id: string;
      tanggal: string;
      jumlah: number | null;
      nama: string | null;
      keterangan: string | null;
    }[]
  >(
    `SELECT x.jenis, x.id, x.tanggal, x.jumlah, pd.nama_lengkap AS nama, x.keterangan
       FROM (
         SELECT * FROM (
           SELECT 'paturunan' AS jenis, id, tanggal, jumlah, krama_id AS krama_ref, NULL AS keterangan
             FROM paturunan_pembayaran ORDER BY tanggal DESC, rowid DESC LIMIT ${n}
         )
         UNION ALL
         SELECT * FROM (
           SELECT 'dudukan', id, tanggal, jumlah, krama_id, NULL
             FROM dudukan_pembayaran ORDER BY tanggal DESC, rowid DESC LIMIT ${n}
         )
         UNION ALL
         SELECT * FROM (
           SELECT 'penerimaan_lain', id, tanggal, jumlah, krama_id, COALESCE(sumber_nama, kegiatan, keterangan)
             FROM penerimaan_dana_lain ORDER BY tanggal DESC, rowid DESC LIMIT ${n}
         )
         UNION ALL
         SELECT * FROM (
           SELECT 'pemasukan', t.id, t.tanggal,
                  (SELECT SUM(jumlah) FROM transaksi_pemasukan_pos WHERE transaksi_id = t.id),
                  NULL, t.keterangan
             FROM transaksi_pemasukan t ORDER BY t.tanggal DESC, t.rowid DESC LIMIT ${n}
         )
         UNION ALL
         SELECT * FROM (
           SELECT 'pengeluaran', t.id, t.tanggal,
                  (SELECT SUM(jumlah) FROM transaksi_pengeluaran_pos WHERE transaksi_id = t.id),
                  NULL, t.keterangan
             FROM transaksi_pengeluaran t ORDER BY t.tanggal DESC, t.rowid DESC LIMIT ${n}
         )
       ) x
       LEFT JOIN krama k ON k.id = x.krama_ref
       LEFT JOIN penduduk pd ON pd.id = k.kepala_penduduk_id
      ORDER BY x.tanggal DESC
      LIMIT ${n}`
  );
  return rows.map((r) => ({
    jenis: r.jenis,
    id: r.id,
    tanggal: r.tanggal,
    jumlah: Math.round(Number(r.jumlah) || 0),
    label: (r.nama ?? r.keterangan ?? "").trim(),
  }));
}

async function loadDashboardRingkasan(now: Date): Promise<DashboardRingkasan> {
  const periode = rentangBulan(now.getFullYear(), now.getMonth() + 1);
  const [keuangan, aktivitas] = await Promise.all([
    loadKeuanganBulan(periode),
    loadAktivitasTerbaru(),
  ]);
  return {
    periode,
    pemasukan_bulan: keuangan.pemasukan,
    pengeluaran_bulan: keuangan.pengeluaran,
    aktivitas,
  };
}

/**
 * Ringkasan keuangan & iuran untuk dashboard. Tanpa query saldo (berat); cache sesi
 * dikosongkan otomatis oleh setiap penulisan dari klien ini.
 */
export async function getDashboardRingkasan(opts?: {
  paksaMuatUlang?: boolean;
}): Promise<DashboardRingkasan> {
  const ttl = opts?.paksaMuatUlang ? 0 : undefined;
  const now = new Date();
  const kunci = `dashboard:ringkasan:${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  return cachedQuery(kunci, () => loadDashboardRingkasan(now), ttl);
}
