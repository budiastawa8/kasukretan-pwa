import { describe, expect, it } from "vitest";
import {
  buildRekapPembayaranDudukanExcelRows,
  buildRekapPembayaranDudukanPdfInput,
} from "./laporan-rekap-pembayaran-dudukan-pdf";
import {
  buildRekapPembayaranDudukan,
  type RekapPembayaranDudukanRaw,
} from "./services/laporan-rekap-pembayaran-dudukan";

function raw(p: Partial<RekapPembayaranDudukanRaw>): RekapPembayaranDudukanRaw {
  return {
    krama_id: "k1",
    nomor_kartu: "001",
    nama: "Made",
    banjar_kode: "01",
    tempek_nama: null,
    rt_btn: null,
    jenis_nama: "Krama Tamiu",
    tarif: 10000,
    tahun: 2025,
    bulan: 1,
    jumlah: 10000,
    ...p,
  };
}

describe("buildRekapPembayaranDudukan", () => {
  it("menjumlahkan per krama dan merangkum periode", () => {
    const rekap = buildRekapPembayaranDudukan([
      raw({ bulan: 3 }),
      raw({ bulan: 1 }),
      raw({ bulan: 2 }),
      raw({ krama_id: "k2", nomor_kartu: "002", nama: "Nyoman", bulan: 5, jumlah: 20000 }),
    ]);
    expect(rekap.rows).toHaveLength(2);
    expect(rekap.rows[0]).toMatchObject({ nomor_kartu: "001", total: 30000, periode: "01-03/25" });
    expect(rekap.rows[1]).toMatchObject({ nomor_kartu: "002", total: 20000, periode: "05/25" });
    expect(rekap.grandTotal).toBe(50000);
  });

  it("periode lintas tahun dan abaikan jumlah 0", () => {
    const rekap = buildRekapPembayaranDudukan([
      raw({ tahun: 2024, bulan: 11 }),
      raw({ tahun: 2025, bulan: 2 }),
      raw({ krama_id: "k3", jumlah: 0 }),
    ]);
    expect(rekap.rows).toHaveLength(1);
    expect(rekap.rows[0]!.periode).toBe("11/24 s/d 02/25");
  });

  it("builder PDF dan Excel memuat baris total", () => {
    const rekap = buildRekapPembayaranDudukan([raw({})]);
    const pdf = buildRekapPembayaranDudukanPdfInput({ rekap, dari: "2025-01-01", sampai: "2025-01-31" });
    expect(pdf.headers).toHaveLength(7);
    expect(pdf.rows).toHaveLength(2);
    const xl = buildRekapPembayaranDudukanExcelRows(rekap);
    expect(xl[1]![6]).toBe(10000);
  });
});
