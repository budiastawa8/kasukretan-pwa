import { useCallback, useEffect, useRef, useState } from "react";
import { BackLink } from "../components/ui/BackLink";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input, Label, Select } from "../components/ui/Input";
import { PdfPreviewView } from "../components/pdf/PdfPreviewView";
import { listBanjar, listJenisMipil, listTempek } from "../lib/services/master";
import { listRtBtnPemasih } from "../lib/services/krama-query";
import { getDesaAdatWithMedia } from "../lib/services/desa";
import { listKramaUntukStiker, type StikerKlasifikasi } from "../lib/services/stiker-rumah";
import {
  STIKER_OPSI_DEFAULT,
  generateStikerRumahPdf,
  hitungGridStiker,
  stikerRumahPdfFilename,
} from "../lib/stiker-rumah-pdf";
import type { Banjar, JenisKramaMipilRow, Tempek } from "../lib/types";

type Pilihan = "SEMUA" | StikerKlasifikasi;

const KLASIFIKASI: Record<Pilihan, StikerKlasifikasi[]> = {
  SEMUA: ["KRAMA_TAMIU", "TAMIU"],
  KRAMA_TAMIU: ["KRAMA_TAMIU"],
  TAMIU: ["TAMIU"],
  MIPIL: ["MIPIL"],
};

export function StikerRumahPage({ mode = "pemasih" }: { mode?: "pemasih" | "pipil" }) {
  const isPipil = mode === "pipil";
  const backTo = isPipil ? "/krama-mipil" : "/krama-pemasih";
  const backLabel = isPipil ? "Kembali ke Pipil" : "Kembali ke Pemasih";
  const klasifikasiAktif = isPipil ? KLASIFIKASI.MIPIL : null;
  const [banjar, setBanjar] = useState<Banjar[]>([]);
  const [banjarId, setBanjarId] = useState("");
  const [tempekList, setTempekList] = useState<Tempek[]>([]);
  const [tempekId, setTempekId] = useState("");
  const [rtBtnOptions, setRtBtnOptions] = useState<string[]>([]);
  const [rtBtn, setRtBtn] = useState("");
  const [jenisMipil, setJenisMipil] = useState<JenisKramaMipilRow[]>([]);
  const [jenisIds, setJenisIds] = useState<string[]>([]);
  const [pilihan, setPilihan] = useState<Pilihan>("SEMUA");
  const [ukuranMm, setUkuranMm] = useState(STIKER_OPSI_DEFAULT.ukuranMm);
  const [jarakMm, setJarakMm] = useState(6);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const blobRef = useRef<string | null>(null);

  useEffect(() => {
    void listBanjar().then(setBanjar).catch(() => setBanjar([]));
    if (isPipil) void listJenisMipil().then(setJenisMipil).catch(() => setJenisMipil([]));
    return () => {
      if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    };
  }, [isPipil]);

  useEffect(() => {
    setTempekId("");
    setRtBtn("");
    if (!banjarId) {
      setTempekList([]);
    } else {
      void listTempek(banjarId).then(setTempekList).catch(() => setTempekList([]));
    }
    void listRtBtnPemasih({
      banjarId: banjarId || undefined,
      klasifikasi: isPipil ? ["MIPIL"] : undefined,
    })
      .then(setRtBtnOptions)
      .catch(() => setRtBtnOptions([]));
  }, [banjarId, isPipil]);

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
        klasifikasi: klasifikasiAktif ?? KLASIFIKASI[pilihan],
        banjarId: banjarId || undefined,
        tempekId: tempekId || undefined,
        rtBtn: isPipil ? undefined : rtBtn || undefined,
        jenisMipilIds: isPipil ? jenisIds : undefined,
        q: q.trim() || undefined,
      });
      if (items.length === 0) {
        setError(isPipil ? "Tidak ada Pipil aktif untuk filter ini." : "Tidak ada Krama Tamiu/Tamiu aktif untuk filter ini.");
        return;
      }
      const opsi = { ...STIKER_OPSI_DEFAULT, ukuranMm, jarakMm };
      const desa = await getDesaAdatWithMedia().catch(() => null);
      const bytes = await generateStikerRumahPdf(items, opsi, desa);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      if (blobRef.current) URL.revokeObjectURL(blobRef.current);
      blobRef.current = url;
      const nmBanjar = banjar.find((b) => b.id === banjarId)?.nama ?? "semua banjar";
      const nmTempek = tempekList.find((t) => t.id === tempekId)?.nama;
      const label = [nmBanjar, nmTempek, q.trim() ? "cari" : "", isPipil ? "" : rtBtn, isPipil ? "pipil" : pilihan === "SEMUA" ? "tamiu" : pilihan]
        .filter(Boolean)
        .join("-");
      setFilename(stikerRumahPdfFilename(label, new Date().toISOString().slice(0, 10)));
      setSubtitle(`${items.length} stiker · ${ukuranMm} mm · jarak ${jarakMm} mm · A4`);
      setPdfUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [pilihan, isPipil, klasifikasiAktif, banjarId, tempekId, rtBtn, jenisIds, q, ukuranMm, jarakMm, banjar, tempekList]);

  if (pdfUrl) {
    return (
      <PdfPreviewView
        title="Stiker Rumah"
        subtitle={subtitle}
        filename={filename}
        pdfUrl={pdfUrl}
        loading={false}
        error=""
        backTo=""
        backLabel="Kembali ke Stiker Rumah"
        onBack={tutupPdf}
        portrait
        extraToolbar={
          <Button type="button" variant="secondary" onClick={tutupPdf}>
            Ubah filter
          </Button>
        }
      />
    );
  }

  const grid = hitungGridStiker({ ...STIKER_OPSI_DEFAULT, ukuranMm, jarakMm });

  return (
    <div className="space-y-4 max-w-xl">
      <BackLink to={backTo}>{backLabel}</BackLink>
      <h1 className="text-lg font-semibold">Stiker Rumah (QR){isPipil ? " — Pipil" : ""}</h1>
      <p className="text-sm text-muted">
        QR berisi nomor kartu {isPipil ? "pipil" : "pemasih"}, dipindai petugas lewat menu Pengumpulan
        atau oleh krama lewat login Portal Krama (lalu memasukkan PIN). Stiker hanya memuat nomor,
        nama kepala, banjar dan tempek.
      </p>
      <Card className="p-4 space-y-3">
        <div>
          <Label>Cari (nama, nomor kartu, alamat)</Label>
          <Input
            value={q}
            placeholder="Kosongkan untuk semua; isi untuk cetak satu/beberapa stiker"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !busy) void buat();
            }}
          />
          <p className="text-[11px] text-muted mt-1">
            Beberapa kata = semua kata harus cocok. Digabung dengan filter di bawah.
          </p>
        </div>
        {!isPipil && (
          <div>
            <Label>Klasifikasi</Label>
            <Select value={pilihan} onChange={(e) => setPilihan(e.target.value as Pilihan)}>
              <option value="SEMUA">Krama Tamiu + Tamiu</option>
              <option value="KRAMA_TAMIU">Krama Tamiu</option>
              <option value="TAMIU">Tamiu</option>
            </Select>
          </div>
        )}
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
          <Label>Tempek</Label>
          <Select value={tempekId} disabled={!banjarId} onChange={(e) => setTempekId(e.target.value)}>
            <option value="">{banjarId ? "Semua tempek" : "Pilih banjar dulu"}</option>
            {tempekList.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nama}
              </option>
            ))}
          </Select>
        </div>
        {isPipil ? (
          <div>
            <Label>Jenis Krama (boleh lebih dari satu)</Label>
            <div className="rounded-md border border-border p-2 space-y-1 max-h-44 overflow-y-auto">
              {jenisMipil.length === 0 ? (
                <p className="text-xs text-muted">Belum ada jenis krama mipil.</p>
              ) : (
                jenisMipil.map((j) => (
                  <label key={j.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={jenisIds.includes(j.id)}
                      onChange={(e) =>
                        setJenisIds((prev) =>
                          e.target.checked ? [...prev, j.id] : prev.filter((x) => x !== j.id)
                        )
                      }
                    />
                    {j.nama}
                  </label>
                ))
              )}
            </div>
            <p className="text-[11px] text-muted mt-1">
              {jenisIds.length === 0 ? "Tidak ada yang dipilih = semua jenis." : `${jenisIds.length} jenis dipilih.`}
            </p>
          </div>
        ) : (
        <div>
            <Label>RT/BTN</Label>
            <Select value={rtBtn} onChange={(e) => setRtBtn(e.target.value)}>
              <option value="">Semua RT/BTN</option>
              {rtBtnOptions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </Select>
          </div>
        )}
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
        <div>
          <Label>Jarak antar stiker</Label>
          <Select value={jarakMm} onChange={(e) => setJarakMm(Number(e.target.value))}>
            {[3, 5, 6, 8, 10, 12].map((u) => (
              <option key={u} value={u}>
                {u} mm
              </option>
            ))}
          </Select>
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
