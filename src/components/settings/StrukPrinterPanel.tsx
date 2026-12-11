import { useState } from "react";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { Label, Select } from "../ui/Input";
import { LIST_CARD, LIST_CARD_PHONE } from "../ui/list-compact";
import { useIsPhoneClient } from "../../hooks/useClientFormFactor";
import { cn, today } from "../../lib/utils";
import {
  readStrukPrinterPrefs,
  writeStrukPrinterPrefs,
  printStrukDirect,
  type StrukPrinterMode,
} from "../../lib/struk-printer-settings";
import {
  forgetUsbPrinter,
  getSavedUsbPrinterName,
  isThermalUsbSupported,
  pairThermalUsb,
} from "../../lib/thermal-usb-print";
import {
  getCachedPrinterName,
  isThermalBluetoothSupported,
  pairThermalPrinter,
} from "../../lib/thermal-bluetooth-print";
import { buildStrukThermalContent } from "../../lib/struk-thermal-content";
import { buildEscPosReceipt } from "../../lib/thermal-escpos";
import { buildStrukPaturunanDialog } from "../../lib/struk-desktop";
import { getDesaAdatWithMedia } from "../../lib/services/desa";

const MODE_LABEL: Record<StrukPrinterMode, string> = {
  browser: "Dialog cetak browser (disarankan)",
  bluetooth: "Printer thermal Bluetooth (langsung cetak)",
  usb: "Printer thermal USB langsung — lanjutan",
};

export function StrukPrinterPanel() {
  const isPhone = useIsPhoneClient();
  const [prefs, setPrefs] = useState(readStrukPrinterPrefs);
  const [usbName, setUsbName] = useState(getSavedUsbPrinterName);
  const [btName, setBtName] = useState(getCachedPrinterName);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const usbOk = isThermalUsbSupported();
  const btOk = isThermalBluetoothSupported();

  function update(next: Partial<typeof prefs>) {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    writeStrukPrinterPrefs(merged);
    setMsg(null);
  }

  async function pilihPrinter() {
    setBusy(true);
    setMsg(null);
    try {
      if (prefs.mode === "usb") {
        const name = await pairThermalUsb();
        setUsbName(name);
        setMsg({ text: `Printer dipilih: ${name}. Coba "Tes cetak".`, ok: true });
      } else if (prefs.mode === "bluetooth") {
        const name = await pairThermalPrinter();
        setBtName(name ?? getCachedPrinterName());
        setMsg({ text: `Printer dipilih: ${name ?? "Printer thermal"}.`, ok: true });
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "NotFoundError") return; // dialog dibatalkan
      setMsg({ text: e instanceof Error ? e.message : String(e), ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function tesCetak() {
    if (prefs.mode === "browser") return;
    setBusy(true);
    setMsg(null);
    try {
      const desa = await getDesaAdatWithMedia().catch(() => null);
      const desaNama = desa?.nama_desa_adat?.trim() || "—";
      const payload = buildStrukPaturunanDialog({
        iuranNama: "Tes cetak",
        nomorKartu: "TES-0001",
        kepalaNama: "Contoh Krama",
        banjarNama: "Banjar Contoh",
        wajib: 10000,
        punia: 0,
        tanggal: today(),
        petugasNama: "Tes",
      });
      const content = buildStrukThermalContent(
        { kind: "paturunan", payload, backTo: "/", backLabel: "" },
        desaNama
      );
      const r = await printStrukDirect(prefs.mode, buildEscPosReceipt(content, prefs.widthMm));
      setMsg({ text: `Tes cetak terkirim ke ${r.deviceName}.`, ok: true });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), ok: false });
    } finally {
      setBusy(false);
    }
  }

  const printerName = prefs.mode === "usb" ? usbName : prefs.mode === "bluetooth" ? btName : null;
  const modeSupported = prefs.mode === "browser" || (prefs.mode === "usb" ? usbOk : btOk);

  return (
    <Card title="Printer Struk" className={cn(LIST_CARD, isPhone && LIST_CARD_PHONE)}>
      <div className="space-y-4 max-w-xl">
        <p className="text-sm text-muted leading-relaxed">
          Pilih printer struk sekali di sini. Setelah itu tombol Cetak pada struk pembayaran langsung mengirim
          ke printer ini tanpa memilih lagi. Pengaturan tersimpan per komputer/browser.
        </p>

        <div>
          <Label>Cara mencetak</Label>
          <Select
            value={prefs.mode}
            onChange={(e) => update({ mode: e.target.value as StrukPrinterMode })}
          >
            {(["browser", "bluetooth", "usb"] as StrukPrinterMode[]).map((m) => (
              <option key={m} value={m}>
                {MODE_LABEL[m]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label>Lebar kertas</Label>
          <div className="flex gap-2">
            {([58, 72, 80] as const).map((w) => (
              <Button
                key={w}
                type="button"
                variant={prefs.widthMm === w ? "primary" : "secondary"}
                className="h-9 min-w-14 px-3 text-sm"
                onClick={() => update({ widthMm: w })}
              >
                {w} mm
              </Button>
            ))}
          </div>
        </div>

        {prefs.mode === "browser" && (
          <p className="text-xs text-muted leading-relaxed">
            Cara paling mudah dan tanpa pemasangan: saat Cetak, dialog printer browser terbuka dan biasanya
            sudah terisi printer yang terakhir dipakai — cukup tekan Enter. Pada pertama kali, pilih printer
            struk di dialog itu. Untuk tanpa dialog sama sekali, jalankan Chrome dengan opsi{" "}
            <code>--kiosk-printing</code> (struk keluar di printer default Windows).
          </p>
        )}

        {prefs.mode !== "browser" && (
          <div className="space-y-2">
            {!modeSupported && (
              <p className="text-sm text-amber-800">
                {prefs.mode === "usb"
                  ? "Browser ini tidak mendukung WebUSB. Gunakan Chrome atau Edge di komputer."
                  : "Browser ini tidak mendukung Web Bluetooth. Gunakan Chrome atau Edge."}
              </p>
            )}
            <p className="text-sm">
              Printer terpilih:{" "}
              <span className="font-medium text-copper-900">{printerName ?? "belum dipilih"}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                className="h-9 text-sm"
                disabled={busy || !modeSupported}
                onClick={() => void pilihPrinter()}
              >
                {printerName ? "Ganti printer" : "Pilih printer"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="h-9 text-sm"
                disabled={busy || !modeSupported || !printerName}
                onClick={() => void tesCetak()}
              >
                {busy ? "Memproses…" : "Tes cetak"}
              </Button>
              {prefs.mode === "usb" && usbName && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-9 text-sm"
                  disabled={busy}
                  onClick={() => {
                    forgetUsbPrinter();
                    setUsbName(null);
                    setMsg(null);
                  }}
                >
                  Lupakan printer
                </Button>
              )}
            </div>
            {prefs.mode === "usb" && (
              <p className="text-xs text-muted leading-relaxed">
                Mode lanjutan. Di Windows, kebanyakan printer USB dipegang driver bawaan sehingga browser
                tidak bisa membukanya (muncul &quot;Access denied&quot; atau &quot;tidak bisa diakses&quot;).
                Jalan keluarnya: pasang driver WinUSB untuk printer itu (printer tidak lagi bisa dipakai
                aplikasi Windows lain), atau pakai dialog cetak browser / Bluetooth.
              </p>
            )}
          </div>
        )}

        {msg && (
          <p className={cn("text-sm", msg.ok ? "text-emerald-700" : "text-red-700")}>{msg.text}</p>
        )}
      </div>
    </Card>
  );
}
