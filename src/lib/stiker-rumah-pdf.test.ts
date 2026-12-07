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
});

describe("stiker-rumah-pdf", () => {
  it("grid 5 cm di A4 = 3 x 5", () => {
    expect(hitungGridStiker(STIKER_OPSI_DEFAULT)).toEqual({ kolom: 3, baris: 5, perHalaman: 15 });
  });

  it("ukuran terlalu besar → 0 per halaman", () => {
    expect(hitungGridStiker({ ukuranMm: 250, jarakMm: 3, marginMm: 8 }).perHalaman).toBe(0);
  });

  it("nama berkas aman", () => {
    expect(stikerRumahPdfFilename("Banjar Ubud / Tamiu", "2026-12-07")).toBe(
      "stiker-rumah-banjar-ubud-tamiu-2026-12-07"
    );
  });

  it("16 stiker → 2 halaman", async () => {
    const bytes = await generateStikerRumahPdf(Array.from({ length: 16 }, (_, i) => item(i + 1)));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
  });
});
