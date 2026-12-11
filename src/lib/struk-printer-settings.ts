import type { StrukThermalWidthMm } from "./struk-pembayaran-dudukan-pdf";
import {
  isThermalBluetoothSupported,
  isThermalNativeShell,
  printEscPosViaBluetooth,
} from "./thermal-bluetooth-print";
import { isThermalUsbSupported, printEscPosViaUsb } from "./thermal-usb-print";

export type StrukPrinterMode = "browser" | "usb" | "bluetooth";

export type StrukPrinterPrefs = { mode: StrukPrinterMode; widthMm: StrukThermalWidthMm };

const KEY = "kasukretan.struk_printer.v1";
export const STRUK_PRINTER_DEFAULT: StrukPrinterPrefs = { mode: "browser", widthMm: 58 };

export function readStrukPrinterPrefs(): StrukPrinterPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...STRUK_PRINTER_DEFAULT };
    const p = JSON.parse(raw) as Partial<StrukPrinterPrefs>;
    const mode: StrukPrinterMode =
      p.mode === "usb" || p.mode === "bluetooth" || p.mode === "browser" ? p.mode : "browser";
    const widthMm: StrukThermalWidthMm = p.widthMm === 80 ? 80 : p.widthMm === 72 ? 72 : 58;
    return { mode, widthMm };
  } catch {
    return { ...STRUK_PRINTER_DEFAULT };
  }
}

export function writeStrukPrinterPrefs(prefs: StrukPrinterPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* penyimpanan lokal tidak tersedia */
  }
}

/**
 * Mode efektif: APK petugas selalu Bluetooth native (tidak terpengaruh pengaturan desktop).
 */
export function effectiveStrukMode(prefs: StrukPrinterPrefs = readStrukPrinterPrefs()): StrukPrinterMode {
  if (isThermalNativeShell()) return "bluetooth";
  return prefs.mode;
}

/** Kirim ke printer pilihan tanpa dialog. Mode "browser" tidak ditangani di sini (pemanggil memakai window.print). */
export async function printStrukDirect(
  mode: Exclude<StrukPrinterMode, "browser">,
  data: Uint8Array
): Promise<{ deviceName: string }> {
  if (mode === "usb") {
    if (!isThermalUsbSupported()) throw new Error("WebUSB tidak tersedia di browser ini.");
    return printEscPosViaUsb(data);
  }
  if (!isThermalBluetoothSupported()) throw new Error("Bluetooth tidak tersedia di browser ini.");
  const r = await printEscPosViaBluetooth(data);
  return { deviceName: r.deviceName };
}
