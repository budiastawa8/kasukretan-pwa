import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, KeyRound } from "lucide-react";
import { gantiPinPortal } from "../../lib/api/portal";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Label, PasswordInput } from "../../components/ui/Input";

const hanyaAngka = (v: string) => v.replace(/\D/g, "").slice(0, 8);

export function PortalGantiPinPage() {
  const [pinLama, setPinLama] = useState("");
  const [pinBaru, setPinBaru] = useState("");
  const [pinBaru2, setPinBaru2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [berhasil, setBerhasil] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBerhasil(false);
    if (!/^\d{4,8}$/.test(pinBaru)) {
      setError("PIN baru harus 4–8 digit angka.");
      return;
    }
    if (pinBaru !== pinBaru2) {
      setError("Konfirmasi PIN baru tidak sama.");
      return;
    }
    if (pinBaru === pinLama) {
      setError("PIN baru harus berbeda dari PIN saat ini.");
      return;
    }
    setBusy(true);
    try {
      await gantiPinPortal(pinLama, pinBaru);
      setPinLama("");
      setPinBaru("");
      setPinBaru2("");
      setBerhasil(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Link to="/portal" className="inline-flex items-center gap-1 text-xs text-muted hover:text-copper-900">
        <ArrowLeft size={14} /> Kembali
      </Link>
      <div>
        <h1 className="text-lg font-bold text-copper-900">Ganti PIN</h1>
        <p className="text-sm text-muted">
          Ganti PIN agar tidak mudah ditebak. Gunakan 4–8 digit angka.
        </p>
      </div>
      <Card>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div>
            <Label>PIN saat ini</Label>
            <PasswordInput
              inputMode="numeric"
              autoComplete="current-password"
              value={pinLama}
              onChange={(e) => setPinLama(hanyaAngka(e.target.value))}
              disabled={busy}
            />
          </div>
          <div>
            <Label>PIN baru</Label>
            <PasswordInput
              inputMode="numeric"
              autoComplete="new-password"
              value={pinBaru}
              onChange={(e) => setPinBaru(hanyaAngka(e.target.value))}
              disabled={busy}
            />
          </div>
          <div>
            <Label>Ulangi PIN baru</Label>
            <PasswordInput
              inputMode="numeric"
              autoComplete="new-password"
              value={pinBaru2}
              onChange={(e) => setPinBaru2(hanyaAngka(e.target.value))}
              disabled={busy}
            />
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          {berhasil && (
            <p className="text-xs text-emerald-800">
              PIN berhasil diganti. Gunakan PIN baru saat masuk berikutnya.
            </p>
          )}
          <Button
            type="submit"
            icon={KeyRound}
            className="w-full justify-center"
            disabled={busy || !pinLama || !pinBaru || !pinBaru2}
          >
            {busy ? "Menyimpan…" : "Simpan PIN baru"}
          </Button>
        </form>
      </Card>
      <p className="text-[11px] text-muted">
        Lupa PIN? Hubungi pengurus desa adat untuk mengatur ulang PIN Anda.
      </p>
    </div>
  );
}
