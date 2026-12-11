/**
 * Cetak ESC/POS lewat WebUSB (Chrome/Edge desktop). Izin dari requestDevice() bertahan antar sesi,
 * sehingga cetak berikutnya tanpa dialog. Di Windows, printer kelas printer yang dipegang driver
 * `usbprint` tidak bisa di-claim (butuh driver WinUSB) — pesan galat dibuat jelas untuk kasus itu.
 */

const USB_KEY = "kasukretan.struk_usb_printer.v1";
const CHUNK = 4096;
const DRIVER_HINT =
  "Printer tidak bisa diakses lewat USB karena dipegang driver Windows. " +
  "Pakai mode \"Dialog cetak browser\" (dengan Chrome --kiosk-printing), Bluetooth, atau pasang driver WinUSB untuk printer ini.";

type SavedUsb = { vendorId: number; productId: number; serial: string | null; name: string };

/** Subset WebUSB yang dipakai (tipe DOM tidak selalu tersedia). */
type UsbEndpoint = { endpointNumber: number; direction: "in" | "out"; type: string };
type UsbAlternate = { interfaceClass: number; endpoints: UsbEndpoint[] };
type UsbInterface = { interfaceNumber: number; alternates: UsbAlternate[] };
export type UsbDeviceLike = {
  vendorId: number;
  productId: number;
  serialNumber?: string | null;
  productName?: string | null;
  opened: boolean;
  configuration: { interfaces: UsbInterface[] } | null;
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(n: number): Promise<void>;
  claimInterface(n: number): Promise<void>;
  releaseInterface(n: number): Promise<void>;
  transferOut(endpoint: number, data: BufferSource): Promise<{ status: string }>;
};
type UsbApi = {
  getDevices(): Promise<UsbDeviceLike[]>;
  requestDevice(opts: { filters: unknown[] }): Promise<UsbDeviceLike>;
};

function usbApi(): UsbApi | null {
  if (typeof navigator === "undefined") return null;
  return ((navigator as unknown as { usb?: UsbApi }).usb ?? null) as UsbApi | null;
}

export function isThermalUsbSupported(): boolean {
  return usbApi() != null;
}

function readSaved(): SavedUsb | null {
  try {
    const raw = localStorage.getItem(USB_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<SavedUsb>;
    if (typeof p.vendorId !== "number" || typeof p.productId !== "number") return null;
    return { vendorId: p.vendorId, productId: p.productId, serial: p.serial ?? null, name: p.name ?? "Printer USB" };
  } catch {
    return null;
  }
}

export function getSavedUsbPrinterName(): string | null {
  return readSaved()?.name ?? null;
}

export function forgetUsbPrinter(): void {
  try {
    localStorage.removeItem(USB_KEY);
  } catch {
    /* penyimpanan lokal tidak tersedia */
  }
}

/** Pairing sekali — satu-satunya tempat dialog pilih perangkat muncul. */
export async function pairThermalUsb(): Promise<string> {
  const usb = usbApi();
  if (!usb) throw new Error("WebUSB tidak tersedia. Gunakan Chrome atau Edge di komputer.");
  // Tanpa filter vendor: printer thermal bermacam-macam vendor. Pengguna memilih dari dialog browser.
  const dev = await usb.requestDevice({ filters: [] });
  const name = dev.productName?.trim() || "Printer USB";
  const saved: SavedUsb = {
    vendorId: dev.vendorId,
    productId: dev.productId,
    serial: dev.serialNumber ?? null,
    name,
  };
  try {
    localStorage.setItem(USB_KEY, JSON.stringify(saved));
  } catch {
    /* penyimpanan lokal tidak tersedia */
  }
  return name;
}

export async function getSavedUsbPrinter(): Promise<UsbDeviceLike | null> {
  const usb = usbApi();
  const saved = readSaved();
  if (!usb || !saved) return null;
  const list = await usb.getDevices();
  return (
    list.find(
      (d) =>
        d.vendorId === saved.vendorId &&
        d.productId === saved.productId &&
        (saved.serial == null || (d.serialNumber ?? null) === saved.serial)
    ) ?? null
  );
}

/** Cari interface (prioritas kelas printer 7) beserta endpoint bulk OUT. */
export function findBulkOut(
  dev: Pick<UsbDeviceLike, "configuration">
): { interfaceNumber: number; endpoint: number } | null {
  const ifaces = dev.configuration?.interfaces ?? [];
  const cands: { interfaceNumber: number; endpoint: number; printerClass: boolean }[] = [];
  for (const i of ifaces) {
    for (const alt of i.alternates) {
      const out = alt.endpoints.find((e) => e.direction === "out" && e.type === "bulk");
      if (out) {
        cands.push({
          interfaceNumber: i.interfaceNumber,
          endpoint: out.endpointNumber,
          printerClass: alt.interfaceClass === 7,
        });
      }
    }
  }
  const pick = cands.find((c) => c.printerClass) ?? cands[0];
  return pick ? { interfaceNumber: pick.interfaceNumber, endpoint: pick.endpoint } : null;
}

export async function printEscPosViaUsb(data: Uint8Array): Promise<{ deviceName: string }> {
  if (!isThermalUsbSupported()) throw new Error("WebUSB tidak tersedia. Gunakan Chrome atau Edge di komputer.");
  const dev = await getSavedUsbPrinter();
  if (!dev) {
    throw new Error(
      readSaved()
        ? "Printer USB tidak terdeteksi — periksa kabel/daya, atau pilih ulang di Pengaturan → Printer Struk."
        : "Printer USB belum dipilih — atur di Pengaturan → Printer Struk."
    );
  }
  let claimed: number | null = null;
  try {
    try {
      if (!dev.opened) await dev.open();
    } catch (e) {
      throw new Error(DRIVER_HINT + ` (${e instanceof Error ? e.message : String(e)})`);
    }
    if (!dev.configuration) await dev.selectConfiguration(1);
    const target = findBulkOut(dev);
    if (!target) throw new Error("Endpoint cetak USB tidak ditemukan pada perangkat ini.");
    try {
      await dev.claimInterface(target.interfaceNumber);
    } catch (e) {
      throw new Error(DRIVER_HINT + ` (${e instanceof Error ? e.message : String(e)})`);
    }
    claimed = target.interfaceNumber;
    for (let i = 0; i < data.length; i += CHUNK) {
      const res = await dev.transferOut(target.endpoint, data.slice(i, i + CHUNK));
      if (res.status !== "ok") throw new Error(`Pengiriman ke printer gagal (${res.status}).`);
    }
  } finally {
    try {
      if (claimed != null) await dev.releaseInterface(claimed);
      await dev.close();
    } catch {
      /* abaikan */
    }
  }
  return { deviceName: dev.productName?.trim() || getSavedUsbPrinterName() || "Printer USB" };
}
