import type { LaporanPdfInput } from "./laporan-pdf";
import { formatRupiah } from "./dudukan-hitung";
import type { RekapPembayaranDudukan } from "./services/laporan-rekap-pembayaran-dudukan";
import { formatTanggalLahir } from "./utils";

export const REKAP_PEMBAYARAN_DUDUKAN_HEADERS = [
  "No",
  "No. Pemasih",
  "Nama",
  "Jenis Krama",
  "Tarif",
  "Periode Bayar",
  "Total Bayar",
  "Petugas",
] as const;

function fmtRp(n: number): string {
  return n > 0 ? formatRupiah(n) : "—";
}

function formatPeriodeLabel(dari?: string, sampai?: string): string {
  const d = dari?.trim();
  const s = sampai?.trim();
  if (d && s) return `Periode: ${formatTanggalLahir(d)} s.d. ${formatTanggalLahir(s)}`;
  if (d) return `Periode: dari ${formatTanggalLahir(d)}`;
  if (s) return `Periode: sampai ${formatTanggalLahir(s)}`;
  return "Periode: semua tanggal";
}

export function rekapPembayaranDudukanSlug(dari?: string, sampai?: string): string {
  return dari?.trim() || sampai?.trim()
    ? `${dari?.trim() || "awal"}_${sampai?.trim() || "akhir"}`
    : "semua";
}

/** Baris tabel (tanpa format Rp) untuk Excel; baris terakhir = jumlah keseluruhan. */
export function buildRekapPembayaranDudukanExcelRows(
  rekap: RekapPembayaranDudukan
): (string | number)[][] {
  const rows: (string | number)[][] = rekap.rows.map((r, i) => [
    i + 1,
    r.nomor_kartu,
    r.nama,
    r.jenis_nama,
    r.tarif,
    r.periode,
    r.total,
    r.petugas,
  ]);
  rows.push(["JUMLAH KESELURUHAN", "", "", "", "", "", rekap.grandTotal, ""]);
  return rows;
}

export function buildRekapPembayaranDudukanPdfInput(opts: {
  rekap: RekapPembayaranDudukan;
  dari?: string;
  sampai?: string;
  /** Label filter wilayah, mis. "Banjar X · Tempek Y · RT/BTN Z". */
  wilayahLabel?: string;
}): LaporanPdfInput {
  const { rekap, dari, sampai, wilayahLabel } = opts;
  const rows: (string | number)[][] = rekap.rows.map((r, i) => [
    String(i + 1),
    r.nomor_kartu,
    r.nama,
    r.jenis_nama,
    fmtRp(r.tarif),
    r.periode,
    fmtRp(r.total),
    r.petugas,
  ]);
  rows.push(["JUMLAH KESELURUHAN", "", "", "", "", "", formatRupiah(rekap.grandTotal), ""]);
  const footerIdx = rows.length - 1;

  return {
    filename: `rekap-pembayaran-dudukan-${rekapPembayaranDudukanSlug(dari, sampai)}`,
    judul: "Rincian Pembayaran Dudukan per Pemasih",
    subjudul: wilayahLabel || "Semua wilayah",
    periode: formatPeriodeLabel(dari, sampai),
    summaryLines: [
      `Jumlah pemasih: ${rekap.rows.length} · Total bayar: ${formatRupiah(rekap.grandTotal)}`,
    ],
    headers: [...REKAP_PEMBAYARAN_DUDUKAN_HEADERS],
    rows,
    columnFractions: [0.04, 0.11, 0.21, 0.12, 0.09, 0.14, 0.11, 0.18],
    alignRight: [0, 4, 6],
    rowCellMerges: { [footerIdx]: { 0: 6 } },
    rowAlignCenter: { [footerIdx]: [0] },
    boldRows: [footerIdx],
    highlightRows: [footerIdx],
    thickBorderBeforeRows: [footerIdx],
    orientation: "portrait",
    rowFontSize: 8,
    headerFontSize: 8,
    wrapColumns: [1, 2, 3, 5, 7],
    wrapHeaderColumns: [1, 5, 6],
    tableBottomMarginMm: 5,
    rowLineLeading: 1.2,
    rowPadMm: 1,
    continuationHeaderMm: 4.5,
    summaryFontSize: 9,
  };
}
