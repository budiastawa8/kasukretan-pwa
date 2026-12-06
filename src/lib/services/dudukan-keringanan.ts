import { getDb } from "../db/client";
import { parseIsoDateString } from "../date-iso";
import {
  hitungSisaDudukan,
  hitungTagihanDudukanPeriode,
  isDudukanBerlakuUntukPeriode,
  isPeriodeDudukanMendatang,
  parseBulan,
  parseJumlahPembayaran,
  parseTahun,
  periodeKey,
  pesanDudukanBelumBerlakuPeriode,
} from "../dudukan-hitung";
import { isJabatanPenerimaSemuaBanjar } from "../petugas-jabatan";
import type { DudukanKeringananRow } from "../types";
import { uuid } from "../utils";

type KramaKeringananContext = {
  tanggal_terdaftar: string;
  tarif_nominal: number;
};

async function loadKramaKeringananContext(
  kramaId: string
): Promise<KramaKeringananContext> {
  const db = await getDb();
  const rows = await db.select<KramaKeringananContext[]>(
    `SELECT k.tanggal_terdaftar,
            COALESCE(jkt.dudukan_nominal, jt.dudukan_nominal, 0) as tarif_nominal
     FROM krama k
     LEFT JOIN jenis_krama_tamiu jkt ON jkt.id = k.jenis_krama_tamiu_id
     LEFT JOIN jenis_tamiu jt ON jt.id = k.jenis_tamiu_id
     WHERE k.id = $1`,
    [kramaId]
  );
  const row = rows[0];
  if (!row) throw new Error("Krama tidak ditemukan");
  return {
    tanggal_terdaftar: row.tanggal_terdaftar,
    tarif_nominal: Number(row.tarif_nominal) || 0,
  };
}

function assertKeringananPeriodeDenganContext(
  ctx: KramaKeringananContext,
  tahun: number,
  bulan: number
): void {
  if (isPeriodeDudukanMendatang(tahun, bulan)) {
    throw new Error("Keringanan tidak berlaku untuk pembayaran dudukan di muka");
  }
  if (!isDudukanBerlakuUntukPeriode(ctx.tanggal_terdaftar, tahun, bulan)) {
    throw new Error(pesanDudukanBelumBerlakuPeriode(ctx.tanggal_terdaftar));
  }
  const tagihan = hitungTagihanDudukanPeriode(
    ctx.tarif_nominal,
    ctx.tanggal_terdaftar,
    tahun,
    bulan
  );
  if (tagihan <= 0) {
    throw new Error("Tidak ada kewajiban dudukan untuk periode ini");
  }
}

async function getTotalDibayarKramaPeriode(
  kramaId: string,
  tahun: number,
  bulan: number
): Promise<number> {
  const db = await getDb();
  const rows = await db.select<{ total: number }[]>(
    `SELECT COALESCE(SUM(jumlah), 0) as total
     FROM dudukan_pembayaran
     WHERE krama_id = $1 AND tahun = $2 AND bulan = $3`,
    [kramaId, parseTahun(tahun), parseBulan(bulan)]
  );
  return Math.round(Number(rows[0]?.total) || 0);
}

async function getDibayarPeriodeMapForKramaLocal(
  kramaId: string
): Promise<Map<string, number>> {
  const db = await getDb();
  const rows = await db.select<{ tahun: number; bulan: number; total: number }[]>(
    `SELECT tahun, bulan, COALESCE(SUM(jumlah), 0) as total
     FROM dudukan_pembayaran
     WHERE krama_id = $1
     GROUP BY tahun, bulan`,
    [kramaId]
  );
  const map = new Map<string, number>();
  for (const row of rows) {
    map.set(
      periodeKey(row.tahun, row.bulan),
      Math.round(Number(row.total) || 0)
    );
  }
  return map;
}

async function getExistingKeringananKeysForKrama(
  kramaId: string
): Promise<Set<string>> {
  const db = await getDb();
  const rows = await db.select<{ tahun: number; bulan: number }[]>(
    `SELECT tahun, bulan FROM dudukan_keringanan WHERE krama_id = $1`,
    [kramaId]
  );
  return new Set(rows.map((r) => periodeKey(r.tahun, r.bulan)));
}

async function assertDudukanBerlakuUntukKrama(
  kramaId: string,
  tahun: number,
  bulan: number
): Promise<KramaKeringananContext> {
  const ctx = await loadKramaKeringananContext(kramaId);
  assertKeringananPeriodeDenganContext(ctx, tahun, bulan);
  return ctx;
}

async function assertPetugasForKrama(petugasId: string, kramaId: string): Promise<void> {
  if (!petugasId?.trim()) throw new Error("Petugas wajib dipilih");
  const db = await getDb();
  const rows = await db.select<{ jabatan: string; same_banjar: number }[]>(
    `SELECT t.jabatan,
            CASE WHEN t.banjar_id = k.banjar_id THEN 1 ELSE 0 END as same_banjar
     FROM tim_kasukretan t
     CROSS JOIN krama k
     WHERE t.id = $1 AND k.id = $2`,
    [petugasId, kramaId]
  );
  const row = rows[0];
  if (!row) throw new Error("Petugas atau krama tidak ditemukan");
  if (row.same_banjar === 1 || isJabatanPenerimaSemuaBanjar(row.jabatan)) return;
  throw new Error("Petugas harus dari banjar krama yang sama");
}

const PEMASIH_AKTIF_WHERE = `kk.kode IN ('KRAMA_TAMIU', 'TAMIU') AND kr.status_krama = 'aktif'`;

function normalisasiKeringanan(row: DudukanKeringananRow): DudukanKeringananRow {
  return {
    ...row,
    tahun: Number(row.tahun),
    bulan: Number(row.bulan),
    jumlah: Math.round(Number(row.jumlah) || 0),
  };
}

/** Inti semua pembacaan keringanan per baris; `cakupan` memilih krama yang diambil. */
async function selectKeringananRows(
  cakupan: { kramaIds: string[] } | "pemasih-aktif"
): Promise<DudukanKeringananRow[]> {
  const db = await getDb();
  const dasar = `SELECT k.*, t.nama as petugas_nama, t.jabatan as petugas_jabatan
     FROM dudukan_keringanan k
     LEFT JOIN tim_kasukretan t ON t.id = k.petugas_id`;
  if (cakupan === "pemasih-aktif") {
    return db.select<DudukanKeringananRow[]>(
      `${dasar}
       JOIN krama kr ON kr.id = k.krama_id
       JOIN klasifikasi_krama kk ON kk.id = kr.klasifikasi_krama_id
       WHERE ${PEMASIH_AKTIF_WHERE}`
    );
  }
  if (cakupan.kramaIds.length === 0) return [];
  const ph = cakupan.kramaIds.map((_, i) => `$${i + 1}`).join(", ");
  return db.select<DudukanKeringananRow[]>(
    `${dasar} WHERE k.krama_id IN (${ph})`,
    cakupan.kramaIds
  );
}

export type KeringananPeriodeByKrama = Map<string, Map<string, number>>;
export type KeringananDetailByKrama = Map<string, Map<string, DudukanKeringananRow>>;

function kelompokkanPerKrama<T>(
  rows: DudukanKeringananRow[],
  nilai: (row: DudukanKeringananRow) => T
): Map<string, Map<string, T>> {
  const result = new Map<string, Map<string, T>>();
  for (const raw of rows) {
    const row = normalisasiKeringanan(raw);
    let map = result.get(row.krama_id);
    if (!map) {
      map = new Map();
      result.set(row.krama_id, map);
    }
    map.set(periodeKey(row.tahun, row.bulan), nilai(row));
  }
  return result;
}

export async function getKeringananPeriodeMapsForPemasihAktif(): Promise<KeringananPeriodeByKrama> {
  return kelompokkanPerKrama(await selectKeringananRows("pemasih-aktif"), (r) => r.jumlah);
}

export async function getKeringananPeriodeMapsForKramaIds(
  kramaIds: string[]
): Promise<KeringananPeriodeByKrama> {
  return kelompokkanPerKrama(await selectKeringananRows({ kramaIds }), (r) => r.jumlah);
}

export async function getKeringananDetailMapsForPemasihAktif(): Promise<KeringananDetailByKrama> {
  return kelompokkanPerKrama(await selectKeringananRows("pemasih-aktif"), (r) => r);
}

export async function getKeringananDetailMapsForKramaIds(
  kramaIds: string[]
): Promise<KeringananDetailByKrama> {
  return kelompokkanPerKrama(await selectKeringananRows({ kramaIds }), (r) => r);
}

export async function getKeringananPeriodeMapForKrama(
  kramaId: string
): Promise<Map<string, number>> {
  return (await getKeringananPeriodeMapsForKramaIds([kramaId])).get(kramaId) ?? new Map();
}

export async function getKeringananDetailMapForKrama(
  kramaId: string
): Promise<Map<string, DudukanKeringananRow>> {
  return (await getKeringananDetailMapsForKramaIds([kramaId])).get(kramaId) ?? new Map();
}

/** Total keringanan per krama untuk satu bulan; `kramaIds` membatasi cakupan bila diisi. */
export async function getKeringananMapForBulan(
  tahun: number,
  bulan: number,
  kramaIds?: string[]
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (kramaIds && kramaIds.length === 0) return map;
  const db = await getDb();
  const ph = kramaIds?.map((_, i) => `$${i + 3}`).join(", ");
  const rows = await db.select<{ krama_id: string; total: number }[]>(
    `SELECT krama_id, COALESCE(SUM(jumlah), 0) as total
     FROM dudukan_keringanan
     WHERE tahun = $1 AND bulan = $2${ph ? ` AND krama_id IN (${ph})` : ""}
     GROUP BY krama_id`,
    [parseTahun(tahun), parseBulan(bulan), ...(kramaIds ?? [])]
  );
  for (const row of rows) {
    map.set(String(row.krama_id), Math.round(Number(row.total) || 0));
  }
  return map;
}

export function getKeringananMapForBulanForKramaIds(
  tahun: number,
  bulan: number,
  kramaIds: string[]
): Promise<Map<string, number>> {
  return getKeringananMapForBulan(tahun, bulan, kramaIds);
}

export async function listKeringananDudukanKrama(
  kramaId: string
): Promise<DudukanKeringananRow[]> {
  const db = await getDb();
  return db.select<DudukanKeringananRow[]>(
    `SELECT k.*, t.nama as petugas_nama, t.jabatan as petugas_jabatan
     FROM dudukan_keringanan k
     LEFT JOIN tim_kasukretan t ON t.id = k.petugas_id
     WHERE k.krama_id = $1
     ORDER BY k.tahun DESC, k.bulan DESC, k.created_at DESC`,
    [kramaId]
  );
}

export async function createKeringananDudukan(params: {
  kramaId: string;
  tahun: number;
  bulan: number;
  jumlah: number;
  tanggal: string;
  petugasId: string;
  keterangan: string;
}): Promise<string> {
  const ids = await createKeringananDudukanMulti({
    kramaId: params.kramaId,
    tanggal: params.tanggal,
    petugasId: params.petugasId,
    keterangan: params.keterangan,
    items: [{ tahun: params.tahun, bulan: params.bulan, jumlah: params.jumlah }],
  });
  return ids[0]!;
}

/** Simpan keringanan untuk beberapa bulan sekaligus (validasi batch, satu batch transaksi). */
export async function createKeringananDudukanMulti(params: {
  kramaId: string;
  tanggal: string;
  petugasId: string;
  keterangan: string;
  items: { tahun: number; bulan: number; jumlah: number }[];
}): Promise<string[]> {
  if (!params.items.length) {
    throw new Error("Pilih minimal satu bulan untuk keringanan");
  }

  const alasan = params.keterangan?.trim();
  if (!alasan) throw new Error("Alasan keringanan wajib diisi");

  const tanggal = parseIsoDateString(params.tanggal);
  if (!tanggal) throw new Error("Tanggal keputusan tidak valid");

  await assertPetugasForKrama(params.petugasId, params.kramaId);

  const [ctx, dibayarMap, existingKeys] = await Promise.all([
    loadKramaKeringananContext(params.kramaId),
    getDibayarPeriodeMapForKramaLocal(params.kramaId),
    getExistingKeringananKeysForKrama(params.kramaId),
  ]);

  const rows: { id: string; tagihan: number; args: unknown[] }[] = [];

  for (const item of params.items) {
    const tahun = parseTahun(item.tahun);
    const bulan = parseBulan(item.bulan);
    const key = periodeKey(tahun, bulan);

    assertKeringananPeriodeDenganContext(ctx, tahun, bulan);

    if (existingKeys.has(key)) {
      throw new Error(
        `Keringanan untuk ${bulan}/${tahun} sudah ada. Hapus dulu jika perlu diubah.`
      );
    }

    const tagihan = hitungTagihanDudukanPeriode(
      ctx.tarif_nominal,
      ctx.tanggal_terdaftar,
      tahun,
      bulan
    );
    const dibayar = dibayarMap.get(key) ?? 0;
    const sisa = hitungSisaDudukan(tagihan, dibayar);
    const jumlah = parseJumlahPembayaran(item.jumlah);

    if (sisa <= 0) {
      throw new Error(`Tidak ada sisa tagihan untuk ${bulan}/${tahun}`);
    }
    if (jumlah > sisa) {
      throw new Error(
        `Keringanan ${bulan}/${tahun} melebihi sisa tagihan (${sisa})`
      );
    }

    const id = uuid();
    rows.push({
      id,
      tagihan,
      args: [
        id,
        params.kramaId,
        tahun,
        bulan,
        jumlah,
        tanggal,
        params.petugasId,
        alasan,
      ],
    });
    existingKeys.add(key);
  }

  // Tiap baris disisipkan hanya bila sisa tagihan di database MASIH cukup saat INSERT
  // (pembayaran yang masuk bersamaan dari petugas lain ikut dihitung). Semua baris
  // dikirim dalam satu transaksi batch.
  const db = await getDb();
  const results = await db.batch(
    rows.map((r) => ({
      sql: `INSERT INTO dudukan_keringanan
        (id, krama_id, tahun, bulan, jumlah, tanggal, petugas_id, keterangan, created_at)
        SELECT $1, $2, $3, $4, $5, $6, $7, $8, datetime('now')
        WHERE $5 <= $9 - COALESCE((
          SELECT SUM(jumlah) FROM dudukan_pembayaran
          WHERE krama_id = $2 AND tahun = $3 AND bulan = $4
        ), 0)`,
      bind: [...r.args, r.tagihan],
    }))
  );

  const gagal = results.findIndex((res) => res.rowsAffected < 1);
  if (gagal >= 0) {
    // Batalkan baris yang sempat masuk agar penyimpanan semua-atau-tidak-sama-sekali.
    const idMasuk = rows.filter((_, i) => results[i]!.rowsAffected >= 1).map((r) => r.id);
    if (idMasuk.length) {
      await db.batch(
        idMasuk.map((id) => ({
          sql: `DELETE FROM dudukan_keringanan WHERE id = $1`,
          bind: [id],
        }))
      );
    }
    throw new Error(
      "Sisa tagihan berubah (ada pembayaran baru). Muat ulang lalu coba lagi."
    );
  }

  return rows.map((r) => r.id);
}

export async function updateKeringananDudukan(
  id: string,
  params: {
    kramaId: string;
    tahun: number;
    bulan: number;
    jumlah: number;
    tanggal: string;
    petugasId: string;
    keterangan: string;
  }
): Promise<void> {
  const alasan = params.keterangan?.trim();
  if (!alasan) throw new Error("Alasan keringanan wajib diisi");

  const tanggal = parseIsoDateString(params.tanggal);
  if (!tanggal) throw new Error("Tanggal keputusan tidak valid");

  const db = await getDb();
  const existing = await db.select<
    { krama_id: string; tahun: number; bulan: number }[]
  >(`SELECT krama_id, tahun, bulan FROM dudukan_keringanan WHERE id = $1`, [id]);
  const row0 = existing[0];
  if (!row0) throw new Error("Keringanan tidak ditemukan");
  if (row0.krama_id !== params.kramaId) {
    throw new Error("Keringanan tidak sesuai krama");
  }
  if (
    parseTahun(row0.tahun) !== parseTahun(params.tahun) ||
    parseBulan(row0.bulan) !== parseBulan(params.bulan)
  ) {
    throw new Error("Periode keringanan tidak dapat diubah");
  }

  await assertPetugasForKrama(params.petugasId, params.kramaId);
  const tahun = parseTahun(params.tahun);
  const bulan = parseBulan(params.bulan);
  const [row, dibayar] = await Promise.all([
    assertDudukanBerlakuUntukKrama(params.kramaId, tahun, bulan),
    getTotalDibayarKramaPeriode(params.kramaId, tahun, bulan),
  ]);

  const tagihan = hitungTagihanDudukanPeriode(
    row.tarif_nominal,
    row.tanggal_terdaftar,
    tahun,
    bulan
  );
  const sisa = hitungSisaDudukan(tagihan, dibayar);
  const jumlah = parseJumlahPembayaran(params.jumlah);

  if (jumlah <= 0) throw new Error("Jumlah keringanan harus lebih dari 0");
  if (jumlah > sisa) {
    throw new Error(`Keringanan melebihi sisa tagihan (${sisa})`);
  }

  await db.execute(
    `UPDATE dudukan_keringanan SET
      jumlah = $1, tanggal = $2, petugas_id = $3, keterangan = $4
     WHERE id = $5`,
    [jumlah, tanggal, params.petugasId, alasan, id]
  );
}

export async function deleteKeringananDudukan(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM dudukan_keringanan WHERE id = $1`, [id]);
}
