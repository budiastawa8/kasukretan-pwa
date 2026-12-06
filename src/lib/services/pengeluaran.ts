import { parseIsoDateString } from "../date-iso";
import { parseJumlahPembayaran } from "../paturunan-hitung";
import { getDb } from "../db/client";
import type { TransaksiPengeluaranRow } from "../types";
import { uuid } from "../utils";
import { assertAkunTransaksional } from "./akun-keuangan";
import {
  assertPengeluaranKasDudukanAllowed,
  isAkunDalamPlafonUtama,
  resolvePlafonPoolFromAkun,
  type PlafonPool,
} from "./kas-dudukan-alokasi";

export type PengeluaranPosInput = {
  posBiayaId: string;
  jumlah: number;
  keterangan?: string;
};

export async function listTransaksiPengeluaran(params?: {
  akunKeuanganId?: string;
  /** Beberapa akun sekaligus (mis. semua sub-akun satu kelompok dana). */
  akunKeuanganIds?: string[];
  dari?: string;
  sampai?: string;
  limit?: number;
}): Promise<TransaksiPengeluaranRow[]> {
  const db = await getDb();
  let sql = `
    SELECT t.*, a.nama as akun_keuangan_nama, u.nama as created_by_nama,
           (SELECT COALESCE(SUM(pp.jumlah), 0) FROM transaksi_pengeluaran_pos pp WHERE pp.transaksi_id = t.id) as total_jumlah,
           (SELECT GROUP_CONCAT(TRIM(pp.keterangan), ' ')
            FROM transaksi_pengeluaran_pos pp
            WHERE pp.transaksi_id = t.id
              AND TRIM(COALESCE(pp.keterangan, '')) != '') as pos_keterangan
    FROM transaksi_pengeluaran t
    JOIN akun_keuangan a ON a.id = t.akun_keuangan_id
    LEFT JOIN user u ON u.id = t.created_by
    WHERE 1=1
  `;
  const args: unknown[] = [];
  if (params?.akunKeuanganId) {
    sql += ` AND t.akun_keuangan_id = ?`;
    args.push(params.akunKeuanganId);
  }
  if (params?.akunKeuanganIds) {
    if (params.akunKeuanganIds.length === 0) return [];
    sql += ` AND t.akun_keuangan_id IN (${params.akunKeuanganIds.map(() => '?').join(', ')})`;
    args.push(...params.akunKeuanganIds);
  }
  if (params?.dari) {
    sql += ` AND t.tanggal >= ?`;
    args.push(params.dari);
  }
  if (params?.sampai) {
    sql += ` AND t.tanggal <= ?`;
    args.push(params.sampai);
  }
  sql += ` ORDER BY t.tanggal DESC, t.created_at DESC`;
  if (params?.limit && params.limit > 0) {
    sql += ` LIMIT ?`;
    args.push(params.limit);
  }
  return db.select<TransaksiPengeluaranRow[]>(sql, args);
}

export async function getTransaksiPengeluaran(id: string): Promise<TransaksiPengeluaranRow | null> {
  const rows = await listTransaksiPengeluaran();
  const row = rows.find((r) => r.id === id);
  if (!row) return null;
  const db = await getDb();
  const pos = await db.select<
    {
      id: string;
      transaksi_id: string;
      pos_biaya_id: string;
      pos_biaya_nama: string;
      jumlah: number;
      keterangan: string | null;
    }[]
  >(
    `SELECT pp.*, pb.nama as pos_biaya_nama
     FROM transaksi_pengeluaran_pos pp
     JOIN pos_biaya pb ON pb.id = pp.pos_biaya_id
     WHERE pp.transaksi_id = ?
     ORDER BY pp.id`,
    [id]
  );
  return {
    ...row,
    pos: pos.map((p) => ({
      id: p.id,
      transaksi_id: p.transaksi_id,
      pos_biaya_id: p.pos_biaya_id,
      pos_biaya_nama: p.pos_biaya_nama,
      jumlah: Math.round(Number(p.jumlah) || 0),
      keterangan: p.keterangan,
    })),
  };
}

export async function createTransaksiPengeluaran(params: {
  akunKeuanganId: string;
  tanggal: string;
  keterangan?: string;
  createdBy: string;
  pos: PengeluaranPosInput[];
  /** Diabaikan — pool ditentukan dari akun (Dana Tim Bantuan → bantuan). */
  plafonPool?: PlafonPool;
}): Promise<string> {
  await assertAkunTransaksional(params.akunKeuanganId);

  const { tanggal, lines } = validatePengeluaranInput(params);
  const plafonPool = await resolvePlafonPoolFromAkun(params.akunKeuanganId);

  if (await isAkunDalamPlafonUtama(params.akunKeuanganId)) {
    await assertPengeluaranKasDudukanAllowed(
      params.akunKeuanganId,
      tanggal,
      lines,
      undefined,
      plafonPool
    );
  }

  const db = await getDb();
  const transaksiId = uuid();
  // Header + rincian pos dalam satu transaksi: tidak ada transaksi tanpa rincian.
  await db.batch([
    {
      sql: `INSERT INTO transaksi_pengeluaran (id, akun_keuangan_id, tanggal, keterangan, plafon_pool, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`,
      bind: [
        transaksiId,
        params.akunKeuanganId,
        tanggal,
        params.keterangan?.trim() || null,
        plafonPool,
        params.createdBy,
      ],
    },
    ...posInserts(transaksiId, lines),
  ]);

  return transaksiId;
}

function posInserts(
  transaksiId: string,
  lines: { posBiayaId: string; jumlah: number; keterangan: string | null }[]
) {
  return lines.map((line) => ({
    sql: `INSERT INTO transaksi_pengeluaran_pos (id, transaksi_id, pos_biaya_id, jumlah, keterangan)
       VALUES (?, ?, ?, ?, ?)`,
    bind: [uuid(), transaksiId, line.posBiayaId, line.jumlah, line.keterangan],
  }));
}

function validatePengeluaranInput(params: {
  akunKeuanganId: string;
  tanggal: string;
  pos: PengeluaranPosInput[];
}): { tanggal: string; lines: { posBiayaId: string; jumlah: number; keterangan: string | null }[] } {
  if (!params.pos.length) throw new Error("Minimal satu pos biaya");

  const tanggal = parseIsoDateString(params.tanggal);
  if (!tanggal) throw new Error("Tanggal tidak valid");

  const lines = params.pos.map((p) => {
    const jumlah = parseJumlahPembayaran(p.jumlah);
    if (jumlah <= 0) throw new Error("Jumlah pos biaya harus lebih dari 0");
    if (!p.posBiayaId?.trim()) throw new Error("Pos biaya wajib dipilih");
    return {
      posBiayaId: p.posBiayaId.trim(),
      jumlah,
      keterangan: p.keterangan?.trim() || null,
    };
  });

  return { tanggal, lines };
}

export async function updateTransaksiPengeluaran(
  id: string,
  params: {
    akunKeuanganId: string;
    tanggal: string;
    keterangan?: string;
    pos: PengeluaranPosInput[];
    /** Diabaikan — pool ditentukan dari akun. */
    plafonPool?: PlafonPool;
  }
): Promise<void> {
  await assertAkunTransaksional(params.akunKeuanganId);

  const db = await getDb();
  const existing = await db.select<{ id: string }[]>(
    `SELECT id FROM transaksi_pengeluaran WHERE id = ?`,
    [id]
  );
  if (!existing[0]) throw new Error("Transaksi pengeluaran tidak ditemukan");

  const { tanggal, lines } = validatePengeluaranInput(params);
  const plafonPool = await resolvePlafonPoolFromAkun(params.akunKeuanganId);

  if (await isAkunDalamPlafonUtama(params.akunKeuanganId)) {
    await assertPengeluaranKasDudukanAllowed(
      params.akunKeuanganId,
      tanggal,
      lines,
      id,
      plafonPool
    );
  }

  await db.batch([
    {
      sql: `UPDATE transaksi_pengeluaran
     SET akun_keuangan_id = ?, tanggal = ?, keterangan = ?, plafon_pool = ?
     WHERE id = ?`,
      bind: [params.akunKeuanganId, tanggal, params.keterangan?.trim() || null, plafonPool, id],
    },
    { sql: `DELETE FROM transaksi_pengeluaran_pos WHERE transaksi_id = ?`, bind: [id] },
    ...posInserts(id, lines),
  ]);
}

export async function deleteTransaksiPengeluaran(id: string): Promise<void> {
  const db = await getDb();
  await db.batch([
    { sql: `DELETE FROM transaksi_pengeluaran_pos WHERE transaksi_id = ?`, bind: [id] },
    { sql: `DELETE FROM transaksi_pengeluaran WHERE id = ?`, bind: [id] },
  ]);
}
