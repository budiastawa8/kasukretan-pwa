import type { Banjar } from "./types";
import { compareKramaWilayah } from "./wilayah-order";
import type { LaporanPdfInput } from "./laporan-pdf";
import {
  formatRupiah,
  formatStatusBayarPaturunan,
  statusBayarPaturunan,
  type PaturunanStatusBayar,
} from "./paturunan-hitung";
import type { PaturunanKramaRow } from "./services/paturunan";

export const LAPORAN_PATURUNAN_HEADERS = [
  "No",
  "No. Pipil",
  "Pengarep",
  "Tagihan",
  "Dibayar",
  "Punia",
  "Sisa",
  "Status",
] as const;

/** Kunci status per baris (untuk pewarnaan kolom Status di PDF). */
export type LaporanPaturunanStatusKey = PaturunanStatusBayar | "tidak_wajib";

const JENIS_MIPIL_ORDER = [
  "ngarep jangkep",
  "ngarep balu",
  "ngarep nyapihan",
  "nyada",
] as const;

function resolveBanjarNama(rows: PaturunanKramaRow[], banjarId: string, banjar: Banjar[]): string {
  if (banjarId) {
    const picked = banjar.find((b) => b.id === banjarId);
    if (picked?.nama?.trim()) return picked.nama.trim();
  }
  const names = [...new Set(rows.map((r) => r.banjar_nama?.trim() || "—"))];
  if (names.length === 1) return names[0]!;
  return "SEMUA BANJAR";
}

function resolveTempekNama(rows: PaturunanKramaRow[]): string {
  const names = [
    ...new Set(rows.map((r) => r.tempek_nama?.trim()).filter((n): n is string => !!n)),
  ];
  if (names.length === 1) return names[0]!;
  if (names.length === 0) return "—";
  return "SEMUA TEMPEK";
}

/**
 * Teks kolom Status di PDF. Baris yang sudah lewat tanggal target dan belum lunas
 * diberi penanda "Lewat target" (bukan "Telat", agar tidak terbaca "belum telat").
 */
function statusCellText(r: PaturunanKramaRow): string {
  if (r.tagihan == null) return "—";
  const label = formatStatusBayarPaturunan(r.tagihan, r.dibayar ?? 0, r.punia ?? 0);
  return r.peringatan_telat ? `${label} · Lewat target` : label;
}

function rowStatusKey(r: PaturunanKramaRow): LaporanPaturunanStatusKey {
  if (r.tagihan == null) return "tidak_wajib";
  return statusBayarPaturunan(r.tagihan, r.dibayar ?? 0, r.punia ?? 0);
}

function normalizeJenisOrderName(nama: string): string {
  return nama.trim().replace(/^krama\s+/i, "").toLowerCase();
}

function jenisMipilRank(nama: string): number {
  const n = normalizeJenisOrderName(nama);
  const idx = JENIS_MIPIL_ORDER.indexOf(n as (typeof JENIS_MIPIL_ORDER)[number]);
  return idx >= 0 ? idx : JENIS_MIPIL_ORDER.length;
}

function formatArahanGroupLabel(arahanNama: string): string {
  return `Arahan : ${arahanNama.trim() || "—"}`;
}

function labeledBanjarNama(banjarNama: string): string {
  const t = banjarNama.trim();
  if (!t) return "Banjar —";
  if (/^banjar\s/i.test(t)) return t;
  return `Banjar ${t}`;
}

function formatBanjarBandLabel(banjarNama: string): string {
  return labeledBanjarNama(banjarNama).toLocaleUpperCase("id-ID");
}

function formatTempekBandLabel(tempekNama: string | null | undefined): string {
  const name = tempekNama?.trim() || "—";
  return name === "—" ? "Tempek —" : `Tempek ${name}`;
}

function wilayahSectionKey(row: PaturunanKramaRow): string {
  const banjar = row.banjar_id?.trim() || row.banjar_nama?.trim() || "—";
  const tempek = row.tempek_nama?.trim() || "—";
  const arahan = row.arahan_nama?.trim() || "—";
  return `${banjar}\0${tempek}\0${arahan}`;
}

function formatJenisGroupLabel(jenisNama: string): string {
  const n = jenisNama.trim() || "—";
  if (/^krama\s/i.test(n)) return `${n} :`;
  return `Krama ${n} :`;
}

function compareNomorKartu(a: string, b: string): number {
  return a.localeCompare(b, "id", { numeric: true });
}

function compareJenisGroups(a: PaturunanKramaRow[], b: PaturunanKramaRow[]): number {
  const aName = a[0]?.jenis_nama ?? "";
  const bName = b[0]?.jenis_nama ?? "";
  const byRank = jenisMipilRank(aName) - jenisMipilRank(bName);
  if (byRank !== 0) return byRank;
  return aName.localeCompare(bName, "id");
}

function groupByKey(
  rows: PaturunanKramaRow[],
  keyFn: (row: PaturunanKramaRow) => string
): Map<string, PaturunanKramaRow[]> {
  const map = new Map<string, PaturunanKramaRow[]>();
  for (const row of rows) {
    const key = keyFn(row);
    const list = map.get(key) ?? [];
    list.push(row);
    map.set(key, list);
  }
  return map;
}

function groupRowsByJenis(rows: PaturunanKramaRow[]): PaturunanKramaRow[][] {
  return [...groupByKey(rows, (r) => r.jenis_nama?.trim() || "—").values()].sort(
    compareJenisGroups
  );
}

function fmtRp(n: number): string {
  return n > 0 ? formatRupiah(n) : "—";
}

/** Persentase terhadap tagihan (1 desimal, id-ID). Tagihan 0 → "—". */
function pctTerhadapTagihan(nilai: number, tagihan: number): string {
  if (tagihan <= 0) return "—";
  const pct = (nilai / tagihan) * 100;
  return `${pct.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

function sumArahanMoney(rows: PaturunanKramaRow[]) {
  return {
    tagihan: rows.reduce((s, r) => s + (r.tagihan ?? 0), 0),
    dibayar: rows.reduce((s, r) => s + (r.dibayar ?? 0), 0),
    punia: rows.reduce((s, r) => s + (r.punia ?? 0), 0),
    sisa: rows.reduce((s, r) => s + (r.sisa ?? 0), 0),
  };
}

function buildGroupedTableRows(
  rows: PaturunanKramaRow[],
  rowFontSize: number
): {
  tableRows: (string | number)[][];
  groupBandRows: Record<number, string>;
  groupBandFontSize: Record<number, number>;
  statusKeys: (LaporanPaturunanStatusKey | undefined)[];
  boldRows: number[];
  highlightRows: number[];
  thickBorderBeforeRows: number[];
} {
  const tableRows: (string | number)[][] = [];
  const groupBandRows: Record<number, string> = {};
  const groupBandFontSize: Record<number, number> = {};
  const statusKeys: (LaporanPaturunanStatusKey | undefined)[] = [];
  const boldRows: number[] = [];
  const highlightRows: number[] = [];
  const thickBorderBeforeRows: number[] = [];
  const sortedRows = [...rows].sort(compareKramaWilayah);
  const separateBanjar = new Set(sortedRows.map((r) => r.banjar_id?.trim() || r.banjar_nama?.trim() || "—")).size > 1;
  const separateTempek =
    new Set(sortedRows.map((r) => `${r.banjar_id?.trim() || r.banjar_nama?.trim() || "—"}|${r.tempek_nama?.trim() || "—"}`)).size > 1;
  const nested = separateBanjar || separateTempek;

  type WilayahSection = {
    banjarNama: string;
    tempekNama: string | null | undefined;
    arahanNama: string;
    rows: PaturunanKramaRow[];
  };
  const sections: WilayahSection[] = [];
  for (const row of sortedRows) {
    const key = wilayahSectionKey(row);
    const last = sections[sections.length - 1];
    if (!last || wilayahSectionKey(last.rows[0]!) !== key) {
      sections.push({
        banjarNama: row.banjar_nama,
        tempekNama: row.tempek_nama,
        arahanNama: row.arahan_nama?.trim() || "—",
        rows: [row],
      });
    } else {
      last.rows.push(row);
    }
  }

  let no = 0;
  let lastBanjarKey = "";
  let lastBanjarNama = "";
  let lastTempekKey = "";
  let lastTempekNama: string | null | undefined = "";
  let banjarRows: PaturunanKramaRow[] = [];
  let tempekRows: PaturunanKramaRow[] = [];

  const pushBand = (label: string, fontDelta?: number, opts?: { separatorBefore?: boolean }) => {
    const idx = tableRows.length;
    groupBandRows[idx] = label;
    if (nested && fontDelta != null) groupBandFontSize[idx] = rowFontSize + fontDelta;
    tableRows.push([]);
    statusKeys.push(undefined);
    if (opts?.separatorBefore) thickBorderBeforeRows.push(idx);
  };

  const pushSubtotal = (
    cells: (string | number)[],
    opts?: { separatorBefore?: boolean }
  ) => {
    const idx = tableRows.length;
    tableRows.push(cells);
    statusKeys.push(undefined);
    boldRows.push(idx);
    highlightRows.push(idx);
    if (opts?.separatorBefore) thickBorderBeforeRows.push(idx);
  };

  const pushMoneySubtotal = (label: string, source: PaturunanKramaRow[], separatorBefore = false) => {
    const sums = sumArahanMoney(source);
    pushSubtotal(
      ["", "", label, fmtRp(sums.tagihan), fmtRp(sums.dibayar), fmtRp(sums.punia), fmtRp(sums.sisa), ""],
      { separatorBefore }
    );
  };

  const flushTempekSubtotal = () => {
    if (!separateTempek || tempekRows.length === 0) return;
    pushMoneySubtotal(`Jumlah Tempek : ${lastTempekNama?.trim() || "—"}`, tempekRows);
    tempekRows = [];
  };

  const flushBanjarSubtotal = () => {
    if (!separateBanjar || banjarRows.length === 0) return;
    pushMoneySubtotal(`Jumlah Banjar : ${labeledBanjarNama(lastBanjarNama)}`, banjarRows);
    banjarRows = [];
  };

  for (const section of sections) {
    const sample = section.rows[0]!;
    const banjarKey = sample.banjar_id?.trim() || sample.banjar_nama?.trim() || "—";
    const tempekKey = `${banjarKey}|${sample.tempek_nama?.trim() || "—"}`;

    if (banjarKey !== lastBanjarKey) {
      if (lastBanjarKey) {
        flushTempekSubtotal();
        flushBanjarSubtotal();
      }
      if (separateBanjar) {
        pushBand(formatBanjarBandLabel(section.banjarNama), 2, {
          separatorBefore: tableRows.length > 0,
        });
      }
      lastBanjarKey = banjarKey;
      lastBanjarNama = section.banjarNama;
      lastTempekKey = "";
    }

    if (tempekKey !== lastTempekKey) {
      if (lastTempekKey) flushTempekSubtotal();
      if (separateTempek) {
        pushBand(formatTempekBandLabel(section.tempekNama), 1.5, {
          separatorBefore: !separateBanjar && tableRows.length > 0,
        });
        no = 0;
      }
      lastTempekKey = tempekKey;
      lastTempekNama = section.tempekNama;
    }

    pushBand(formatArahanGroupLabel(section.arahanNama), 1);

    for (const groupRows of groupRowsByJenis(section.rows)) {
      const sorted = [...groupRows].sort((a, b) => compareNomorKartu(a.nomor_kartu, b.nomor_kartu));
      const jenisNama = sorted[0]?.jenis_nama?.trim() || "—";
      pushBand(formatJenisGroupLabel(jenisNama), 0.5);

      for (const r of sorted) {
        no += 1;
        statusKeys.push(rowStatusKey(r));
        tableRows.push([
          no,
          r.nomor_kartu,
          r.kepala_nama,
          r.tagihan != null ? formatRupiah(r.tagihan) : "—",
          r.dibayar != null ? formatRupiah(r.dibayar) : "—",
          r.punia != null ? formatRupiah(r.punia) : "—",
          r.sisa != null ? formatRupiah(r.sisa) : "—",
          statusCellText(r),
        ]);
      }
    }

    pushMoneySubtotal(`Jumlah Arahan : ${section.arahanNama}`, section.rows);
    tempekRows.push(...section.rows);
    banjarRows.push(...section.rows);
  }

  flushTempekSubtotal();
  flushBanjarSubtotal();

  const total = sumArahanMoney(sortedRows);
  pushMoneySubtotal("JUMLAH KESELURUHAN", sortedRows, true);
  pushSubtotal([
    "",
    "",
    "Dibayar terhadap Tagihan",
    "",
    pctTerhadapTagihan(total.dibayar, total.tagihan),
    "",
    "",
    "",
  ]);
  pushSubtotal([
    "",
    "",
    "Sisa terhadap Tagihan",
    "",
    "",
    "",
    pctTerhadapTagihan(total.sisa, total.tagihan),
    "",
  ]);

  return {
    tableRows,
    groupBandRows,
    groupBandFontSize,
    statusKeys,
    boldRows,
    highlightRows,
    thickBorderBeforeRows,
  };
}

export function buildLaporanPaturunanPdfInput(opts: {
  rows: PaturunanKramaRow[];
  iuranNama: string;
  banjarId: string;
  banjar: Banjar[];
  filenameSlug: string;
}): LaporanPdfInput {
  const { rows, iuranNama, banjarId, banjar, filenameSlug } = opts;
  const banjarNama = resolveBanjarNama(rows, banjarId, banjar);
  const tempekNama = resolveTempekNama(rows);
  const rowFontSize = 8;
  const {
    tableRows,
    groupBandRows,
    groupBandFontSize,
    statusKeys,
    boldRows,
    highlightRows,
    thickBorderBeforeRows,
  } = buildGroupedTableRows(rows, rowFontSize);

  return {
    filename: `laporan-paturunan-${filenameSlug}`,
    judul: "Laporan Paturunan",
    subjudul: iuranNama,
    subjudulUppercase: true,
    periode: "",
    metaLines: [`BANJAR ADAT: ${banjarNama}`, `TEMPEK: ${tempekNama}`],
    headers: [...LAPORAN_PATURUNAN_HEADERS],
    rows: tableRows,
    groupBandRows,
    groupBandFontSize,
    boldRows,
    highlightRows,
    thickBorderBeforeRows,
    compactColumns: [0, 1],
    compactColumnExtraPt: { 0: 5, 1: 30 },
    fixedColumnWidthsPt: { 3: 65, 4: 65, 5: 65, 6: 65, 7: 45 },
    columnFractions: [0, 0, 1, 0, 0, 0, 0, 0],
    alignRight: [0, 3, 4, 5, 6],
    wrapColumns: [2, 7],
    rowFontSize,
    headerFontSize: 8.5,
    statusColumnIndex: 7,
    rowStatusKeys: statusKeys,
    tableFont: "barlow-condensed",
    fillPageVertically: true,
    tableBottomMarginMm: 5,
    rowLineLeading: 1.2,
    rowPadMm: 1,
    continuationHeaderMm: 4.5,
  };
}
