import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { downloadBytes } from "./download-bytes";
import {
  generateIlikitaPdfBytes,
  ilikitaPdfFilename,
  type IlikitaPdfDoc,
} from "./ilikita-pdf-jobs";
import type { DesaAdat, KramaDetail } from "./types";

const WATERMARK = "SALINAN DIGITAL";
const FOOTER_NOTE = "Salinan digital portal — cetak resmi melalui kantor desa adat";

/** Overlay watermark diagonal + catatan footer pada setiap halaman. */
export async function applyPortalSalinanWatermark(bytes: Uint8Array): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(bytes);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const footerFont = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();

  for (const page of pages) {
    const { width, height } = page.getSize();
    const size = Math.min(width, height) * 0.09;
    const textW = font.widthOfTextAtSize(WATERMARK, size);
    page.drawText(WATERMARK, {
      x: (width - textW) / 2,
      y: height / 2 - size / 3,
      size,
      font,
      rotate: degrees(-28),
      color: rgb(0.55, 0.45, 0.35),
      opacity: 0.18,
    });

    const footerSize = 7;
    const footerW = footerFont.widthOfTextAtSize(FOOTER_NOTE, footerSize);
    page.drawText(FOOTER_NOTE, {
      x: (width - footerW) / 2,
      y: 8,
      size: footerSize,
      font: footerFont,
      color: rgb(0.45, 0.38, 0.32),
      opacity: 0.85,
    });
  }

  return pdf.save();
}

export function portalIlikitaDocFromKind(
  kind: "mipil" | "krama_tamiu" | "tamiu"
): IlikitaPdfDoc {
  return kind === "mipil" ? "pipil" : "pemasih";
}

export function portalIlikitaDownloadLabel(doc: IlikitaPdfDoc): string {
  return doc === "pipil" ? "Unduh PDF Pipil" : "Unduh PDF Pemasih";
}

/** Generate PDF Pipil/Pemasih dari data portal (tanpa query tambahan) lalu unduh. */
export async function downloadPortalIlikitaPdf(
  kind: "mipil" | "krama_tamiu" | "tamiu",
  krama: KramaDetail,
  desa: DesaAdat | null
): Promise<boolean> {
  const doc = portalIlikitaDocFromKind(kind);
  const raw = await generateIlikitaPdfBytes(doc, krama, desa, {
    tampilkanTtdBandesa: false,
  });
  const stamped = await applyPortalSalinanWatermark(raw);
  const base = ilikitaPdfFilename(doc, krama).replace(/\.pdf$/i, "");
  return downloadBytes(stamped, `${base}-salinan.pdf`, "application/pdf");
}
