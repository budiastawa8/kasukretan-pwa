import { useCallback, useEffect, useRef, useState } from "react";
import { Bluetooth, BluetoothOff, Printer } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { isPetugasLapangan } from "../../lib/auth-roles";
import {
  connectThermalPrinterDevice,
  getBluetoothState,
  isThermalNativeShell,
  listThermalPrintersEnsuringBluetooth,
  probePrinterReadiness,
  requestEnableBluetooth,
  type NativeBluetoothState,
  type ThermalPrinterDevice,
} from "../../lib/thermal-bluetooth-print";
import { Button } from "../ui/Button";
import { appConfirm } from "../ui/AppDialogHost";
import { ThermalPrinterPickerModal } from "./ThermalPrinterPickerModal";

type Masalah = { btMati: boolean; printerBelum: boolean };

const SESSION_KEY = "kasukretan_printer_reminder_shown";

/**
 * APK petugas: saat login/buka aplikasi, ingatkan bila Bluetooth HP mati atau
 * printer struk belum pernah dihubungkan. Memeriksa ulang tiap aplikasi kembali ke depan.
 */
export function PetugasPrinterReminder() {
  const { user } = useAuth();
  const aktif = isPetugasLapangan(user?.peran) && isThermalNativeShell();
  const [masalah, setMasalah] = useState<Masalah | null>(null);
  const [busy, setBusy] = useState(false);
  const [nanti, setNanti] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [devices, setDevices] = useState<ThermalPrinterDevice[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState("");
  const dialogShown = useRef(false);

  const periksa = useCallback(async (): Promise<Masalah | null> => {
    if (!aktif) {
      setMasalah(null);
      return null;
    }
    const bt: NativeBluetoothState = await getBluetoothState();
    const r = await probePrinterReadiness();
    const m: Masalah = { btMati: bt === "off", printerBelum: r.status === "never_paired" };
    const hasil = m.btMati || m.printerBelum ? m : null;
    setMasalah(hasil);
    return hasil;
  }, [aktif]);

  const loadDevices = useCallback(async (scan: boolean) => {
    setPickerLoading(true);
    setPickerError("");
    const started = Date.now();
    try {
      const list = await listThermalPrintersEnsuringBluetooth({ scan });
      setDevices(list);
      if (!list.length) {
        setPickerError(
          "Printer tidak ditemukan. Pair dulu di Pengaturan Bluetooth HP, nyalakan printer, lalu Cari lagi."
        );
      }
    } catch (e) {
      setDevices([]);
      setPickerError(e instanceof Error ? e.message : String(e));
    } finally {
      const rest = 700 - (Date.now() - started);
      if (rest > 0) await new Promise((r) => setTimeout(r, rest));
      setPickerLoading(false);
    }
  }, []);

  const bukaPicker = useCallback(async () => {
    setPickerOpen(true);
    await loadDevices(false);
  }, [loadDevices]);

  const aktifkanBluetooth = useCallback(async () => {
    setBusy(true);
    try {
      await requestEnableBluetooth();
      await periksa();
    } finally {
      setBusy(false);
    }
  }, [periksa]);

  // Cek saat login + tiap aplikasi kembali ke depan.
  useEffect(() => {
    if (!aktif) {
      setMasalah(null);
      return;
    }
    setNanti(false);
    void periksa().then((m) => {
      if (!m || dialogShown.current) return;
      try {
        if (sessionStorage.getItem(SESSION_KEY) === user?.id) return;
        sessionStorage.setItem(SESSION_KEY, String(user?.id ?? ""));
      } catch {
        /* abaikan */
      }
      dialogShown.current = true;
      const pesan = [
        m.btMati ? "• Bluetooth HP belum aktif." : null,
        m.printerBelum ? "• Printer struk belum dihubungkan." : null,
      ]
        .filter(Boolean)
        .join("\n");
      void appConfirm(`${pesan}\n\nStruk tidak bisa dicetak sebelum ini beres.`, {
        title: "Siapkan printer struk",
        confirmLabel: m.btMati ? "Aktifkan Bluetooth" : "Pilih printer",
      }).then((ya) => {
        if (!ya) return;
        if (m.btMati) void aktifkanBluetooth().then(() => (m.printerBelum ? bukaPicker() : undefined));
        else void bukaPicker();
      });
    });
    const onVis = () => {
      if (document.visibilityState === "visible") void periksa();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktif, user?.id]);

  async function pilih(d: ThermalPrinterDevice) {
    setConnecting(d.address);
    setPickerError("");
    try {
      await connectThermalPrinterDevice(d);
      setPickerOpen(false);
      await periksa();
    } catch (e) {
      setPickerError(e instanceof Error ? e.message : String(e));
    } finally {
      setConnecting(null);
    }
  }

  if (!aktif) return null;

  return (
    <>
      {masalah && !nanti ? (
        <div
          role="alert"
          className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2">
            {masalah.btMati ? (
              <BluetoothOff size={16} className="shrink-0 mt-0.5" aria-hidden />
            ) : (
              <Printer size={16} className="shrink-0 mt-0.5" aria-hidden />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium">Printer struk belum siap</p>
              <ul className="mt-0.5 leading-relaxed opacity-90 list-disc pl-4">
                {masalah.btMati ? <li>Bluetooth HP belum aktif.</li> : null}
                {masalah.printerBelum ? <li>Printer belum dihubungkan.</li> : null}
              </ul>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {masalah.btMati ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    icon={Bluetooth}
                    className="h-8 text-[11px]"
                    disabled={busy}
                    onClick={() => void aktifkanBluetooth()}
                  >
                    Aktifkan Bluetooth
                  </Button>
                ) : null}
                {masalah.printerBelum ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    icon={Printer}
                    className="h-8 text-[11px]"
                    disabled={busy}
                    onClick={() => void bukaPicker()}
                  >
                    Pilih printer
                  </Button>
                ) : null}
                <button
                  type="button"
                  className="inline-flex items-center rounded-md border border-amber-300 bg-white/70 px-2.5 py-1 text-[11px] font-medium text-amber-950 hover:bg-white"
                  onClick={() => setNanti(true)}
                >
                  Nanti
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <ThermalPrinterPickerModal
        open={pickerOpen}
        devices={devices}
        loading={pickerLoading}
        connectingAddress={connecting}
        error={pickerError}
        onClose={() => {
          if (!connecting) setPickerOpen(false);
        }}
        onSelect={(d) => void pilih(d)}
        onScan={() => void loadDevices(true)}
      />
    </>
  );
}
