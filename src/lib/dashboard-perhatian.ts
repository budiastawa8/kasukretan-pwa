import type { PerhatianItem } from "../components/dashboard/DashboardPerhatian";
import type { LaporanEksekutifDemografi } from "./services/laporan-eksekutif";

/**
 * Daftar data yang perlu dilengkapi, diturunkan dari data demografi yang sudah dimuat
 * (tanpa query tambahan ke database). `href` hanya dipakai bila `bisaBuka(path)` benar,
 * supaya peran tanpa hak akses tidak melihat tautan yang akan ditolak RouteGuard.
 */
export function susunPerhatian(opts: {
  demografi: LaporanEksekutifDemografi | null;
  bisaBuka: (path: string) => boolean;
  /** Ringkasan masa berlaku Pemasih; dihilangkan bila belum dimuat. */
  pemasih?: { tidakAktif: number; akanHabis: number } | null;
  /** Ringkasan masa berlaku Pipil; dihilangkan bila belum dimuat atau tidak diberlakukan. */
  pipil?: { tidakAktif: number; akanHabis: number } | null;
}): PerhatianItem[] {
  const { demografi, bisaBuka, pemasih, pipil } = opts;
  if (!demografi) return [];

  const items: PerhatianItem[] = [];
  const kosong = (
    baris: { jenis_id: string; jumlah_krama: number }[],
    label: string,
    path: string
  ) => {
    const n = baris.find((r) => r.jenis_id === "")?.jumlah_krama ?? 0;
    if (n > 0) {
      items.push({
        id: `jenis-kosong-${label}`,
        teks: `${n} ${label} belum diisi jenisnya`,
        href: bisaBuka(path) ? path : undefined,
      });
    }
  };
  kosong(demografi.per_jenis.mipil, "Krama Mipil", "/krama-mipil");
  kosong(demografi.per_jenis.krama_tamiu, "Krama Tamiu", "/krama-pemasih");
  kosong(demografi.per_jenis.tamiu, "Tamiu", "/krama-pemasih");
  if (pemasih) {
    const bisa = bisaBuka("/krama-pemasih");
    const tambah = (n: number, teks: string, filter: string) => {
      if (n > 0) {
        items.push({
          id: `pemasih-${filter}`,
          teks: `${n} Pemasih ${teks}`,
          href: bisa ? `/krama-pemasih?tab=perhatian&filter=${filter}` : undefined,
        });
      }
    };
    tambah(pemasih.tidakAktif, "tidak aktif, perlu diperpanjang", "tidak-aktif");
    tambah(pemasih.akanHabis, "akan habis masa berlakunya", "akan-habis");
  }
  if (pipil) {
    const bisa = bisaBuka("/krama-mipil");
    const tambah = (n: number, teks: string, filter: string) => {
      if (n > 0) {
        items.push({
          id: `pipil-${filter}`,
          teks: `${n} Pipil ${teks}`,
          href: bisa ? `/krama-mipil?tab=perhatian&filter=${filter}` : undefined,
        });
      }
    };
    tambah(pipil.tidakAktif, "habis masa berlakunya, perlu diperpanjang", "tidak-aktif");
    tambah(pipil.akanHabis, "akan habis masa berlakunya", "akan-habis");
  }
  return items;
}
