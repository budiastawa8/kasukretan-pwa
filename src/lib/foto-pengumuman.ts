/** Batas ukuran foto pengumuman (byte hasil JPEG, sebelum base64). */
export const FOTO_PENGUMUMAN_MAX_BYTES = 50 * 1024;

const SISI_MAKS_AWAL = 960;
const SISI_MIN = 320;
const KUALITAS = [0.8, 0.7, 0.6, 0.5, 0.4];

function bacaFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Gagal membaca foto"));
    r.readAsDataURL(file);
  });
}

function muatGambar(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal memproses foto"));
    img.src = src;
  });
}

function ukuranByte(dataUrl: string): number {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.floor((b64.length * 3) / 4);
}

/** Kecilkan foto ke JPEG ≤ 50 KB (data URL). Melempar Error bila tidak muat. */
export async function kompresFotoPengumuman(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("File harus berupa gambar");
  const img = await muatGambar(await bacaFile(file));

  let sisi = Math.min(SISI_MAKS_AWAL, Math.max(img.naturalWidth, img.naturalHeight));
  while (sisi >= SISI_MIN) {
    const skala = sisi / Math.max(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * skala));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * skala));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Gagal memproses foto");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const q of KUALITAS) {
      const out = canvas.toDataURL("image/jpeg", q);
      if (ukuranByte(out) <= FOTO_PENGUMUMAN_MAX_BYTES) return out;
    }
    sisi = Math.floor(sisi * 0.8);
  }
  throw new Error("Foto tidak dapat dikecilkan sampai 50 KB. Pakai foto lain.");
}
