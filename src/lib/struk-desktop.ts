import type { StrukDudukanPdfPayload, StrukDudukanPeriodeLine } from "./struk-pembayaran-dudukan-pdf";
import type { StrukPaturunanPdfPayload } from "./struk-pembayaran-paturunan-pdf";
import { stashPetugasStrukPreview, PETUGAS_STRUK_PREVIEW_PATH } from "./petugas-struk-preview";

function slug(s: string): string {
  return s.replace(/\W/g, "");
}

export function buildStrukPaturunanDialog(params: {
  iuranNama: string;
  nomorKartu: string;
  kepalaNama: string;
  banjarNama: string;
  tempekNama?: string | null;
  arahanNama?: string | null;
  wajib: number;
  punia: number;
  tanggal: string;
  petugasNama: string;
  akunNama?: string;
  keterangan?: string;
}): StrukPaturunanPdfPayload {
  return {
    filename: `struk-paturunan-${slug(params.nomorKartu)}-${params.tanggal}`,
    iuranNama: params.iuranNama,
    krama: {
      nomor_kartu: params.nomorKartu,
      kepala_nama: params.kepalaNama,
      banjar_nama: params.banjarNama,
      jenis_nama: null,
      tempek_nama: params.tempekNama ?? null,
      arahan_nama: params.arahanNama ?? null,
    },
    wajib: params.wajib,
    punia: params.punia,
    total: params.wajib + params.punia,
    tanggal: params.tanggal,
    petugasNama: params.petugasNama,
    akunNama: params.akunNama,
    keterangan: params.keterangan,
  };
}

export function buildStrukDudukanDialog(params: {
  detail: { nomor_kartu: string; kepala_nama: string; jenis_nama?: string | null; alamat?: string | null };
  items: StrukDudukanPeriodeLine[];
  potongan?: StrukDudukanPeriodeLine[];
  tanggal: string;
  petugasNama: string;
}): StrukDudukanPdfPayload {
  const { detail } = params;
  return {
    filename: `struk-dudukan-${slug(detail.nomor_kartu)}-${params.tanggal}`,
    krama: {
      pengajeg_nama: detail.kepala_nama,
      nomor_pemasih: detail.nomor_kartu,
      jenis_krama: detail.jenis_nama?.trim() || "—",
      alamat_pemasih: detail.alamat?.trim() || "—",
    },
    items: params.items,
    potongan: params.potongan?.length ? params.potongan : undefined,
    total: params.items.reduce((s, i) => s + i.jumlah, 0),
    tanggal: params.tanggal,
    petugasNama: params.petugasNama,
  };
}

/** Simpan payload lalu buka halaman struk; tombol Kembali mengarah ke halaman asal. */
export function bukaStrukDesktop(
  navigate: (to: string) => void,
  state:
    | { kind: "paturunan"; payload: StrukPaturunanPdfPayload }
    | { kind: "dudukan"; payload: StrukDudukanPdfPayload },
  backTo: string
): void {
  stashPetugasStrukPreview({ ...state, backTo, backLabel: "Kembali" });
  navigate(PETUGAS_STRUK_PREVIEW_PATH);
}
