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
}): PerhatianItem[] {
  const { demografi, bisaBuka } = opts;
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
  return items;
}
