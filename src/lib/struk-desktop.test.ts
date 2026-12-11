import { describe, expect, it, beforeEach } from "vitest";
import { buildStrukDudukanDialog, buildStrukPaturunanDialog } from "./struk-desktop";
import { findBulkOut } from "./thermal-usb-print";
import {
  readStrukPrinterPrefs,
  writeStrukPrinterPrefs,
  STRUK_PRINTER_DEFAULT,
} from "./struk-printer-settings";

describe("struk desktop", () => {
  it("paturunan: total = wajib + punia, nama berkas aman", () => {
    const p = buildStrukPaturunanDialog({
      iuranNama: "Paturunan 2026",
      nomorKartu: "51.02/A-1",
      kepalaNama: "I Made",
      banjarNama: "Tengah",
      wajib: 150000,
      punia: 20000,
      tanggal: "2026-12-11",
      petugasNama: "Ketut",
    });
    expect(p.total).toBe(170000);
    expect(p.filename).toBe("struk-paturunan-5102A1-2026-12-11");
    expect(p.krama.jenis_nama).toBeNull();
  });

  it("dudukan: total = jumlah item, alamat kosong jadi —", () => {
    const p = buildStrukDudukanDialog({
      detail: { nomor_kartu: "P-9", kepala_nama: "Wayan", jenis_nama: " ", alamat: null },
      items: [
        { tahun: 2026, bulan: 4, jumlah: 25000 },
        { tahun: 2026, bulan: 5, jumlah: 25000 },
      ],
      tanggal: "2026-12-11",
      petugasNama: "Ketut",
    });
    expect(p.total).toBe(50000);
    expect(p.krama.alamat_pemasih).toBe("—");
    expect(p.krama.jenis_krama).toBe("—");
  });
});

describe("pengaturan printer struk", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
  });

  it("default browser 58 mm", () => {
    expect(readStrukPrinterPrefs()).toEqual(STRUK_PRINTER_DEFAULT);
  });

  it("simpan dan baca ulang", () => {
    writeStrukPrinterPrefs({ mode: "usb", widthMm: 80 });
    expect(readStrukPrinterPrefs()).toEqual({ mode: "usb", widthMm: 80 });
  });

  it("lebar 72 mm tersimpan", () => {
    writeStrukPrinterPrefs({ mode: "browser", widthMm: 72 });
    expect(readStrukPrinterPrefs().widthMm).toBe(72);
  });

  it("nilai rusak kembali ke default", () => {
    localStorage.setItem("kasukretan.struk_printer.v1", "{rusak");
    expect(readStrukPrinterPrefs()).toEqual(STRUK_PRINTER_DEFAULT);
    localStorage.setItem("kasukretan.struk_printer.v1", JSON.stringify({ mode: "x", widthMm: 70 }));
    expect(readStrukPrinterPrefs()).toEqual(STRUK_PRINTER_DEFAULT);
  });
});

describe("findBulkOut", () => {
  it("memilih interface kelas printer dengan endpoint bulk OUT", () => {
    const r = findBulkOut({
      configuration: {
        interfaces: [
          {
            interfaceNumber: 0,
            alternates: [
              { interfaceClass: 255, endpoints: [{ endpointNumber: 3, direction: "out", type: "bulk" }] },
            ],
          },
          {
            interfaceNumber: 1,
            alternates: [
              {
                interfaceClass: 7,
                endpoints: [
                  { endpointNumber: 1, direction: "in", type: "bulk" },
                  { endpointNumber: 2, direction: "out", type: "bulk" },
                ],
              },
            ],
          },
        ],
      },
    });
    expect(r).toEqual({ interfaceNumber: 1, endpoint: 2 });
  });

  it("null bila tidak ada endpoint OUT", () => {
    expect(findBulkOut({ configuration: { interfaces: [] } })).toBeNull();
  });
});
