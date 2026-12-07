import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  STIKER_OPSI_DEFAULT,
  generateStikerRumahPdf,
  hitungGridStiker,
  stikerRumahPdfFilename,
} from "./stiker-rumah-pdf";

const item = (n: number) => ({
  nomor_kartu: `NPT-${String(n).padStart(4, "0")}`,
  kepala_nama: `Kepala ${n}`,
  banjar_nama: "Banjar A",
  tempek_nama: null,
  jenis_nama: "Krama Tamiu Rajeg",
});

describe("stiker-rumah-pdf", () => {
  it("grid 6 cm di A4 = 3 x 4", () => {
    expect(hitungGridStiker(STIKER_OPSI_DEFAULT)).toEqual({ kolom: 3, baris: 4, perHalaman: 12 });
  });

  it("ukuran terlalu besar → 0 per halaman", () => {
    expect(hitungGridStiker({ ukuranMm: 250, jarakMm: 3, marginMm: 8 }).perHalaman).toBe(0);
  });

  it("nama berkas aman", () => {
    expect(stikerRumahPdfFilename("Banjar Ubud / Tamiu", "2026-12-07")).toBe(
      "stiker-rumah-banjar-ubud-tamiu-2026-12-07"
    );
  });

  it("header desa adat tanpa logo tidak error", async () => {
    const bytes = await generateStikerRumahPdf([item(1)], STIKER_OPSI_DEFAULT, {
      nama_desa_adat: "Desa Adat Ubud",
      logo_url: null,
      nama_kecamatan: "Ubud",
      nama_kabupaten: "Gianyar",
    });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  it("13 stiker → 2 halaman", async () => {
    const bytes = await generateStikerRumahPdf(Array.from({ length: 13 }, (_, i) => item(i + 1)));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
  });
});
