import { useCallback, useEffect, useRef, useState } from "react";
import { BackLink } from "../components/ui/BackLink";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Label, Select } from "../components/ui/Input";
import { PdfPreviewView } from "../components/pdf/PdfPreviewView";
import { listBanjar } from "../lib/services/master";
import { getDesaAdatWithMedia } from "../lib/services/desa";
import { listKramaUntukStiker, type StikerKlasifikasi } from "../lib/services/stiker-rumah";
import {
  STIKER_OPSI_DEFAULT,
  generateStikerRumahPdf,
  hitungGridStiker,
  stikerRumahPdfFilename,
} from "../lib/stiker-rumah-pdf";
import type { Banjar } from "../lib/types";

type Pilihan = "SEMUA" | StikerKlasifikasi;

const KLASIFIKASI: Record<Pilihan, StikerKlasifikasi[]> = {
  SEMUA: ["KRAMA_TAMIU", "TAMIU"],
  KRAMA_TAMIU: ["KRAMA_TAMIU"],
  TAMIU: ["TAMIU"],
};

export function StikerRumahPage() {
  const [banjar, setBanjar] = useState<Banjar[]>([]);
  const [banjarId, setBanjarId] = useState("");
  const [pilihan, setPilihan] = useState<Pilihan>("SEMUA");
  const [ukuranMm, setUkuranMm] = useState(STIKER_OPSI_DEFAULT.ukuranMm);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const blobRef = useRef<string | null>(null);

  useEffect(() => {
    void listBanjar().then(setBanjar).catch(() => setBanjar([]));
    return () => {
      if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    };
  }, []);

  const tutupPdf = useCallback(() => {
    if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    blobRef.current = null;
    setPdfUrl(null);
  }, []);

  const buat = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const items = await listKramaUntukStiker({
        klasifikasi: KLASIFIKASI[pilihan],
        banjarId: banjarId || undefined,
      });
      if (items.length === 0) {
        setError("Tidak ada Krama Tamiu/Tamiu aktif untuk filter ini.");
        return;
      }
      const opsi = { ...STIKER_OPSI_DEFAULT, ukuranMm };
      const desa = await getDesaAdatWithMedia().catch(() => null);
      const bytes = await generateStikerRumahPdf(items, opsi, desa);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      if (blobRef.current) URL.revokeObjectURL(blobRef.current);
      blobRef.current = url;
      const nmBanjar = banjar.find((b) => b.id === banjarId)?.nama ?? "semua banjar";
      const label = `${nmBanjar}-${pilihan === "SEMUA" ? "tamiu" : pilihan}`;
      setFilename(stikerRumahPdfFilename(label, new Date().toISOString().slice(0, 10)));
      setSubtitle(`${items.length} stiker · ${ukuranMm} mm · A4`);
      setPdfUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [pilihan, banjarId, ukuranMm, banjar]);

  if (pdfUrl) {
    return (
      <PdfPreviewView
        title="Stiker Rumah"
        subtitle={subtitle}
        filename={filename}
        pdfUrl={pdfUrl}
        loading={false}
        error=""
        backTo="/krama-pemasih"
        backLabel="Kembali ke Pemasih"
        portrait
        extraToolbar={
          <Button type="button" variant="secondary" onClick={tutupPdf}>
            Ubah filter
          </Button>
        }
      />
    );
  }

  const grid = hitungGridStiker({ ...STIKER_OPSI_DEFAULT, ukuranMm });

  return (
    <div className="space-y-4 max-w-xl">
      <BackLink to="/krama-pemasih">Kembali ke Pemasih</BackLink>
      <h1 className="text-lg font-semibold">Stiker Rumah (QR)</h1>
      <p className="text-sm text-muted">
        QR berisi nomor kartu pemasih, dipindai petugas lewat menu Pengumpulan. Stiker hanya memuat
        nomor, nama kepala, banjar dan tempek.
      </p>
      <Card className="p-4 space-y-3">
        <div>
          <Label>Klasifikasi</Label>
          <Select value={pilihan} onChange={(e) => setPilihan(e.target.value as Pilihan)}>
            <option value="SEMUA">Krama Tamiu + Tamiu</option>
            <option value="KRAMA_TAMIU">Krama Tamiu</option>
            <option value="TAMIU">Tamiu</option>
          </Select>
        </div>
        <div>
          <Label>Banjar</Label>
          <Select value={banjarId} onChange={(e) => setBanjarId(e.target.value)}>
            <option value="">Semua banjar</option>
            {banjar.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nama}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Ukuran stiker</Label>
          <Select value={ukuranMm} onChange={(e) => setUkuranMm(Number(e.target.value))}>
            {[50, 60, 70].map((u) => (
              <option key={u} value={u}>
                {u} × {u} mm
              </option>
            ))}
          </Select>
          <p className="text-[11px] text-muted mt-1">
            {grid.perHalaman} stiker per lembar A4 ({grid.kolom} × {grid.baris}).
          </p>
        </div>
        {error ? (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1.5">{error}</p>
        ) : null}
        <Button type="button" onClick={() => void buat()} disabled={busy}>
          {busy ? "Membuat PDF…" : "Buat PDF stiker"}
        </Button>
      </Card>
    </div>
  );
}
