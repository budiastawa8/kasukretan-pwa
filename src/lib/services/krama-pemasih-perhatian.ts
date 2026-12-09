import { getDb } from "../db/client";
import {
  buildPemasihPerhatianItem,
  kategoriPemasihPerhatian,
  kodeKelompok,
  type PemasihPerhatianFilter,
  type PerhatianKelompok,
  type PemasihPerhatianItem,
} from "../pemasih-perhatian";
import { isEnforceMasaBerlakuPipil } from "../ilikita-kebijakan";
import { previewStatusIlikita } from "../status-ilikita";
import type { KlasifikasiKode, KramaDetail } from "../types";
import { getDesaAdat } from "./desa";

export { kategoriPemasihPerhatian };

type PemasihPerhatianRow = {
  id: string;
  nomor_kartu: string;
  jenis_kartu: string;
  klasifikasi_kode: string;
  klasifikasi_nama: string;
  kepala_nama: string;
  jenis_nama?: string | null;
  banjar_nama: string;
  tanggal_terdaftar: string;
  tanggal_berlaku_mulai_pemasih?: string | null;
  masa_berlaku_tahun?: number | null;
  status_pemasih?: string | null;
  status_pipil?: string | null;
};

/** Kolom minimal untuk hitung ringkasan (tanpa join nama kepala/banjar). */
type PemasihRingkasanSlimRow = {
  id: string;
  jenis_kartu: string;
  klasifikasi_kode: string;
  tanggal_terdaftar: string;
  tanggal_berlaku_mulai_pemasih?: string | null;
  masa_berlaku_tahun?: number | null;
  status_pemasih?: string | null;
  status_pipil?: string | null;
  auto_perpanjang_pemasih?: number | null;
};

async function fetchPemasihUntukPerhatian(
  kelompok: PerhatianKelompok = "pemasih"
): Promise<PemasihPerhatianItem[]> {
  const desa = await getDesaAdat();
  if (kelompok === "mipil" && !isEnforceMasaBerlakuPipil(desa)) return [];
  const db = await getDb();
  const rows = await db.select<PemasihPerhatianRow[]>(
    `SELECT k.id, k.nomor_kartu, k.jenis_kartu, k.tanggal_terdaftar, k.tanggal_berlaku_mulai_pemasih, k.status_pemasih, k.status_pipil,
            kk.kode as klasifikasi_kode, kk.nama_tampilan as klasifikasi_nama,
            p.nama_lengkap as kepala_nama,
            COALESCE(jm.nama, jkt.nama, jt.nama) as jenis_nama,
            COALESCE(jm.masa_berlaku_tahun, jkt.masa_berlaku_tahun, jt.masa_berlaku_tahun) as masa_berlaku_tahun,
            b.nama as banjar_nama
     FROM krama k
     JOIN klasifikasi_krama kk ON kk.id = k.klasifikasi_krama_id
     JOIN penduduk p ON p.id = k.kepala_penduduk_id
     JOIN banjar b ON b.id = k.banjar_id
     LEFT JOIN jenis_krama_mipil jm ON jm.id = k.jenis_krama_mipil_id
     LEFT JOIN jenis_krama_tamiu jkt ON jkt.id = k.jenis_krama_tamiu_id
     LEFT JOIN jenis_tamiu jt ON jt.id = k.jenis_tamiu_id
     WHERE k.status_krama = 'aktif' AND kk.kode IN (${kodeKelompok(kelompok)})
     ORDER BY k.nomor_kartu`
  );

  const items: PemasihPerhatianItem[] = [];
  for (const row of rows) {
    const kode = row.klasifikasi_kode as KlasifikasiKode;
    const stub: KramaDetail = {
      id: row.id,
      nomor_kartu: row.nomor_kartu,
      jenis_kartu: row.jenis_kartu as KramaDetail["jenis_kartu"],
      klasifikasi_kode: kode,
      klasifikasi_nama: row.klasifikasi_nama,
      gelar_kepala: "",
      banjar_id: "",
      banjar_nama: row.banjar_nama,
      banjar_kode: "",
      masa_berlaku_tahun: row.masa_berlaku_tahun,
      tanggal_terdaftar: row.tanggal_terdaftar,
      tanggal_berlaku_mulai_pemasih: row.tanggal_berlaku_mulai_pemasih,
      status_krama: "aktif",
      status_pemasih: row.status_pemasih,
      status_pipil: row.status_pipil,
      kepala: { id: "", nama_lengkap: row.kepala_nama, jenis_kelamin: "" },
      jenis_nama: row.jenis_nama,
      anggota_aktif: [],
    };
    previewStatusIlikita(stub, desa);
    const detail = { ...stub, status_pemasih: stub.status_pemasih } as KramaDetail;
    const item = buildPemasihPerhatianItem(detail);
    if (item) items.push(item);
  }
  return items;
}

export async function getPemasihPerhatianRingkasan(
  kelompok: PerhatianKelompok = "pemasih"
): Promise<{
  tidakAktif: number;
  akanHabis: number;
}> {
  const desa = await getDesaAdat();
  if (kelompok === "mipil" && !isEnforceMasaBerlakuPipil(desa)) {
    return { tidakAktif: 0, akanHabis: 0 };
  }
  const db = await getDb();
  const rows = await (
    db.select<PemasihRingkasanSlimRow[]>(
      `SELECT k.id, k.jenis_kartu, k.tanggal_terdaftar, k.tanggal_berlaku_mulai_pemasih, k.status_pemasih, k.status_pipil,
              kk.kode as klasifikasi_kode,
              COALESCE(jm.masa_berlaku_tahun, jkt.masa_berlaku_tahun, jt.masa_berlaku_tahun) as masa_berlaku_tahun,
              COALESCE(jkt.auto_perpanjang, jt.auto_perpanjang) as auto_perpanjang_pemasih
       FROM krama k
       JOIN klasifikasi_krama kk ON kk.id = k.klasifikasi_krama_id
       LEFT JOIN jenis_krama_mipil jm ON jm.id = k.jenis_krama_mipil_id
       LEFT JOIN jenis_krama_tamiu jkt ON jkt.id = k.jenis_krama_tamiu_id
       LEFT JOIN jenis_tamiu jt ON jt.id = k.jenis_tamiu_id
       WHERE k.status_krama = 'aktif' AND kk.kode IN (${kodeKelompok(kelompok)})`
    )
  );

  let tidakAktif = 0;
  let akanHabis = 0;
  for (const row of rows) {
    const kode = row.klasifikasi_kode as KlasifikasiKode;
    const stub: KramaDetail = {
      id: row.id,
      nomor_kartu: "",
      jenis_kartu: row.jenis_kartu as KramaDetail["jenis_kartu"],
      klasifikasi_kode: kode,
      klasifikasi_nama: "",
      gelar_kepala: "",
      banjar_id: "",
      banjar_nama: "",
      banjar_kode: "",
      masa_berlaku_tahun: row.masa_berlaku_tahun,
      tanggal_terdaftar: row.tanggal_terdaftar,
      tanggal_berlaku_mulai_pemasih: row.tanggal_berlaku_mulai_pemasih,
      status_krama: "aktif",
      status_pemasih: row.status_pemasih,
      status_pipil: row.status_pipil,
      auto_perpanjang_pemasih: row.auto_perpanjang_pemasih,
      kepala: { id: "", nama_lengkap: "", jenis_kelamin: "" },
      anggota_aktif: [],
    };
    previewStatusIlikita(stub, desa);
    const kat = kategoriPemasihPerhatian(stub);
    if (kat.tidakAktif) tidakAktif += 1;
    else if (kat.akanHabis) akanHabis += 1;
  }
  return { tidakAktif, akanHabis };
}

export async function listPemasihPerhatian(
  filter?: PemasihPerhatianFilter,
  kelompok: PerhatianKelompok = "pemasih"
): Promise<PemasihPerhatianItem[]> {
  const items = await fetchPemasihUntukPerhatian(kelompok);
  if (!filter) return items;
  return items.filter((i) => i.alasan === filter);
}
