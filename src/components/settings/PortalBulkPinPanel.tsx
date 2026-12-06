import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Globe, KeyRound } from "lucide-react";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input, Label } from "../ui/Input";
import {
  bulkSetPortalPinDariTanggalLahir,
  bulkSetPortalPinForActiveKrama,
  countActiveKramaForPortal,
  countKramaPortalConfigured,
  validatePortalPin,
} from "../../lib/services/krama-portal";
import { isStaffApiReady } from "../../lib/staff-api";
import { appConfirm } from "../ui/AppDialogHost";
import { PortalLinkSalin } from "../portal/PortalLinkSalin";

export function PortalBulkPinPanel() {
  const staffDb = isStaffApiReady();
  const [activeCount, setActiveCount] = useState(0);
  const [configuredCount, setConfiguredCount] = useState(0);
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [warning, setWarning] = useState<ReactNode>("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<string>("");

  const loadCounts = useCallback(() => {
    if (!staffDb) return;
    void Promise.all([countActiveKramaForPortal(), countKramaPortalConfigured()]).then(
      ([active, configured]) => {
        setActiveCount(active);
        setConfiguredCount(configured);
      }
    );
  }, [staffDb]);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  async function handleApply() {
    setError("");
    setMessage("");
    setWarning("");
    if (pin !== pin2) {
      setError("Konfirmasi PIN tidak sama");
      return;
    }
    const pinErr = validatePortalPin(pin);
    if (pinErr) {
      setError(pinErr);
      return;
    }
    if (activeCount === 0) {
      setError("Tidak ada krama aktif — tidak ada yang diperbarui.");
      return;
    }
    const ok = await appConfirm(
      `Terapkan PIN yang sama ke ${activeCount} krama aktif?\n\nPIN lama (jika ada) akan diganti. Krama masuk di portal dengan nomor kartu dan PIN ini.`,
      { title: "Terapkan PIN portal", confirmLabel: "Terapkan PIN" }
    );
    if (!ok) return;

    setBusy(true);
    try {
      const { updated } = await bulkSetPortalPinForActiveKrama(pin, { aktif: true });
      setPin("");
      setPin2("");
      setMessage(`PIN portal diterapkan ke ${updated} krama aktif di database online.`);
      loadCounts();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyTanggalLahir(hanyaBaru: boolean) {
    setError("");
    setMessage("");
    setWarning("");
    if (activeCount === 0) {
      setError("Tidak ada krama aktif — tidak ada yang diperbarui.");
      return;
    }
    const ok = await appConfirm(
      hanyaBaru
        ? `Isi PIN dari tanggal lahir Pengarep/Pengajeg hanya untuk krama aktif yang belum punya PIN portal?

Format PIN: ddmmyyyy, mis. 12031975. Krama yang sudah punya PIN tidak diubah. Krama tanpa tanggal lahir dilewati.`
        : `Atur PIN ${activeCount} krama aktif (Pipil, Krama Tamiu, Tamiu) dari tanggal lahir Pengarep/Pengajeg?

Format PIN: ddmmyyyy, mis. 12031975. PIN lama (termasuk PIN seragam dan PIN manual) akan diganti, kecuali krama yang sudah mengganti PIN sendiri di portal. Krama tanpa tanggal lahir dilewati.`,
      {
        title: "PIN dari tanggal lahir",
        confirmLabel: hanyaBaru ? "Isi yang belum punya PIN" : "Ganti semua PIN",
      }
    );
    if (!ok) return;

    setBusy(true);
    try {
      const { updated, dilewati } = await bulkSetPortalPinDariTanggalLahir({
        hanyaYangBelumPunyaPin: hanyaBaru,
        onProgress: (d, t) => setProgress(`Memproses ${d}/${t}…`),
      });
      setMessage(
        (updated === 0 && hanyaBaru
          ? "Tidak ada krama aktif yang belum punya PIN (atau tanggal lahirnya kosong)."
          : `PIN portal dari tanggal lahir diterapkan ke ${updated} krama aktif.`) +
          (dilewati > 0 ? ` ${dilewati} krama dilewati (tanggal lahir kosong/tidak valid).` : "")
      );
      loadCounts();
    } catch (e) {
      setError(String(e));
    } finally {
      setProgress("");
      setBusy(false);
    }
  }

  if (!staffDb) return null;

  return (
    <Card title="Portal Krama — PIN seragam" className="space-y-3">
      <p className="text-xs text-muted leading-relaxed">
        Atur satu PIN untuk semua krama <strong>aktif</strong>. Krama login di{" "}
        <code className="text-[10px]">/portal/login</code> dengan nomor kartu (atau scan QR) + PIN
        ini. PIN per krama di detail krama tetap bisa dipakai untuk pengecualian.
      </p>
      <PortalLinkSalin />
      <p className="text-[11px] text-muted">
        Krama aktif: <strong>{activeCount}</strong> · sudah punya PIN portal:{" "}
        <strong>{configuredCount}</strong>
      </p>
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
        PIN seragam praktis untuk desa kecil, tetapi kurang aman jika PIN bocor — jangan bagikan ke
        pihak luar desa.
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <Label>PIN portal (4–8 digit)</Label>
          <Input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
            disabled={busy}
          />
        </div>
        <div>
          <Label>Ulangi PIN</Label>
          <Input
            type="password"
            inputMode="numeric"
            value={pin2}
            onChange={(e) => setPin2(e.target.value.replace(/\D/g, "").slice(0, 8))}
            disabled={busy}
          />
        </div>
      </div>
      <Button
        type="button"
        icon={KeyRound}
        onClick={() => void handleApply()}
        disabled={busy || activeCount === 0}
      >
        {busy ? "Menerapkan…" : "Terapkan ke semua krama aktif"}
      </Button>
      <div className="space-y-2 rounded-lg border border-copper-200 bg-copper-50/60 px-3 py-2.5">
        <p className="text-xs text-copper-900 leading-relaxed">
          <strong>Atau otomatis dari tanggal lahir:</strong> PIN tiap krama = tanggal lahir
          Pengarep/Pengajeg berformat <code className="text-[10px]">ddmmyyyy</code> (mis. 12031975).
          Berlaku untuk Pipil, Krama Tamiu, dan Tamiu. "Isi yang belum punya PIN" tidak mengubah PIN yang sudah ada (cocok setelah ada krama baru); "Ganti semua PIN" menimpa PIN lain. Krama yang sudah mengganti PIN sendiri di portal selalu dilewati; atur ulang lewat detail krama.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            icon={KeyRound}
            onClick={() => void handleApplyTanggalLahir(true)}
            disabled={busy || activeCount === 0}
          >
            {busy && progress ? progress : "Isi yang belum punya PIN"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            icon={KeyRound}
            onClick={() => void handleApplyTanggalLahir(false)}
            disabled={busy || activeCount === 0}
          >
            Ganti semua PIN
          </Button>
        </div>
      </div>
      {message && <p className="text-xs text-emerald-800">{message}</p>}
      {warning && (
        <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
          {warning}
        </p>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
      <p className="text-[11px] text-muted flex items-center gap-1.5">
        <Globe size={14} className="shrink-0" aria-hidden />
        <span>
          PIN tersimpan di database online. Krama masuk di{" "}
          <code className="text-[10px]">/portal/login</code> dengan nomor kartu dan PIN ini.
        </span>
      </p>
    </Card>
  );
}
