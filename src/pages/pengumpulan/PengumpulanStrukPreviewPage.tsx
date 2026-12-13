import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Bluetooth, FileDown, MessageCircle, Printer } from "lucide-react";
import { BackLink } from "../../components/ui/BackLink";
import { Button } from "../../components/ui/Button";
import {
  StrukThermalSheetDanaLain,
  StrukThermalSheetDudukan,
  StrukThermalSheetPaturunan,
  STRUK_THERMAL_WIDTH_DEFAULT,
} from "../../components/pengumpulan/StrukThermalSheet";
import { ThermalPrinterPickerModal } from "../../components/pengumpulan/ThermalPrinterPickerModal";
import { downloadBytes } from "../../lib/download-bytes";
import { shareBytes } from "../../lib/share-file";
import { formatRupiah } from "../../lib/dudukan-hitung";
import { readPetugasStrukPreview } from "../../lib/petugas-struk-preview";
import { labelJenisPenerimaanDanaLain } from "../../lib/services/penerimaan-dana-lain";
import { buildStrukThermalContent } from "../../lib/struk-thermal-content";
import { buildStrukDanaLainPdfBytes } from "../../lib/struk-pembayaran-dana-lain-pdf";
import {
  buildStrukDudukanPdfBytes,
  type StrukThermalWidthMm,
} from "../../lib/struk-pembayaran-dudukan-pdf";
import { buildStrukPaturunanPdfBytes } from "../../lib/struk-pembayaran-paturunan-pdf";
import { buildEscPosReceipt } from "../../lib/thermal-escpos";
import {
  connectThermalPrinterDevice,
  getCachedPrinterName,
  isThermalBluetoothSupported,
  isThermalNativeShell,
  listThermalPrintersEnsuringBluetooth,
  onPrinterConnectionChange,
  pairThermalPrinter,
  PrinterNotConfiguredError,
  printEscPosViaBluetooth,
  probePrinterReadiness,
  type PrinterReadiness,
  type ThermalPrinterDevice,
} from "../../lib/thermal-bluetooth-print";
import { getDesaAdatWithMedia } from "../../lib/services/desa";
import type { DesaAdat } from "../../lib/types";
import { cn } from "../../lib/utils";
import { appAlert, appConfirm } from "../../components/ui/AppDialogHost";
import { useAuth } from "../../context/AuthContext";
import { isPetugasLapangan } from "../../lib/auth-roles";
import { getSavedUsbPrinterName, isThermalUsbSupported } from "../../lib/thermal-usb-print";
import { printStrukDirect, readStrukPrinterPrefs } from "../../lib/struk-printer-settings";

const PRINT_PAGE_STYLE_ID = "struk-thermal-print-page";

/** Tinggi struk di layar (mm), dibulatkan ke atas; dipakai agar halaman cetak pas satu lembar. */
function measureSheetHeightMm(): number | null {
  const el = document.querySelector<HTMLElement>(".struk-sheet");
  if (!el) return null;
  const px = el.getBoundingClientRect().height;
  return px > 0 ? Math.ceil((px * 25.4) / 96) + 2 : null;
}

function applyPrintPageSize(widthMm: StrukThermalWidthMm): void {
  let el = document.getElementById(PRINT_PAGE_STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement("style");
    el.id = PRINT_PAGE_STYLE_ID;
    document.head.appendChild(el);
  }
  // "size: 72mm auto" tidak valid di CSS, jadi tinggi diukur. Memakai halaman bernama "struk"
  // (.struk-sheet { page: struk }) agar tidak kalah oleh @page A4 landscape milik halaman cetak lain.
  const h = measureSheetHeightMm();
  el.textContent = `@page struk { size: ${widthMm}mm ${h ?? 200}mm; margin: 0; }`;
}

function clearPrintPageSize(): void {
  document.getElementById(PRINT_PAGE_STYLE_ID)?.remove();
}

function initialPrinterReadiness(): PrinterReadiness {
  if (!isThermalBluetoothSupported()) return { status: "unsupported" };
  const name = getCachedPrinterName();
  // Sementara hingga probe async: kalau ada nama tersimpan, anggap perlu dicek (bukan pasti ready).
  return name ? { status: "permission_lost", name } : { status: "never_paired" };
}

function printerHint(
  r: PrinterReadiness | null,
  nativeShell: boolean
): { text: string; className: string } {
  if (!r || r.status === "unsupported") {
    return {
      text: nativeShell
        ? "Bluetooth native tidak siap — gunakan PDF sebagai cadangan"
        : "Bluetooth tidak tersedia — gunakan Cetak (dialog browser) atau PDF",
      className: "text-amber-800",
    };
  }
  if (r.status === "ready") {
    return {
      text: nativeShell
        ? `Printer native siap: ${r.name} — langsung tap Cetak`
        : `Siap: ${r.name} — langsung tap Cetak`,
      className: "text-emerald-800",
    };
  }
  if (r.status === "permission_lost") {
    return {
      text: r.name
        ? `Izin hilang (${r.name}) — tap ikon Bluetooth sekali`
        : "Izin Bluetooth hilang — tap ikon Bluetooth sekali",
      className: "text-amber-900",
    };
  }
  return {
    text: nativeShell
      ? "Belum ada printer — tap ikon Bluetooth, lalu ketuk nama printer"
      : "Belum ada printer — tap ikon Bluetooth sekali, lalu Cetak",
    className: "text-copper-800",
  };
}

export function PengumpulanStrukPreviewPage() {
  const [previewState] = useState(() => readPetugasStrukPreview());
  const { user } = useAuth();
  const petugasMode = isPetugasLapangan(user?.peran);
  const [prefs] = useState(readStrukPrinterPrefs);
  const [thermalWidthMm, setThermalWidthMm] = useState<StrukThermalWidthMm>(
    petugasMode ? STRUK_THERMAL_WIDTH_DEFAULT : prefs.widthMm
  );
  const [desaNama, setDesaNama] = useState("—");
  const [desaFull, setDesaFull] = useState<DesaAdat | null>(null);
  const [loadingDesa, setLoadingDesa] = useState(true);
  const [savingPdf, setSavingPdf] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [pairing, setPairing] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [statusTone, setStatusTone] = useState<"ok" | "error" | "warn">("ok");
  const [printerLabel, setPrinterLabel] = useState<string | null>(() => getCachedPrinterName());
  const [printerReady, setPrinterReady] = useState<PrinterReadiness | null>(() =>
    initialPrinterReadiness()
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerDevices, setPickerDevices] = useState<ThermalPrinterDevice[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState("");
  const [connectingAddress, setConnectingAddress] = useState<string | null>(null);
  const nativeShell = isThermalNativeShell();
  /** Petugas/APK: Bluetooth seperti semula. Desktop: sesuai Pengaturan → Printer Struk. */
  const usbMode = !petugasMode && !nativeShell && prefs.mode === "usb";
  const bluetoothReady =
    isThermalBluetoothSupported() &&
    (petugasMode || nativeShell || prefs.mode === "bluetooth");

  function setStatus(msg: string, tone: "ok" | "error" | "warn" = "ok") {
    setStatusTone(tone);
    setStatusMsg(msg);
  }

  function applyReadiness(r: PrinterReadiness) {
    setPrinterReady(r);
    if (r.status === "ready") setPrinterLabel(r.name);
    else if (r.status === "permission_lost" && r.name) setPrinterLabel(r.name);
  }

  useEffect(() => {
    let cancelled = false;
    setLoadingDesa(true);
    getDesaAdatWithMedia()
      .then((d) => {
        if (cancelled) return;
        if (d) {
          setDesaNama(d.nama_desa_adat?.trim() || "—");
          setDesaFull(d);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingDesa(false);
      });
    return () => {
      cancelled = true;
      clearPrintPageSize();
    };
  }, []);

  useEffect(() => {
    if (!bluetoothReady) {
      setPrinterReady({ status: "unsupported" });
      return;
    }
    let cancelled = false;
    void probePrinterReadiness().then((r) => {
      if (cancelled) return;
      applyReadiness(r);
    });
    return () => {
      cancelled = true;
    };
  }, [bluetoothReady]);

  const busyRef = useRef(false);
  busyRef.current = printing || pairing;

  useEffect(() => {
    if (!bluetoothReady) return;
    return onPrinterConnectionChange((connected) => {
      if (!connected && !busyRef.current) {
        setStatus(
          "Printer terputus (mode hemat daya) — Cetak berikutnya akan menyambung otomatis",
          "warn"
        );
      }
    });
  }, [bluetoothReady]);

  const handleBrowserPrint = useCallback(() => {
    applyPrintPageSize(thermalWidthMm);
    window.print();
  }, [thermalWidthMm]);

  const handlePrint = useCallback(async () => {
    if (!previewState || loadingDesa) return;
    setStatusMsg("");

    const content = buildStrukThermalContent(previewState, desaNama);
    const escpos = buildEscPosReceipt(content, thermalWidthMm);

    if (usbMode) {
      setPrinting(true);
      try {
        const result = await printStrukDirect("usb", escpos);
        setStatus(`Tercetak · ${result.deviceName}`, "ok");
        return;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        setStatus(msg, "error");
        const retry = await appConfirm(
          `${msg}\n\nCoba cetak lewat dialog browser sebagai cadangan?`,
          { title: "Gagal mencetak", confirmLabel: "Cetak lewat browser" }
        );
        if (!retry) return;
      } finally {
        setPrinting(false);
      }
    }

    if (bluetoothReady) {
      setPrinting(true);
      try {
        const result = await printEscPosViaBluetooth(escpos);
        setStatus(`Tercetak · ${result.deviceName}`, "ok");
        setPrinterLabel(result.deviceName);
        applyReadiness({ status: "ready", name: result.deviceName });
        return;
      } catch (e) {
        if (e instanceof PrinterNotConfiguredError && nativeShell && e.kind === "never_paired") {
          // Belum ada printer: langsung buka pemilih (Bluetooth dinyalakan bila perlu).
          setPickerOpen(true);
          void loadPickerDevices(false);
          return;
        }
        if (e instanceof PrinterNotConfiguredError) {
          setStatus(e.message, "error");
          applyReadiness(
            e.kind === "permission_lost"
              ? { status: "permission_lost", name: getCachedPrinterName() }
              : { status: "never_paired" }
          );
          void appAlert(e.message);
          return;
        }
        const msg = e instanceof Error ? e.message : String(e);
        setStatus(msg, "error");
        const retry = await appConfirm(
          `${msg}\n\nCoba cetak lewat dialog browser sebagai cadangan?`,
          { title: "Gagal mencetak", confirmLabel: "Cetak lewat browser" }
        );
        if (!retry) return;
      } finally {
        setPrinting(false);
      }
    }

    handleBrowserPrint();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewState, desaNama, thermalWidthMm, bluetoothReady, usbMode, loadingDesa, handleBrowserPrint, nativeShell]);

  const loadPickerDevices = useCallback(async (scan: boolean) => {
    setPickerLoading(true);
    setPickerError("");
    const started = Date.now();
    try {
      const devices = await listThermalPrintersEnsuringBluetooth({ scan });
      setPickerDevices(devices);
      if (!devices.length) {
        setPickerError(
          "Printer tidak ditemukan. Pair dulu di Pengaturan Bluetooth HP, nyalakan printer, lalu Cari lagi."
        );
      }
    } catch (e) {
      setPickerDevices([]);
      setPickerError(e instanceof Error ? e.message : String(e));
    } finally {
      // Beri jeda minimal agar pencarian yang gagal cepat tetap terlihat merespons.
      const rest = 700 - (Date.now() - started);
      if (rest > 0) await new Promise((r) => setTimeout(r, rest));
      setPickerLoading(false);
    }
  }, []);

  const handlePairPrinter = useCallback(async () => {
    if (!bluetoothReady) {
      void appAlert(
        nativeShell
          ? "Bluetooth native belum siap. Izinkan akses Bluetooth untuk aplikasi ini."
          : "Gunakan Chrome di Android (HTTPS) atau APK Kasukretan Petugas untuk menghubungkan printer Bluetooth."
      );
      return;
    }
    setStatusMsg("");
    if (nativeShell) {
      setPickerOpen(true);
      setPairing(true);
      await loadPickerDevices(false);
      setPairing(false);
      return;
    }
    setPairing(true);
    try {
      const name = await pairThermalPrinter();
      const label = name || getCachedPrinterName() || "Printer thermal";
      setPrinterLabel(label);
      applyReadiness({ status: "ready", name: label });
      setStatus(`Siap: ${label} — langsung tap Cetak`, "ok");
    } catch (e) {
      if (e instanceof DOMException && e.name === "NotFoundError") return;
      const msg = e instanceof Error ? e.message : String(e);
      setStatus(msg, "error");
      void appAlert(msg);
    } finally {
      setPairing(false);
    }
  }, [bluetoothReady, nativeShell, loadPickerDevices]);

  const handleSelectPrinter = useCallback(async (device: ThermalPrinterDevice) => {
    setConnectingAddress(device.address);
    setPickerError("");
    try {
      const name = await connectThermalPrinterDevice(device);
      const label = name || device.name || "Printer thermal";
      setPrinterLabel(label);
      applyReadiness({ status: "ready", name: label });
      setStatus(`Siap: ${label} — langsung tap Cetak`, "ok");
      setPickerOpen(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setPickerError(msg);
      setStatus(msg, "error");
    } finally {
      setConnectingAddress(null);
    }
  }, []);

  const buildPdf = useCallback(async () => {
    if (!previewState) throw new Error("Struk tidak tersedia.");
    const desa = desaFull;
    const bytes =
      previewState.kind === "dudukan"
        ? await buildStrukDudukanPdfBytes(previewState.payload, desa, {
            widthMm: thermalWidthMm,
          })
        : previewState.kind === "dana_lain"
          ? await buildStrukDanaLainPdfBytes(previewState.payload, desa)
          : await buildStrukPaturunanPdfBytes(previewState.payload, desa);

    const base = previewState.payload.filename;
    const suffix = previewState.kind === "dudukan" ? `-${thermalWidthMm}mm` : "";
    const name = base.endsWith(".pdf")
      ? base.replace(/\.pdf$/, `${suffix}.pdf`)
      : `${base}${suffix}.pdf`;
    return { bytes, name };
  }, [previewState, desaFull, thermalWidthMm]);

  const handleSavePdf = useCallback(async () => {
    setSavingPdf(true);
    try {
      const { bytes, name } = await buildPdf();
      await downloadBytes(bytes, name, "application/pdf");
    } catch (e) {
      void appAlert(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingPdf(false);
    }
  }, [buildPdf]);

  const handleShareWa = useCallback(async () => {
    setSavingPdf(true);
    try {
      const { bytes, name } = await buildPdf();
      await shareBytes(bytes, name, "application/pdf", {
        text: `Struk pembayaran ${desaNama !== "—" ? desaNama : ""}`.trim(),
        whatsapp: true,
      });
    } catch (e) {
      void appAlert(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingPdf(false);
    }
  }, [buildPdf, desaNama]);

  if (!previewState) {
    return <Navigate to={petugasMode ? "/pengumpulan" : "/"} replace />;
  }

  const kramaNama =
    previewState.kind === "dudukan"
      ? previewState.payload.krama.pengajeg_nama
      : previewState.kind === "dana_lain"
        ? previewState.payload.sumberNama
        : previewState.payload.krama.kepala_nama;

  const title =
    previewState.kind === "dudukan"
      ? "Struk Pembayaran Dudukan"
      : previewState.kind === "dana_lain"
        ? `Struk ${labelJenisPenerimaanDanaLain(previewState.payload.jenis)}`
        : "Struk Pembayaran Paturunan";

  const usbName = usbMode ? getSavedUsbPrinterName() : null;
  const hint =
    usbMode
      ? !isThermalUsbSupported()
        ? { text: "WebUSB tidak tersedia — gunakan Chrome/Edge atau ubah di Pengaturan", className: "text-amber-800" }
        : usbName
          ? { text: `Printer USB: ${usbName} — langsung tap Cetak`, className: "text-emerald-800" }
          : { text: "Printer USB belum dipilih — atur di Pengaturan → Printer Struk", className: "text-amber-900" }
      : !petugasMode && !nativeShell && prefs.mode === "browser"
        ? { text: "Cetak lewat dialog browser — printer terakhir dipakai biasanya sudah terpilih, tekan Enter", className: "text-copper-800" }
        : printerHint(bluetoothReady ? printerReady : { status: "unsupported" }, nativeShell);
  /** Satu baris saja: pesan aksi (cetak/pair) menimpa hint dasar. */
  const statusLine = statusMsg
    ? {
        text: statusMsg,
        className:
          statusTone === "ok"
            ? "text-emerald-700"
            : statusTone === "warn"
              ? "text-amber-800"
              : "text-red-700",
      }
    : hint;
  const needPair =
    bluetoothReady &&
    (printerReady?.status === "permission_lost" || printerReady?.status === "never_paired");

  return (
    <div className="struk-cetak-page">
      <header className="struk-cetak-toolbar print:hidden">
        <div className="struk-cetak-toolbar__top">
          <BackLink to={previewState.backTo} className="struk-cetak-back">
            {previewState.backLabel}
          </BackLink>
          <div className="struk-cetak-toolbar__title">
            <h1>{title}</h1>
            <p>
              {kramaNama} · {formatRupiah(previewState.payload.total)}
            </p>
          </div>
        </div>

        <p className={cn("struk-cetak-status", statusLine.className)}>
          {statusLine.text}
          {!petugasMode && !nativeShell && (
            <>
              {" · "}
              <Link to="/pengaturan?tab=printer" className="underline">
                Atur printer
              </Link>
            </>
          )}
        </p>

        <div className="struk-cetak-toolbar__actions">
          <div className="struk-cetak-toolbar__secondary" role="group" aria-label="Opsi kertas dan printer">
            {([58, 72, 80] as const).map((w) => (
              <Button
                key={w}
                type="button"
                variant={thermalWidthMm === w ? "primary" : "secondary"}
                className="h-10 min-w-12 px-2.5 text-xs"
                onClick={() => setThermalWidthMm(w)}
              >
                {w}
              </Button>
            ))}
            {bluetoothReady && (
              <Button
                type="button"
                variant={needPair ? "primary" : "secondary"}
                icon={Bluetooth}
                iconOnly={!needPair && !pairing}
                className={cn("h-10", needPair || pairing ? "px-3 text-xs" : undefined)}
                disabled={pairing || printing}
                onClick={() => void handlePairPrinter()}
                title={
                  pairing
                    ? "Menghubungkan…"
                    : needPair
                      ? printerLabel
                        ? `Hubungkan ulang: ${printerLabel}`
                        : "Pilih printer Bluetooth"
                      : printerLabel
                        ? `Ganti printer (sekarang: ${printerLabel})`
                        : "Ganti printer"
                }
                aria-label={
                  needPair
                    ? "Hubungkan printer Bluetooth"
                    : `Ganti printer${printerLabel ? `: ${printerLabel}` : ""}`
                }
              >
                {pairing ? "Menghubungkan…" : needPair ? "Hubungkan" : null}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              icon={FileDown}
              iconOnly
              className="h-10"
              disabled={loadingDesa || savingPdf}
              onClick={() => void handleSavePdf()}
              title={savingPdf ? "Menyimpan PDF…" : nativeShell ? "Simpan PDF" : "Unduh PDF"}
              aria-label="Unduh PDF"
            />
            <Button
              type="button"
              variant="secondary"
              icon={MessageCircle}
              iconOnly
              className="h-10"
              disabled={loadingDesa || savingPdf}
              onClick={() => void handleShareWa()}
              title="Kirim struk via WhatsApp"
              aria-label="Kirim struk via WhatsApp"
            />
          </div>
          <Button
            type="button"
            icon={Printer}
            className="struk-cetak-toolbar__print h-11 flex-1 text-base font-semibold"
            onClick={() => void handlePrint()}
            disabled={loadingDesa || printing}
          >
            {printing ? "Mencetak…" : "Cetak"}
          </Button>
        </div>
      </header>

      <main className="struk-cetak-stage">
        {loadingDesa ? (
          <p className="text-sm text-muted print:hidden">Memuat data desa…</p>
        ) : previewState.kind === "dudukan" ? (
          <StrukThermalSheetDudukan
            desaNama={desaNama}
            payload={previewState.payload}
            widthMm={thermalWidthMm}
          />
        ) : previewState.kind === "dana_lain" ? (
          <StrukThermalSheetDanaLain
            desaNama={desaNama}
            payload={previewState.payload}
            widthMm={thermalWidthMm}
          />
        ) : (
          <StrukThermalSheetPaturunan
            desaNama={desaNama}
            payload={previewState.payload}
            widthMm={thermalWidthMm}
          />
        )}
      </main>

      {nativeShell ? (
        <ThermalPrinterPickerModal
          open={pickerOpen}
          devices={pickerDevices}
          loading={pickerLoading}
          connectingAddress={connectingAddress}
          error={pickerError}
          onClose={() => {
            if (connectingAddress) return;
            setPickerOpen(false);
          }}
          onSelect={(d) => void handleSelectPrinter(d)}
          onScan={() => void loadPickerDevices(true)}
        />
      ) : null}
    </div>
  );
}
