import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PdfPreviewView } from "../components/pdf/PdfPreviewView";
import { Select } from "../components/ui/Input";
import {
  generateKartuPetugasMassalPdf,
  kartuPetugasMassalFilename,
  KARTU_PETUGAS_SIZE_LABEL,
  warmKartuPetugasBgCache,
} from "../lib/kartu-petugas-pdf";
import { getDesaAdatWithMedia } from "../lib/services/desa";
import {
  ensureTimKasukretanKartuFields,
  listBanjar,
  listTimKasukretan,
} from "../lib/services/master";
import type { Banjar, DesaAdat } from "../lib/types";

const PASANG_PER_HALAMAN = 3;

/** Cetak massal kartu petugas Tim Kasukretan, difilter per banjar. */
export function KartuPetugasMassalPage() {
  const [params, setParams] = useSearchParams();
  const banjarId = params.get("banjar") ?? "";
  const semuaStatus = params.get("semua") === "1";

  const [banjar, setBanjar] = useState<Banjar[]>([]);
  const [desa, setDesa] = useState<DesaAdat | null>(null);
  const [loadError, setLoadError] = useState("");
  const [ready, setReady] = useState(false);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState("");
  const [jumlah, setJumlah] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [genKey, setGenKey] = useState(0);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    void warmKartuPetugasBgCache();
    Promise.all([listBanjar(), getDesaAdatWithMedia()])
      .then(([b, d]) => {
        setBanjar(b);
        setDesa(d);
        setReady(true);
      })
      .catch((e) => setLoadError(String(e)));
  }, []);

  useEffect(() => {
    if (!ready || !desa) return;
    let batal = false;
    setLoading(true);
    setError("");
    setJumlah(0);
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setPdfUrl(null);

    (async () => {
      const semua = await listTimKasukretan(banjarId || undefined);
      const terpilih = semua.filter((t) => semuaStatus || Number(t.aktif ?? 1) === 1);
      if (!terpilih.length) {
        throw new Error(
          banjarId
            ? "Tidak ada anggota tim yang bisa dicetak di banjar ini."
            : "Tidak ada anggota tim yang bisa dicetak."
        );
      }
      // Pastikan nomor pengenal terisi (anggota lama) sebelum QR dibuat.
      const lengkap = [];
      for (const t of terpilih) {
        if (batal) return;
        lengkap.push(await ensureTimKasukretanKartuFields(t.id));
      }
      const bytes = await generateKartuPetugasMassalPdf(lengkap, desa);
      if (batal) return;
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      blobUrlRef.current = url;
      setJumlah(lengkap.length);
      setFilename(
        kartuPetugasMassalFilename(banjar.find((b) => b.id === banjarId)?.nama ?? null)
      );
      setPdfUrl(url);
    })()
      .catch((e) => {
        if (!batal) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!batal) setLoading(false);
      });

    return () => {
      batal = true;
    };
  }, [ready, desa, banjar, banjarId, semuaStatus, genKey]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  function ubahParam(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  const halaman = Math.ceil(jumlah / PASANG_PER_HALAMAN);

  return (
    <PdfPreviewView
      title="Cetak Massal Kartu Petugas"
      subtitle={
        jumlah
          ? `${jumlah} kartu · ${halaman} halaman A4 · ${KARTU_PETUGAS_SIZE_LABEL}`
          : KARTU_PETUGAS_SIZE_LABEL
      }
      filename={filename}
      pdfUrl={pdfUrl}
      loading={loading}
      error={loadError || error}
      backTo="/master"
      backLabel="Kembali ke Master"
      onRetry={() => setGenKey((k) => k + 1)}
      extraToolbar={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter banjar"
            className="h-9 w-auto min-w-40"
            value={banjarId}
            onChange={(e) => ubahParam("banjar", e.target.value)}
          >
            <option value="">Semua banjar</option>
            {banjar.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nama}
              </option>
            ))}
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-copper-800">
            <input
              type="checkbox"
              checked={semuaStatus}
              onChange={(e) => ubahParam("semua", e.target.checked ? "1" : "")}
            />
            Sertakan nonaktif
          </label>
        </div>
      }
    />
  );
}
