import { describe, expect, it } from "vitest";
import type { LaporanPdfInput } from "./laporan-pdf";
import { buildLaporanPaturunanPdfInput } from "./laporan-paturunan-pdf";
import { formatRupiah } from "./paturunan-hitung";
import type { PaturunanKramaRow } from "./services/paturunan";

function krama(
  partial: Partial<PaturunanKramaRow> &
    Pick<PaturunanKramaRow, "nomor_kartu" | "banjar_id" | "banjar_nama" | "banjar_kode">
): PaturunanKramaRow {
  return {
    id: partial.nomor_kartu,
    kepala_nama: "Pengarep",
    jenis_nama: "Ngarep Jangkep",
    paturunan_persen: 100,
    tagihan: 100_000,
    dibayar: 0,
    punia: 0,
    sisa: 100_000,
    tempek_nama: "Tegal",
    tempek_created_at: "2020-01-01",
    arahan_nama: "Utara",
    arahan_created_at: "2020-01-01",
    status_pipil: "aktif",
    tanggal_terdaftar: "2020-01-01",
    peringatan_telat: false,
    ...partial,
  };
}

function pdf(rows: PaturunanKramaRow[], banjarId = ""): LaporanPdfInput {
  return buildLaporanPaturunanPdfInput({
    rows,
    iuranNama: "Paturunan 2026",
    banjarId,
    banjar: [],
    filenameSlug: "test",
  });
}

function bandLabels(input: LaporanPdfInput): string[] {
  return Object.entries(input.groupBandRows ?? {})
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([, label]) => label);
}

function subtotalLabels(input: LaporanPdfInput): string[] {
  const bands = new Set(Object.keys(input.groupBandRows ?? {}));
  return (input.rows ?? [])
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => !bands.has(String(index)))
    .map(({ row }) => String(row[2] ?? ""))
    .filter((label) => label.startsWith("Jumlah") || label === "JUMLAH KESELURUHAN");
}

function nomorUrut(input: LaporanPdfInput): number[] {
  const bands = new Set(Object.keys(input.groupBandRows ?? {}));
  return (input.rows ?? [])
    .map((row, index) => ({ row, index }))
    .filter(({ row, index }) => !bands.has(String(index)) && typeof row[0] === "number")
    .map(({ row }) => row[0] as number);
}

function subtotalTagihan(input: LaporanPdfInput, label: string): string | undefined {
  const found = (input.rows ?? []).find((row) => row[2] === label);
  return found ? String(found[3]) : undefined;
}

describe("buildLaporanPaturunanPdfInput", () => {
  it("tetap mengelompokkan arahan dan jenis bila hanya satu banjar dan satu tempek", () => {
    const input = pdf([
      krama({
        nomor_kartu: "2",
        banjar_id: "a",
        banjar_nama: "Adat A",
        banjar_kode: "1",
        jenis_nama: "Nyada",
        arahan_nama: "Utara",
      }),
      krama({
        nomor_kartu: "10",
        banjar_id: "a",
        banjar_nama: "Adat A",
        banjar_kode: "1",
        jenis_nama: "Ngarep Jangkep",
        arahan_nama: "Selatan",
        arahan_created_at: "2020-03-01",
      }),
      krama({
        nomor_kartu: "4",
        banjar_id: "a",
        banjar_nama: "Adat A",
        banjar_kode: "1",
        arahan_nama: "Utara",
      }),
    ]);

    expect(bandLabels(input)).toEqual([
      "Arahan : Utara",
      "Krama Ngarep Jangkep :",
      "Krama Nyada :",
      "Arahan : Selatan",
      "Krama Ngarep Jangkep :",
    ]);
    expect(nomorUrut(input)).toEqual([1, 2, 3]);
    expect(subtotalLabels(input)).toEqual([
      "Jumlah Arahan : Utara",
      "Jumlah Arahan : Selatan",
      "JUMLAH KESELURUHAN",
    ]);
    expect(input.metaLines).toEqual(["BANJAR ADAT: Adat A", "TEMPEK: Tegal"]);
  });

  it("memisahkan tiap banjar dan tempek saat dicetak semua", () => {
    const a = { banjar_id: "a", banjar_nama: "Adat A", banjar_kode: "1" };
    const b = { banjar_id: "b", banjar_nama: "Adat B", banjar_kode: "2" };
    const input = pdf([
      krama({ ...b, nomor_kartu: "1", tempek_nama: "Tegal", arahan_nama: "Utara" }),
      krama({
        ...a,
        nomor_kartu: "7",
        tempek_nama: "Kangin",
        tempek_created_at: "2020-06-01",
        arahan_nama: "Utara",
      }),
      krama({
        ...a,
        nomor_kartu: "2",
        tempek_nama: "Tegal",
        jenis_nama: "Nyada",
        arahan_nama: "Utara",
      }),
      krama({
        ...a,
        nomor_kartu: "3",
        tempek_nama: "Tegal",
        jenis_nama: "Ngarep Balu",
        arahan_nama: "Selatan",
        arahan_created_at: "2020-03-01",
      }),
      krama({ ...a, nomor_kartu: "10", tempek_nama: "Tegal", arahan_nama: "Utara" }),
    ]);

    expect(input.metaLines).toEqual(["BANJAR ADAT: SEMUA BANJAR", "TEMPEK: SEMUA TEMPEK"]);
    expect(bandLabels(input)).toEqual([
      "BANJAR ADAT A",
      "Tempek Tegal",
      "Arahan : Utara",
      "Krama Ngarep Jangkep :",
      "Krama Nyada :",
      "Arahan : Selatan",
      "Krama Ngarep Balu :",
      "Tempek Kangin",
      "Arahan : Utara",
      "Krama Ngarep Jangkep :",
      "BANJAR ADAT B",
      "Tempek Tegal",
      "Arahan : Utara",
      "Krama Ngarep Jangkep :",
    ]);
    expect(bandLabels(input).filter((label) => label === "Arahan : Utara")).toHaveLength(3);
    expect(nomorUrut(input)).toEqual([1, 2, 3, 1, 1]);
    expect(subtotalLabels(input)).toEqual([
      "Jumlah Arahan : Utara",
      "Jumlah Arahan : Selatan",
      "Jumlah Tempek : Tegal",
      "Jumlah Arahan : Utara",
      "Jumlah Tempek : Kangin",
      "Jumlah Banjar : Banjar Adat A",
      "Jumlah Arahan : Utara",
      "Jumlah Tempek : Tegal",
      "Jumlah Banjar : Banjar Adat B",
      "JUMLAH KESELURUHAN",
    ]);
    expect(subtotalTagihan(input, "Jumlah Tempek : Tegal")).toBe(formatRupiah(300_000));
    expect(subtotalTagihan(input, "Jumlah Banjar : Banjar Adat A")).toBe(formatRupiah(400_000));
    expect(subtotalTagihan(input, "JUMLAH KESELURUHAN")).toBe(formatRupiah(500_000));
    expect(input.rowStatusKeys).toHaveLength(input.rows.length);

    const secondBanjar = Object.entries(input.groupBandRows ?? {}).find(([, label]) => label === "BANJAR ADAT B");
    expect(input.thickBorderBeforeRows).toContain(Number(secondBanjar?.[0]));
  });

  it("menambahkan tanda Lewat target pada status baris yang lewat tanggal target", () => {
    const a = { banjar_id: "a", banjar_nama: "Adat A", banjar_kode: "1" };
    const input = pdf([
      krama({ ...a, nomor_kartu: "1", peringatan_telat: true }),
      krama({ ...a, nomor_kartu: "2", peringatan_telat: false }),
    ]);
    const statusOf = (nomor: string) =>
      (input.rows ?? []).find((row) => row[1] === nomor)?.[7];

    expect(statusOf("1")).toBe("Belum · Lewat target");
    expect(statusOf("2")).toBe("Belum");
  });

  it("memisahkan tempek tanpa pita banjar bila banjar hanya satu", () => {
    const a = { banjar_id: "a", banjar_nama: "Adat A", banjar_kode: "1" };
    const input = pdf([
      krama({ ...a, nomor_kartu: "5", tempek_nama: "Kangin", tempek_created_at: "2020-06-01" }),
      krama({ ...a, nomor_kartu: "1", tempek_nama: "Tegal" }),
      krama({ ...a, nomor_kartu: "2", tempek_nama: "Tegal", arahan_nama: "Selatan", arahan_created_at: "2020-04-01" }),
    ]);

    expect(bandLabels(input).some((label) => label.startsWith("BANJAR"))).toBe(false);
    expect(bandLabels(input).filter((label) => label.startsWith("Tempek"))).toEqual([
      "Tempek Tegal",
      "Tempek Kangin",
    ]);
    expect(nomorUrut(input)).toEqual([1, 2, 1]);
    expect(subtotalLabels(input)).toEqual([
      "Jumlah Arahan : Utara",
      "Jumlah Arahan : Selatan",
      "Jumlah Tempek : Tegal",
      "Jumlah Arahan : Utara",
      "Jumlah Tempek : Kangin",
      "JUMLAH KESELURUHAN",
    ]);
    expect(subtotalLabels(input).some((label) => label.startsWith("Jumlah Banjar"))).toBe(false);

    const kangin = Object.entries(input.groupBandRows ?? {}).find(([, label]) => label === "Tempek Kangin");
    expect(input.thickBorderBeforeRows).toContain(Number(kangin?.[0]));
  });
});
