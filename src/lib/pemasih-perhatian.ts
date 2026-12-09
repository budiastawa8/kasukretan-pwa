import { hitungBerlakuSampai, tanggalBerlakuMulaiIso } from "./masa-berlaku";
import {
  formatStatusMasaBerlakuLabel,
  isIlikitaPerpanjanganRelevan,
  isKramaNonaktifTotal,
  statusIlikitaEfektif,
  type StatusIlikitaKode,
} from "./status-ilikita";
import type { KlasifikasiKode, KramaDetail } from "./types";
import { today } from "./utils";

/** Peringatan masa berlaku Pemasih akan habis (hari sebelum tanggal berlaku sampai). */
export const PEMASIH_PERINGATAN_HARI = 30;

/** Kelompok kartu bermasa berlaku: Pemasih (Krama Tamiu/Tamiu) atau Pipil (Krama Mipil). */
export type PerhatianKelompok = "pemasih" | "mipil";

export type PemasihPerhatianFilter = "tidak_aktif" | "akan_habis";

export type PemasihPerhatianItem = {
  id: string;
  nomor_kartu: string;
  klasifikasi_kode: KlasifikasiKode;
  klasifikasi_nama: string;
  kepala_nama: string;
  jenis_nama?: string | null;
  banjar_nama: string;
  status_pemasih: StatusIlikitaKode;
  status_label: string;
  berlaku_sampai: string | null;
  hari_tersisa: number | null;
  alasan: "tidak_aktif" | "akan_habis";
};

/** Keterangan di tab Perlu Perhatian; membedakan masa habis dari status yang belum diperbarui. */
export function keteranganPemasihPerhatian(
  item: Pick<PemasihPerhatianItem, "alasan" | "hari_tersisa">
): string {
  if (item.alasan === "akan_habis") {
    return item.hari_tersisa != null ? `${item.hari_tersisa} hari lagi` : "—";
  }
  if (item.hari_tersisa != null && item.hari_tersisa > 0) {
    return "Status belum diperbarui (tanggal masih berlaku), periksa data";
  }
  return "Masa berlaku habis, perlu perpanjangan";
}

export function hariMenujuBerlakuSampai(berlakuSampaiIso: string | null | undefined): number | null {
  if (!berlakuSampaiIso?.trim()) return null;
  const end = new Date(`${berlakuSampaiIso.slice(0, 10)}T12:00:00Z`);
  const now = new Date(`${today()}T12:00:00Z`);
  if (Number.isNaN(end.getTime())) return null;
  return Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
}

/** Kartu (Pemasih/Pipil) masih aktif dan berlaku sampai dalam ≤ 30 hari (belum lewat). */
export function isPemasihAkanHabis(krama: KramaDetail): boolean {
  if (!isIlikitaPerpanjanganRelevan(krama)) return false;
  if (statusIlikitaEfektif(krama.klasifikasi_kode, krama) !== "aktif") return false;
  const mulai = tanggalBerlakuMulaiIso(krama);
  const akhir = hitungBerlakuSampai(mulai, krama.masa_berlaku_tahun);
  const hari = hariMenujuBerlakuSampai(akhir);
  if (hari == null) return false;
  return hari >= 0 && hari <= PEMASIH_PERINGATAN_HARI;
}

export function kelompokDariKode(kode?: string | null): PerhatianKelompok | null {
  if (kode === "MIPIL") return "mipil";
  if (kode === "KRAMA_TAMIU" || kode === "TAMIU") return "pemasih";
  return null;
}

/** Daftar kode klasifikasi (literal SQL aman, bukan input pengguna) untuk satu kelompok. */
export function kodeKelompok(kelompok: PerhatianKelompok): string {
  return kelompok === "mipil" ? "'MIPIL'" : "'KRAMA_TAMIU', 'TAMIU'";
}

export function buildPemasihPerhatianItem(krama: KramaDetail): PemasihPerhatianItem | null {
  if (!kelompokDariKode(krama.klasifikasi_kode)) return null;
  if (isKramaNonaktifTotal(krama)) return null;

  const mulai = tanggalBerlakuMulaiIso(krama);
  const berlakuSampai = hitungBerlakuSampai(mulai, krama.masa_berlaku_tahun);
  const hariTersisa = hariMenujuBerlakuSampai(berlakuSampai);
  const status = statusIlikitaEfektif(krama.klasifikasi_kode, krama);

  const tidakAktif = status === "tidak_aktif";
  const akanHabis = isPemasihAkanHabis(krama);
  if (!tidakAktif && !akanHabis) return null;

  return {
    id: krama.id,
    nomor_kartu: krama.nomor_kartu,
    klasifikasi_kode: krama.klasifikasi_kode,
    klasifikasi_nama: krama.klasifikasi_nama,
    kepala_nama: krama.kepala.nama_lengkap,
    jenis_nama: krama.jenis_nama,
    banjar_nama: krama.banjar_nama,
    status_pemasih: status,
    status_label: formatStatusMasaBerlakuLabel(status),
    berlaku_sampai: berlakuSampai,
    hari_tersisa: hariTersisa,
    alasan: tidakAktif ? "tidak_aktif" : "akan_habis",
  };
}

export function kategoriPemasihPerhatian(krama: KramaDetail): {
  tidakAktif: boolean;
  akanHabis: boolean;
} {
  if (isKramaNonaktifTotal(krama)) {
    return { tidakAktif: false, akanHabis: false };
  }
  const status = statusIlikitaEfektif(krama.klasifikasi_kode, krama);
  const tidakAktif = status === "tidak_aktif";
  return {
    tidakAktif,
    akanHabis: !tidakAktif && isPemasihAkanHabis(krama),
  };
}
