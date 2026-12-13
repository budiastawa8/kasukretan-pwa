import { Capacitor, registerPlugin } from "@capacitor/core";
import type { PluginListenerHandle } from "@capacitor/core";
import {
  PrinterNotConfiguredError,
  type PrinterReadiness,
  type ThermalPrintResult,
} from "./thermal-bluetooth-print-types";

type ThermalTransport = "auto" | "spp" | "ble";

export type ThermalPrinterDevice = {
  address: string;
  name: string;
  bonded?: boolean;
  transportHint?: "spp" | "ble" | "unknown";
};

type SavedThermalPrinter = {
  address: string;
  name: string;
  transport: "spp" | "ble";
};

type ThermalPrinterStatus = {
  status: "connected" | "disconnected" | "never_paired";
  address?: string | null;
  name?: string | null;
  transport?: "spp" | "ble" | null;
};

interface ThermalPrinterPlugin {
  isAvailable(): Promise<{ available: boolean }>;
  listBonded(): Promise<{ devices: ThermalPrinterDevice[] }>;
  scan(options?: { timeoutMs?: number }): Promise<{ devices: ThermalPrinterDevice[] }>;
  pairAndConnect(options: {
    address: string;
    name?: string;
    transport?: ThermalTransport;
  }): Promise<SavedThermalPrinter>;
  print(options: { dataBase64: string }): Promise<{ deviceName: string; transport: "spp" | "ble" }>;
  getSavedPrinter(): Promise<{ printer: SavedThermalPrinter | null }>;
  clearSavedPrinter(): Promise<void>;
  getStatus(): Promise<ThermalPrinterStatus>;
  getBluetoothState(): Promise<{ supported: boolean; enabled: boolean; permission: boolean }>;
  enableBluetooth(): Promise<{ enabled: boolean }>;
  shareFile(options: {
    dataBase64: string;
    fileName: string;
    mimeType?: string;
    text?: string;
    whatsapp?: boolean;
  }): Promise<{ whatsapp: boolean }>;
  addListener(
    eventName: "connectionChange",
    listenerFunc: (event: { connected: boolean }) => void
  ): Promise<PluginListenerHandle>;
}

const ThermalPrinter = registerPlugin<ThermalPrinterPlugin>("ThermalPrinter");

const PRINTER_NAME_RE =
  /printer|print|thermal|rpp|mtp|pos[-_ ]?|goojprt|xprinter|oase|cat\b|inner\s*printer|bluetooth\s*printer|kd\d+/i;

let cachedName: string | null = null;
/** Hanya hasil sukses yang di-cache; kegagalan sesaat (bridge belum siap) boleh dicoba lagi. */
let nativeAvailableCache: boolean | null = null;
let nativeAvailableError = "";

function bytesToBase64(data: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < data.length; i += chunk) {
    binary += String.fromCharCode(...data.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function looksLikePrinter(d: ThermalPrinterDevice): boolean {
  return PRINTER_NAME_RE.test(d.name || "");
}

function sortDevices(devices: ThermalPrinterDevice[]): ThermalPrinterDevice[] {
  return [...devices].sort((a, b) => {
    const ap = looksLikePrinter(a) ? 0 : 1;
    const bp = looksLikePrinter(b) ? 0 : 1;
    if (ap !== bp) return ap - bp;
    const ab = a.bonded ? 0 : 1;
    const bb = b.bonded ? 0 : 1;
    if (ab !== bb) return ab - bb;
    return (a.name || "").localeCompare(b.name || "", "id");
  });
}

function preferPrinters(devices: ThermalPrinterDevice[]): ThermalPrinterDevice[] {
  const printers = devices.filter(looksLikePrinter);
  return sortDevices(printers.length ? printers : devices);
}

/** True hanya di shell Capacitor Android (bukan browser biasa). */
export function isThermalNativeRuntime(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function isThermalNativeAvailable(): Promise<boolean> {
  if (!isThermalNativeRuntime()) return false;
  if (nativeAvailableCache === true) return true;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await ThermalPrinter.isAvailable();
      if (r.available) {
        nativeAvailableCache = true;
        nativeAvailableError = "";
        return true;
      }
    } catch (e) {
      nativeAvailableError = e instanceof Error ? e.message : String(e);
    }
    if (i < 2) await new Promise((res) => setTimeout(res, 400));
  }
  return false;
}

function nativeUnavailableError(): Error {
  const detail = nativeAvailableError ? ` (${nativeAvailableError})` : "";
  return new Error(
    `Modul printer di APK tidak merespons${detail}. Tutup aplikasi sepenuhnya lalu buka lagi; bila masih sama, pasang ulang APK terbaru.`
  );
}

export function getNativeCachedPrinterName(): string | null {
  return cachedName;
}

export async function probeNativePrinterReadiness(): Promise<PrinterReadiness> {
  if (!(await isThermalNativeAvailable())) return { status: "unsupported" };
  try {
    const status = await ThermalPrinter.getStatus();
    if (status.status === "never_paired") return { status: "never_paired" };
    const name = status.name?.trim() || cachedName || "Printer thermal";
    cachedName = name;
    return { status: "ready", name };
  } catch {
    return { status: "never_paired" };
  }
}

/** "unknown" = APK lama tanpa fitur ini / gagal membaca (jangan diblokir). */
export type NativeBluetoothState = "on" | "off" | "unsupported" | "unknown";

export async function getNativeBluetoothState(): Promise<NativeBluetoothState> {
  if (!(await isThermalNativeAvailable())) return "unknown";
  try {
    const r = await ThermalPrinter.getBluetoothState();
    if (!r.supported) return "unsupported";
    return r.enabled ? "on" : "off";
  } catch {
    return "unknown";
  }
}

/** Dialog sistem "Aktifkan Bluetooth?". true bila akhirnya menyala. */
export async function requestEnableNativeBluetooth(): Promise<boolean> {
  try {
    const r = await ThermalPrinter.enableBluetooth();
    return !!r.enabled;
  } catch {
    return false;
  }
}

/** Bagikan berkas lewat lembar bagikan Android (atau langsung WhatsApp). */
export async function shareFileNative(
  bytes: Uint8Array,
  fileName: string,
  mimeType: string,
  options?: { text?: string; whatsapp?: boolean }
): Promise<void> {
  try {
    await ThermalPrinter.shareFile({
      dataBase64: bytesToBase64(bytes),
      fileName,
      mimeType,
      text: options?.text,
      whatsapp: options?.whatsapp,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/not implemented|not available|unimplemented/i.test(msg)) {
      throw new Error(
        "APK Kasukretan Petugas di HP ini sudah usang. Pasang APK terbaru dari admin, lalu coba lagi."
      );
    }
    throw e instanceof Error ? e : new Error(msg);
  }
}

export function onNativePrinterConnectionChange(cb: (connected: boolean) => void): () => void {
  let handle: PluginListenerHandle | null = null;
  let cancelled = false;
  void ThermalPrinter.addListener("connectionChange", (ev) => {
    cb(!!ev.connected);
  }).then((h) => {
    if (cancelled) {
      void h.remove();
      return;
    }
    handle = h;
  });
  return () => {
    cancelled = true;
    void handle?.remove();
  };
}

/** Daftar perangkat untuk dipilih di UI (tap), bukan window.prompt. */
export async function listNativeThermalDevices(options?: {
  scan?: boolean;
}): Promise<ThermalPrinterDevice[]> {
  if (!(await isThermalNativeAvailable())) {
    throw nativeUnavailableError();
  }
  const scan = options?.scan === true;
  if (scan) {
    const scanned = (await ThermalPrinter.scan({ timeoutMs: 8_000 })).devices;
    return preferPrinters(scanned);
  }
  const bonded = (await ThermalPrinter.listBonded()).devices;
  if (bonded.length) return preferPrinters(bonded);
  const scanned = (await ThermalPrinter.scan({ timeoutMs: 8_000 })).devices;
  return preferPrinters(scanned);
}

export async function connectNativeThermalPrinter(
  device: Pick<ThermalPrinterDevice, "address" | "name">
): Promise<string | null> {
  if (!(await isThermalNativeAvailable())) {
    throw nativeUnavailableError();
  }
  const result = await ThermalPrinter.pairAndConnect({
    address: device.address,
    name: device.name,
    transport: "auto",
  });
  cachedName = result.name || device.name || "Printer thermal";
  return cachedName;
}

/** @deprecated Gunakan listNativeThermalDevices + connectNativeThermalPrinter + UI tap. */
export async function pairNativeThermalPrinter(): Promise<string | null> {
  const devices = await listNativeThermalDevices();
  if (!devices.length) {
    throw new Error(
      "Tidak ada printer Bluetooth. Pair printer di Pengaturan Bluetooth HP, nyalakan printer, lalu tap ikon Bluetooth lagi."
    );
  }
  if (devices.length === 1) {
    return connectNativeThermalPrinter(devices[0]);
  }
  throw new Error("PilihPrinterUI");
}

export async function printEscPosViaNative(data: Uint8Array): Promise<ThermalPrintResult> {
  if (!(await isThermalNativeAvailable())) {
    throw nativeUnavailableError();
  }
  if ((await getNativeBluetoothState()) === "off") {
    const on = await requestEnableNativeBluetooth();
    if (!on) {
      throw new Error("Bluetooth HP masih mati. Nyalakan Bluetooth dulu, lalu tap Cetak lagi.");
    }
  }
  const saved = (await ThermalPrinter.getSavedPrinter()).printer;
  if (!saved) {
    throw new PrinterNotConfiguredError("never_paired");
  }
  try {
    const result = await ThermalPrinter.print({ dataBase64: bytesToBase64(data) });
    cachedName = result.deviceName || saved.name || "Printer thermal";
    return { mode: "bluetooth", deviceName: cachedName };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("NEVER_PAIRED") || /belum dihubungkan/i.test(msg)) {
      throw new PrinterNotConfiguredError("never_paired");
    }
    // Capacitor: metode plugin belum ada di APK lama yang terpasang di HP.
    if (/not implemented|not available|unimplemented/i.test(msg)) {
      throw new Error(
        "APK Kasukretan Petugas di HP ini sudah usang. Pasang APK terbaru dari admin, lalu coba cetak lagi."
      );
    }
    throw e instanceof Error ? e : new Error(msg);
  }
}
