import { useCallback, useEffect, useState } from "react";
import { formatRupiah } from "../../lib/dudukan-hitung";
import {
  listPembayaranPerluDicek,
  tandaiPerluDicekSelesai,
  type PembayaranPerluDicek,
} from "../../lib/services/pembayaran-perlu-dicek";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";

/** Tampil hanya bila ada pembayaran offline petugas yang perlu dicek bendahara. */
export function PerluDicekCard() {
  const [items, setItems] = useState<PembayaranPerluDicek[]>([]);
  const [error, setError] = useState("");

  const muat = useCallback(async () => {
    try {
      setItems(await listPembayaranPerluDicek());
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  if (!items.length) return null;

  return (
    <Card title={`Perlu dicek (${items.length})`} className="border-amber-300">
      <p className="mb-2 text-xs text-muted leading-snug">
        Pembayaran ini dikumpulkan petugas saat offline. Saat dikirim, sisa tagihan krama ternyata sudah berubah
        (mis. sudah dibayar lewat jalur lain). Pembayaran tetap tersimpan — periksa lalu koreksi bila perlu.
      </p>
      {error && <p className="mb-2 text-xs text-red-800">{error}</p>}
      <ul className="divide-y divide-copper-100 text-xs">
        {items.map((it) => (
          <li key={it.id} className="flex items-start justify-between gap-2 py-1.5">
            <span className="min-w-0">
              <span className="font-medium text-copper-950">
                {it.nomor_kartu} {it.kepala_nama}
              </span>
              <span className="block text-muted">
                {formatRupiah(it.jumlah)} · petugas {it.petugas_nama ?? "—"}
              </span>
              <span className="block text-amber-900">{it.catatan}</span>
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                void tandaiPerluDicekSelesai(it.id)
                  .then(muat)
                  .catch((e) => setError(e instanceof Error ? e.message : String(e)))
              }
            >
              Selesai dicek
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
