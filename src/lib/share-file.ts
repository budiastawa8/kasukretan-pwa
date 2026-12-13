import { downloadBytes } from "./download-bytes";
import { isThermalNativeRuntime, shareFileNative } from "./thermal-native-print";

/**
 * Bagikan berkas: APK petugas → lembar bagikan Android (WhatsApp / Drive / Simpan);
 * browser yang mendukung → Web Share; selain itu unduhan biasa.
 * `whatsapp` mengutamakan aplikasi WhatsApp bila terpasang (APK).
 */
export async function shareBytes(
  bytes: Uint8Array,
  fileName: string,
  mimeType: string,
  options?: { text?: string; whatsapp?: boolean }
): Promise<void> {
  if (isThermalNativeRuntime()) {
    await shareFileNative(bytes, fileName, mimeType, options);
    return;
  }
  try {
    const file = new File([new Uint8Array(bytes)], fileName, { type: mimeType });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: options?.text });
      return;
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
  }
  await downloadBytes(bytes, fileName, mimeType);
}
