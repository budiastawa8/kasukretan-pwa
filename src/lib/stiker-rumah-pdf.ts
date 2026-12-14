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
  /** Alamat rumah (baris paling bawah). */
  alamat?: string | null;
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

/** Path SVG persegi bulat (origin kiri-atas, y ke bawah) untuk `drawSvgPath`. */
function rectBulat(sisi: number, r: number): string {
  return `M ${r} 0 H ${sisi - r} A ${r} ${r} 0 0 1 ${sisi} ${r} V ${sisi - r} A ${r} ${r} 0 0 1 ${sisi - r} ${sisi} H ${r} A ${r} ${r} 0 0 1 0 ${sisi - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
}

/**
 * Lembar stiker rumah: QR (nomor kartu, ECC tinggi) + nomor, nama kepala, banjar/tempek.
 * Alamat rumah di baris paling bawah; tanpa NIK — stiker terlihat publik.
 */
export async function generateStikerRumahPdf(
  items: StikerRumahItem[],
  opsi: StikerRumahOpsi = STIKER_OPSI_DEFAULT,
  desa: Pick<DesaAdat, "nama_desa_adat" | "logo_url" | "nama_kecamatan" | "nama_kabupaten"> | null = null
): Promise<Uint8Array> {
  const grid = hitungGridStiker(opsi);
  if (grid.perHalaman < 1) throw new Error("Ukuran stiker terlalu besar untuk kertas A4.");

  const pdf = await PDFDocument.create();
  const fonts = await createPdfFonts(pdf);
  const logo = await embedDataUrlImage(pdf, desa?.logo_url);
  const namaDesa = desa?.nama_desa_adat?.trim() ? `DESA ADAT ${desa.nama_desa_adat.trim().replace(/^desa\s+adat\s+/i, "")}`.toUpperCase() : "";
  const kec = desa?.nama_kecamatan?.trim();
  const kab = desa?.nama_kabupaten?.trim();
  const wilayah = [kec ? `Kec. ${kec}` : "", kab ? `Kab. ${kab}` : ""].filter(Boolean).join(", ");
  const sisi = opsi.ukuranMm * MM;
  const sel = (opsi.ukuranMm + opsi.jarakMm) * MM;
  const pageH = A4_H * MM;
  const x0 = opsi.marginMm * MM;
  const yTop = pageH - opsi.marginMm * MM;
  const pad = Math.max(1.5, opsi.ukuranMm * 0.04) * MM;
  const garis = rgb(0.1, 0.1, 0.1);
  const radius = 3.5 * MM;

  // Blok teks (atas→bawah): nomor kartu (selebar QR), nama, jenis krama, banjar/tempek.
  const nomorMax = sisi * 0.13;
  const lain = sisi * 0.045;
  // Tinggi blok teks = ukuran lama (3 baris) + jarak QR→teks dirapatkan, agar QR tidak mengecil
  // meski ada baris alamat ke-4.
  const jarakQr = pad * 0.4;
  const teksH = pad / 2 + nomorMax * 1.05 + 3 * lain * 1.08 + (pad - jarakQr);
  const bawah = pad * 0.25; // jarak baris alamat ke frame bawah
  const pitch = (teksH - bawah - nomorMax * 1.05) / 4;
  const headAtas = pad * 0.9; // jarak nama desa dari pembatas
  const hh = sisi * 0.185;
  const headH = namaDesa || wilayah || logo ? hh + headAtas : 0; // header identitas desa adat
  const qrSisi = sisi - pad - jarakQr - teksH - headH;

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

    // Garis bingkai tegas (tetap terbaca saat dicetak)
    page.drawSvgPath(rectBulat(sisi, radius), { x, y: yBawah + sisi, borderColor: garis, borderWidth: 1.25 });

    const qr = await pdf.embedPng(await generateKartuQrPngBytes(item.nomor_kartu, 400, "H"));
    page.drawImage(qr, { x: x + (sisi - qrSisi) / 2, y: yBawah + teksH + jarakQr, width: qrSisi, height: qrSisi });

    if (headH > 0) {
      // Logo + nama desa + kecamatan/kabupaten: satu kelompok, dipusatkan bersama.
      const logoSisi = hh - pad;
      const gap = pad * 0.6;
      const lebarMax = sisi - 2 * pad - (logo ? logoSisi + gap : 0);
      // Nama desa: satu baris bila muat di ukuran ≥ minimum; kalau terlalu panjang, dua baris seimbang.
      const maksDesa = sisi * 0.055;
      const minDesa = sisi * 0.045;
      const kata = pdfSafeText(namaDesa).split(" ").filter(Boolean);
      let barisDesa = namaDesa ? [pdfSafeText(namaDesa)] : [];
      if (barisDesa.length && muat(fonts.bold, barisDesa[0]!, lebarMax, maksDesa) < minDesa && kata.length > 1) {
        let terbaik = barisDesa;
        let selisih = Infinity;
        for (let k = 1; k < kata.length; k++) {
          const dua = [kata.slice(0, k).join(" "), kata.slice(k).join(" ")];
          const d = Math.abs(fonts.bold.widthOfTextAtSize(dua[0]!, 1) - fonts.bold.widthOfTextAtSize(dua[1]!, 1));
          if (d < selisih) {
            selisih = d;
            terbaik = dua;
          }
        }
        barisDesa = terbaik;
      }
      const ukDesa = barisDesa.length
        ? Math.min(...barisDesa.map((t) => muat(fonts.bold, t, lebarMax, maksDesa)))
        : 0;
      const ukWil = wilayah ? muat(fonts.regular, pdfSafeText(wilayah), lebarMax, sisi * 0.042) : 0;
      const lebarTeks = Math.max(
        ...barisDesa.map((t) => fonts.bold.widthOfTextAtSize(t, ukDesa)),
        ukWil ? fonts.regular.widthOfTextAtSize(pdfSafeText(wilayah), ukWil) : 0
      );
      const lebarGrup = (logo ? logoSisi + (lebarTeks ? gap : 0) : 0) + lebarTeks;
      const xGrup = x + (sisi - lebarGrup) / 2;
      const yHead = yBawah + sisi - headH;
      if (logo) page.drawImage(logo, { x: xGrup, y: yHead + (hh - logoSisi) / 2, width: logoSisi, height: logoSisi });
      const xTeks = xGrup + (logo ? logoSisi + gap : 0);
      const pitchDesa = ukDesa * 1.05;
      const tinggiTeks = barisDesa.length * pitchDesa + (ukWil ? ukWil * 1.1 : 0);
      let yT = yHead + (hh + tinggiTeks) / 2 - ukDesa * 0.85;
      for (const t of barisDesa) {
        drawCenteredText(page, t, xTeks, lebarTeks, yT, ukDesa, fonts.bold, COLOR_TEXT);
        yT -= pitchDesa;
      }
      yT -= ukWil * 0.1;
      if (ukWil) drawCenteredText(page, wilayah, xTeks, lebarTeks, yT, ukWil, fonts.regular, COLOR_TEXT);
    }

    const lebar = sisi - 2 * pad;
    const baris = [
      truncatePdf(item.kepala_nama, 40),
      truncatePdf((item.jenis_nama ?? "").toUpperCase(), 40),
      truncatePdf([item.banjar_nama, item.tempek_nama].filter(Boolean).join(" / "), 40),
      truncatePdf((item.alamat ?? "").replace(/\s+/g, " ").trim(), 60),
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
