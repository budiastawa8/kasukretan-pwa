/**
 * Satu peta warna untuk modul Keuangan. Warna di sini adalah PENANDA kategori
 * (pengguna membedakan jenis transaksi dan kelompok dana lewat warna), jadi
 * tiap kategori punya satu warna tetap yang dipakai sama di tab, judul form,
 * kartu dana, dan baris Buku Kas. Dipakai sebagai aksen (garis, ikon, badge),
 * bukan latar penuh.
 *
 * Kelas ditulis utuh (bukan dirakit dari nama warna) agar terbaca Tailwind.
 */
import type { AkunKeuanganJenis, BukuKasJenisTransaksi } from "../../lib/types";

export type KeuanganTab = "buku-kas" | "setoran" | "transfer" | "pemasukan" | "pengeluaran";

type TabWarna = {
  active: string;
  inactive: string;
  /** Garis atas berwarna untuk Card form/riwayat tab ini. */
  cardAccent: string;
};

export const WARNA_TAB: Record<KeuanganTab, TabWarna> = {
  "buku-kas": {
    active: "bg-white text-copper-900 shadow-sm border border-copper-300",
    inactive: "text-copper-700 hover:text-copper-900 hover:bg-white/60",
    cardAccent: "border-t-4 border-t-copper-500",
  },
  setoran: {
    active: "bg-amber-100 text-amber-950 shadow-sm border border-amber-400",
    inactive: "text-amber-800 hover:bg-amber-50",
    cardAccent: "border-t-4 border-t-amber-500",
  },
  transfer: {
    active: "bg-sky-100 text-sky-950 shadow-sm border border-sky-400",
    inactive: "text-sky-800 hover:bg-sky-50",
    cardAccent: "border-t-4 border-t-sky-500",
  },
  pemasukan: {
    active: "bg-emerald-100 text-emerald-950 shadow-sm border border-emerald-400",
    inactive: "text-emerald-800 hover:bg-emerald-50",
    cardAccent: "border-t-4 border-t-emerald-500",
  },
  pengeluaran: {
    active: "bg-red-100 text-red-950 shadow-sm border border-red-400",
    inactive: "text-red-800 hover:bg-red-50",
    cardAccent: "border-t-4 border-t-red-500",
  },
};

/** Badge jenis baris Buku Kas + latar tipis baris transfer. */
export function warnaBarisBukuKas(jenis: BukuKasJenisTransaksi): {
  label: string;
  badge: string;
  row: string;
} {
  switch (jenis) {
    case "paturunan":
      return { label: "Paturunan", badge: "bg-emerald-100 text-emerald-900 border-emerald-300", row: "" };
    case "dudukan":
      return { label: "Dudukan", badge: "bg-emerald-100 text-emerald-900 border-emerald-300", row: "" };
    case "pemasukan_lain":
      return { label: "Pemasukan", badge: "bg-emerald-100 text-emerald-900 border-emerald-300", row: "" };
    case "pengeluaran":
      return { label: "Pengeluaran", badge: "bg-red-100 text-red-900 border-red-300", row: "" };
    case "transfer_masuk":
      return { label: "Transfer masuk", badge: "bg-sky-100 text-sky-900 border-sky-300", row: "bg-sky-50/60" };
    case "transfer_keluar":
      return { label: "Transfer keluar", badge: "bg-sky-100 text-sky-900 border-sky-300", row: "bg-sky-50/60" };
  }
}

/** Kelompok dana: aksen kartu ringkasan + badge akun. */
export type WarnaKelompok = {
  /** Garis tepi kiri tebal pada kartu induk. */
  accent: string;
  /** Garis tepi kiri tipis pada bingkai kelompok. */
  sectionAccent: string;
  iconWrap: string;
  badge: string;
  ringSelected: string;
  subSelected: string;
  /** Badge kecil jenis akun (mis. di Buku Kas). */
  chip: string;
};

export function warnaKelompok(jenis: AkunKeuanganJenis | string | null | undefined): WarnaKelompok {
  switch (jenis) {
    case "kas_paturunan":
      return {
        accent: "border-l-[6px] border-l-violet-500",
        sectionAccent: "border-l-4 border-l-violet-400",
        iconWrap: "bg-violet-600 text-white",
        badge: "bg-violet-600 text-white",
        ringSelected: "ring-2 ring-violet-500",
        subSelected: "border-violet-500 bg-violet-50 ring-1 ring-violet-300",
        chip: "bg-violet-100 text-violet-900",
      };
    case "kas_dudukan":
      return {
        accent: "border-l-[6px] border-l-amber-500",
        sectionAccent: "border-l-4 border-l-amber-400",
        iconWrap: "bg-amber-500 text-white",
        badge: "bg-amber-600 text-white",
        ringSelected: "ring-2 ring-amber-500",
        subSelected: "border-amber-500 bg-amber-50 ring-1 ring-amber-300",
        chip: "bg-amber-100 text-amber-900",
      };
    case "dana_tim_bantuan":
      return {
        accent: "border-l-[6px] border-l-teal-500",
        sectionAccent: "border-l-4 border-l-teal-400",
        iconWrap: "bg-teal-600 text-white",
        badge: "bg-teal-700 text-white",
        ringSelected: "ring-2 ring-teal-500",
        subSelected: "border-teal-500 bg-teal-50 ring-1 ring-teal-300",
        chip: "bg-teal-100 text-teal-900",
      };
    default:
      return {
        accent: "border-l-[6px] border-l-copper-500",
        sectionAccent: "border-l-4 border-l-copper-400",
        iconWrap: "bg-copper-600 text-white",
        badge: "bg-copper-700 text-white",
        ringSelected: "ring-2 ring-copper-500",
        subSelected: "border-copper-500 bg-copper-50 ring-1 ring-copper-300",
        chip: "bg-copper-100 text-copper-800",
      };
  }
}
