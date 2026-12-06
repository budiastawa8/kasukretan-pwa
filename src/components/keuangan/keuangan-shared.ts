import type { AkunKeuanganRow } from "../../lib/types";

/** Kelas kolom baris pos (pemasukan/pengeluaran). */
export const POS_ROW_POS_CLASS = "w-full min-w-0 sm:min-w-[calc(10rem-50pt)] sm:flex-1";
export const POS_ROW_JUMLAH_CLASS = "w-full sm:w-[calc(7rem+50pt)] sm:shrink-0";

export const PHONE_ROW_CARD =
  "rounded-lg border border-copper-200/90 bg-card px-3 py-2.5 shadow-sm shadow-copper-950/5";

export function matchesNeedle(haystack: string | null | undefined, needle: string): boolean {
  if (!needle) return true;
  return (haystack ?? "").toLowerCase().includes(needle);
}

export type KeuanganRiwayatFilter = {
  /** undefined = semua akun. */
  akunIds?: string[];
  dari?: string;
  sampai?: string;
};

/** Data & aksi bersama halaman Keuangan yang dibutuhkan tab Transfer/Pemasukan/Pengeluaran. */
export type KeuanganTabDeps = {
  akun: AkunKeuanganRow[];
  akunTransaksional: AkunKeuanganRow[];
  canEdit: boolean;
  userId: string | undefined;
  setError: (message: string) => void;
  /** Tampilkan pesan sukses di halaman Keuangan (banner). */
  onSaved: (message: string) => void;
  /** Filter dari tab Semua Transaksi (akun + periode); kosong = tanpa filter. */
  filter: KeuanganRiwayatFilter;
  /** Muat ulang buku kas + ringkasan saldo setelah data berubah. */
  refreshSaldo: () => Promise<unknown>;
};
