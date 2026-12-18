import { useCallback, useEffect, useState } from "react";
import { CloudDownload, WifiOff } from "lucide-react";
import { Button } from "../ui/Button";
import { cn } from "../../lib/utils";
import { isBrowserOnline } from "../../lib/offline/network-error";
import {
  getReplicaMeta,
  isReplicaBasi,
  loadReplica,
  PETUGAS_REPLICA_CHANGED_EVENT,
  replicaMilikUser,
  unduhPaketLapangan,
  type ReplicaMeta,
} from "../../lib/offline/petugas-replica";
import { listPetugasPaymentOutbox } from "../../lib/petugas-payment-outbox";

function formatWaktu(ms: number): string {
  return new Date(ms).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatUkuran(bytes: number): string {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

/** Unduh data krama + tagihan wilayah petugas agar pengumpulan tetap jalan saat tanpa sinyal. */
export function DataLapanganCard({ userId, online }: { userId: string; online: boolean }) {
  const [meta, setMeta] = useState<ReplicaMeta | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(() => {
    const m = getReplicaMeta();
    setMeta(m && replicaMilikUser(userId) ? m : null);
  }, [userId]);

  const unduh = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      await unduhPaketLapangan(userId, async () =>
        (await listPetugasPaymentOutbox()).flatMap((i) => i.writes.map((w) => ({ sql: w.sql, bind: w.bind })))
      );
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [userId, refresh]);

  useEffect(() => {
    void loadReplica().then(() => {
      refresh();
      // Sudah pernah diunduh tapi sudah lama: segarkan otomatis saat ada sinyal.
      if (getReplicaMeta() && replicaMilikUser(userId) && isReplicaBasi() && isBrowserOnline()) void unduh();
    });
    window.addEventListener(PETUGAS_REPLICA_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(PETUGAS_REPLICA_CHANGED_EVENT, refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const basi = meta ? isReplicaBasi() : true;

  return (
    <div
      className={cn(
        "mt-3 rounded-lg border px-3 py-2 text-sm",
        !meta ? "border-amber-300 bg-amber-50 text-amber-950" : basi ? "border-amber-300 bg-amber-50/60" : "border-line bg-surface"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5">
          {!online && <WifiOff className="size-4 shrink-0" aria-hidden />}
          {meta ? (
            <span>
              Data lapangan per <strong>{formatWaktu(meta.unduhAt)}</strong> · {meta.jumlahKrama} krama ·{" "}
              {formatUkuran(meta.ukuranBytes)}
              {basi ? " · sudah lama, unduh ulang" : ""}
            </span>
          ) : (
            <span>
              Data lapangan belum diunduh. Unduh saat ada sinyal agar bisa mengumpulkan tanpa internet.
            </span>
          )}
        </p>
        <Button
          type="button"
          size="sm"
          variant={meta && !basi ? "secondary" : "primary"}
          icon={CloudDownload}
          disabled={busy || !online}
          onClick={() => void unduh()}
        >
          {busy ? "Mengunduh…" : meta ? "Perbarui data" : "Unduh data lapangan"}
        </Button>
      </div>
      {error && <p className="mt-1 text-xs text-red-800">{error}</p>}
    </div>
  );
}
