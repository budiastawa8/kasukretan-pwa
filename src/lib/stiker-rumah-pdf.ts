import { PDFDocument, rgb } from "pdf-lib";
import { generateKartuQrPngBytes } from "./kartu-qr";
import {
  COLOR_TEXT,
  MM,
  createPdfFonts,
  drawCenteredText,
  embedDataUrlImage,
  pdfSafeText,
  truncatePdf,
} from "./pdf-common";
import type { DesaAdat } from "./types";

export type StikerRumahItem = {
  nomor_kartu: string;
  kepala_nama: string;
  banjar_nama: string;
  tempek_nama: string | null;
  /** Jenis krama, mis. "Krama Tamiu Rajeg". */
  jenis_nama?: string | null;
};

export type StikerRumahOpsi = {
  /** Sisi stiker (persegi), mm. */
  ukuranMm: number;
  /** Jarak antar stiker, mm. */
  jarakMm: number;
  /** Margin halaman, mm. */
  marginMm: number;
};

export const STIKER_OPSI_DEFAULT: StikerRumahOpsi = { ukuranMm: 60, jarakMm: 3, marginMm: 8 };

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
  opsi: StikerRumahOpsi = STIKER_OPSI_DEFAULT,
  desa: Pick<DesaAdat, "nama_desa_adat" | "logo_url"> | null = null
): Promise<Uint8Array> {
  const grid = hitungGridStiker(opsi);
  if (grid.perHalaman < 1) throw new Error("Ukuran stiker terlalu besar untuk kertas A4.");

  const pdf = await PDFDocument.create();
  const fonts = await createPdfFonts(pdf);
  const logo = await embedDataUrlImage(pdf, desa?.logo_url);
  const namaDesa = desa?.nama_desa_adat?.trim() ? `DESA ADAT ${desa.nama_desa_adat.trim().replace(/^desa\s+adat\s+/i, "")}`.toUpperCase() : "";
  const sisi = opsi.ukuranMm * MM;
  const sel = (opsi.ukuranMm + opsi.jarakMm) * MM;
  const pageH = A4_H * MM;
  const x0 = opsi.marginMm * MM;
  const yTop = pageH - opsi.marginMm * MM;
  const pad = Math.max(1.5, opsi.ukuranMm * 0.04) * MM;
  const garis = rgb(0.75, 0.75, 0.75);

  // Blok teks (atas→bawah): nomor kartu (selebar QR), nama, jenis krama, banjar/tempek.
  const nomorMax = sisi * 0.13;
  const lain = sisi * 0.055;
  const pitch = lain * 1.08;
  const teksH = pad / 2 + nomorMax * 1.05 + 3 * pitch;
  const headH = namaDesa || logo ? sisi * 0.12 : 0; // header identitas desa adat
  const qrSisi = sisi - 2 * pad - teksH - headH;

  /** Ukuran font terbesar (≤ maks) agar teks muat dalam lebar. */
  const muat = (font: typeof fonts.bold, teks: string, lebar: number, maks: number) =>
    Math.min(maks, (lebar / font.widthOfTextAtSize(teks, 1)) * 0.98);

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

    if (headH > 0) {
      const logoSisi = headH - pad;
      const yHead = yBawah + sisi - headH;
      const xTeks = logo ? x + pad + logoSisi + pad / 2 : x;
      const lebarTeks = logo ? sisi - (xTeks - x) - pad : sisi;
      if (logo) page.drawImage(logo, { x: x + pad, y: yHead + (headH - logoSisi) / 2, width: logoSisi, height: logoSisi });
      if (namaDesa) {
        let ukuran = Math.max(4, opsi.ukuranMm * 0.07);
        while (ukuran > 3 && fonts.bold.widthOfTextAtSize(pdfSafeText(namaDesa), ukuran) > lebarTeks) ukuran -= 0.25;
        drawCenteredText(page, namaDesa, xTeks, lebarTeks, yHead + (headH - ukuran) / 2, ukuran, fonts.bold, COLOR_TEXT);
      }
    }

    const lebar = sisi - 2 * pad;
    const baris = [
      truncatePdf(item.kepala_nama, 40),
      truncatePdf((item.jenis_nama ?? "").toUpperCase(), 40),
      truncatePdf([item.banjar_nama, item.tempek_nama].filter(Boolean).join(" / "), 40),
    ];
    const nomor = pdfSafeText(item.nomor_kartu);
    const nomorUkuran = muat(fonts.bold, nomor, qrSisi, nomorMax);
    const yNomor = yBawah + teksH - nomorUkuran * 0.85;
    drawCenteredText(page, nomor, x, sisi, yNomor, nomorUkuran, fonts.bold, COLOR_TEXT);
    // Dari atas ke bawah: nama, jenis, lokasi (padat).
    let yBaris = yNomor - nomorUkuran * 0.2 - pitch * 0.8;
    baris.forEach((t, n) => {
      if (!t) return;
      const font = n === 0 ? fonts.bold : fonts.regular;
      const ukuran = muat(font, pdfSafeText(t), lebar, lain);
      drawCenteredText(page, t, x, sisi, yBaris, ukuran, font, COLOR_TEXT);
      yBaris -= pitch;
    });
  }

  if (items.length === 0) pdf.addPage([A4_W * MM, pageH]);
  return pdf.save();
}
