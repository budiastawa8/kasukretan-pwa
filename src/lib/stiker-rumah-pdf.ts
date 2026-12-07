import { PDFDocument, rgb } from "pdf-lib";
import { generateKartuQrPngBytes } from "./kartu-qr";
import {
  COLOR_TEXT,
  MM,
  createPdfFonts,
  drawCenteredText,
  truncatePdf,
} from "./pdf-common";

export type StikerRumahItem = {
  nomor_kartu: string;
  kepala_nama: string;
  banjar_nama: string;
  tempek_nama: string | null;
};

export type StikerRumahOpsi = {
  /** Sisi stiker (persegi), mm. */
  ukuranMm: number;
  /** Jarak antar stiker, mm. */
  jarakMm: number;
  /** Margin halaman, mm. */
  marginMm: number;
};

export const STIKER_OPSI_DEFAULT: StikerRumahOpsi = { ukuranMm: 50, jarakMm: 3, marginMm: 8 };

const A4_W = 210;
const A4_H = 297;

export type StikerGrid = { kolom: number; baris: number; perHalaman: number };

/** Berapa stiker muat dalam satu lembar A4 portrait. */
export function hitungGridStiker(opsi: StikerRumahOpsi): StikerGrid {
  const area = (total: number) => total - 2 * opsi.marginMm + opsi.jarakMm;
  const sel = opsi.ukuranMm + opsi.jarakMm;
  const kolom = Math.max(0, Math.floor(area(A4_W) / sel));
  const baris = Math.max(0, Math.floor(area(A4_H) / sel));
  return { kolom, baris, perHalaman: kolom * baris };
}

export function stikerRumahPdfFilename(label: string, tanggal: string): string {
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "semua";
  return `stiker-rumah-${slug}-${tanggal}`;
}

/**
 * Lembar stiker rumah: QR (nomor kartu, ECC tinggi) + nomor, nama kepala, banjar/tempek.
 * Sengaja tanpa NIK/alamat — stiker terlihat publik.
 */
export async function generateStikerRumahPdf(
  items: StikerRumahItem[],
  opsi: StikerRumahOpsi = STIKER_OPSI_DEFAULT
): Promise<Uint8Array> {
  const grid = hitungGridStiker(opsi);
  if (grid.perHalaman < 1) throw new Error("Ukuran stiker terlalu besar untuk kertas A4.");

  const pdf = await PDFDocument.create();
  const fonts = await createPdfFonts(pdf);
  const sisi = opsi.ukuranMm * MM;
  const sel = (opsi.ukuranMm + opsi.jarakMm) * MM;
  const pageH = A4_H * MM;
  const x0 = opsi.marginMm * MM;
  const yTop = pageH - opsi.marginMm * MM;
  const pad = Math.max(1.5, opsi.ukuranMm * 0.04) * MM;
  const garis = rgb(0.75, 0.75, 0.75);

  const teksH = sisi * 0.3; // area teks di bawah QR
  const qrSisi = sisi - 2 * pad - teksH;
  const tinggiNama = Math.max(5, opsi.ukuranMm * 0.115);
  const tinggiLain = Math.max(4, opsi.ukuranMm * 0.085);

  let page = pdf.addPage([A4_W * MM, pageH]);
  for (let i = 0; i < items.length; i++) {
    const idx = i % grid.perHalaman;
    if (i > 0 && idx === 0) page = pdf.addPage([A4_W * MM, pageH]);
    const item = items[i]!;
    const kol = idx % grid.kolom;
    const bar = Math.floor(idx / grid.kolom);
    const x = x0 + kol * sel;
    const yBawah = yTop - bar * sel - sisi;

    // Garis potong tipis
    page.drawRectangle({ x, y: yBawah, width: sisi, height: sisi, borderColor: garis, borderWidth: 0.5 });

    const qr = await pdf.embedPng(await generateKartuQrPngBytes(item.nomor_kartu, 400, "H"));
    page.drawImage(qr, { x: x + (sisi - qrSisi) / 2, y: yBawah + teksH + pad, width: qrSisi, height: qrSisi });

    const maxChar = Math.floor(opsi.ukuranMm / 1.9);
    const lokasi = [item.banjar_nama, item.tempek_nama].filter(Boolean).join(" / ");
    drawCenteredText(page, item.nomor_kartu, x, sisi, yBawah + teksH - tinggiLain * 0.2 - pad / 2, tinggiNama, fonts.bold, COLOR_TEXT);
    drawCenteredText(page, truncatePdf(item.kepala_nama, maxChar), x, sisi, yBawah + teksH * 0.42, tinggiLain, fonts.regular, COLOR_TEXT);
    drawCenteredText(page, truncatePdf(lokasi, maxChar), x, sisi, yBawah + teksH * 0.12, tinggiLain, fonts.regular, COLOR_TEXT);
  }

  if (items.length === 0) pdf.addPage([A4_W * MM, pageH]);
  return pdf.save();
}
