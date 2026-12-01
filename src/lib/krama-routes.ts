import type { KlasifikasiKode } from "./types";

export function kramaListPath(kode: KlasifikasiKode): string {
  return kode === "MIPIL" ? "/krama-mipil" : "/krama-pemasih";
}

export function kramaNewPath(kode: KlasifikasiKode): string {
  if (kode === "MIPIL") return "/krama-mipil/baru";
  return "/krama-pemasih/baru";
}

export function kramaEditPath(kode: KlasifikasiKode, id: string): string {
  return `${kramaListPath(kode)}/${id}/edit`;
}

export function kramaDetailPath(kode: KlasifikasiKode, id: string): string {
  return `${kramaListPath(kode)}/${id}`;
}

export function kramaCetakPath(kode: KlasifikasiKode, id: string): string {
  return `${kramaDetailPath(kode, id)}/cetak`;
}

/** Flash setelah simpan — ditampilkan di halaman pratinjau Pipil/Pemasih. */
export type KramaAfterSaveFlash = {
  nomorKartu: string;
  label: "Pipil" | "Pemasih";
};

export type KramaDetailLocationState = {
  afterSave?: KramaAfterSaveFlash;
};

export type KramaCetakLocationState = KramaDetailLocationState;
