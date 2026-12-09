import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, SquarePen } from "lucide-react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { getKramaDetail } from "../lib/services/krama";
import { DESA_ADAT_UPDATED_EVENT, getDesaAdat } from "../lib/services/desa";
import {
  kramaEditPath,
  kramaListPath,
  kramaNewPath,
  type KramaAfterSaveFlash,
  type KramaDetailLocationState,
} from "../lib/krama-routes";
import type { DesaAdat, KramaDetail } from "../lib/types";
import { isAutoPerpanjangPemasihUntuk, isEnforceMasaBerlakuPipil } from "../lib/ilikita-kebijakan";
import { formatBerlakuSdKrama, hasMasaBerlakuTahun } from "../lib/masa-berlaku";
import {
  formatStatusIlikitaEfektif,
  isIlikitaPerpanjanganRelevan,
  isKramaNonaktifTotal,
  statusIlikitaEfektif,
} from "../lib/status-ilikita";
import { isPemasihAkanHabis, PEMASIH_PERINGATAN_HARI } from "../lib/pemasih-perhatian";
import { KramaRingkasanCard } from "../components/krama/KramaRingkasanCard";
import { KramaPrintPreviewView } from "../components/krama/KramaPrintPreviewView";
import { PemasihPerpanjangDialog } from "../components/krama/PemasihPerpanjangDialog";
import { useAuth } from "../context/AuthContext";
import { canEditKrama } from "../lib/auth-roles";
import { BackLink } from "../components/ui/BackLink";
import { Button } from "../components/ui/Button";
import { IconLink } from "../components/ui/IconLink";
import { AnggotaImportExportPanel } from "../components/krama/AnggotaImportExportPanel";
import { PemasihAnggotaImportExportPanel } from "../components/krama/PemasihAnggotaImportExportPanel";
import { KramaPortalCard } from "../components/krama/KramaPortalCard";
import { useIsPhoneClient } from "../hooks/useClientFormFactor";
import { cn } from "../lib/utils";

export function KramaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPhone = useIsPhoneClient();
  const [krama, setKrama] = useState<KramaDetail | null>(null);
  const [desa, setDesa] = useState<DesaAdat | null>(null);
  const [error, setError] = useState("");
  const [importFlash, setImportFlash] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [afterSaveFlash, setAfterSaveFlash] = useState<KramaAfterSaveFlash | null>(null);
  const [perpanjangOpen, setPerpanjangOpen] = useState(false);
  const canEdit = canEditKrama(user?.peran);
  const isPemasih =
    krama?.klasifikasi_kode === "KRAMA_TAMIU" || krama?.klasifikasi_kode === "TAMIU";
  const kramaNonaktifTotal = krama ? isKramaNonaktifTotal(krama) : false;
  const ilikitaRelevan = krama ? isIlikitaPerpanjanganRelevan(krama) : false;
  const pipilBermasa =
    krama?.klasifikasi_kode === "MIPIL" &&
    hasMasaBerlakuTahun(krama.masa_berlaku_tahun) &&
    isEnforceMasaBerlakuPipil(desa);
  const kartuBermasa = isPemasih || pipilBermasa;
  const namaKartu = isPemasih ? "Pemasih" : "Pipil";
  const pemasihTidakAktif =
    kartuBermasa &&
    krama &&
    ilikitaRelevan &&
    statusIlikitaEfektif(krama.klasifikasi_kode, krama) === "tidak_aktif";
  const pemasihAkanHabis =
    krama && kartuBermasa && ilikitaRelevan ? isPemasihAkanHabis(krama) : false;

  const load = useCallback(() => {
    if (!id) return;
    getKramaDetail(id)
      .then(setKrama)
      .catch((e) => setError(String(e)));
  }, [id]);

  useEffect(() => {
    load();
  }, [load, location.key]);

  useEffect(() => {
    const state = location.state as KramaDetailLocationState | null;
    const flash = state?.afterSave ?? null;
    if (!flash) return;
    setAfterSaveFlash(flash);
    navigate(location.pathname + location.search, { replace: true, state: {} });
    const t = window.setTimeout(() => setAfterSaveFlash(null), 4000);
    return () => window.clearTimeout(t);
  }, [location.state, location.pathname, location.search, navigate]);

  useEffect(() => {
    void getDesaAdat().then(setDesa);
    const onDesaUpdated = () => void getDesaAdat().then(setDesa);
    window.addEventListener(DESA_ADAT_UPDATED_EVENT, onDesaUpdated);
    return () => window.removeEventListener(DESA_ADAT_UPDATED_EVENT, onDesaUpdated);
  }, []);

  if (error && !krama) return <p className="text-red-600">{error}</p>;
  if (!krama) return <p className="text-muted">Memuat...</p>;

  const baruLabel = krama.klasifikasi_kode === "MIPIL" ? "Pipil baru" : "Pemasih baru";

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "flex gap-2",
          isPhone ? "flex-col items-stretch" : "flex-wrap items-center justify-between"
        )}
      >
        <BackLink
          to={kramaListPath(krama.klasifikasi_kode)}
          className={cn(isPhone && "h-11 w-full justify-center text-sm")}
        >
          Kembali ke daftar
        </BackLink>
        <div className={cn("flex gap-2", isPhone ? "flex-col" : "flex-wrap")}>
          {canEdit && (
            <IconLink
              to={kramaNewPath(krama.klasifikasi_kode)}
              icon={Plus}
              className={cn(isPhone && "h-11 w-full justify-center")}
            >
              {baruLabel}
            </IconLink>
          )}
          {canEdit && pemasihTidakAktif && (
            <Button
              type="button"
              icon={RefreshCw}
              className={cn(isPhone && "h-11 w-full justify-center")}
              onClick={() => setPerpanjangOpen(true)}
            >
              Perpanjang {namaKartu}
            </Button>
          )}
          {canEdit && (
            <IconLink
              to={kramaEditPath(krama.klasifikasi_kode, krama.id)}
              variant="secondary"
              icon={SquarePen}
              className={cn(isPhone && "h-11 w-full justify-center")}
            >
              Edit data krama
            </IconLink>
          )}
        </div>
      </div>
      {afterSaveFlash && (
        <p className="text-sm rounded-lg px-4 py-1.5 border leading-snug text-copper-900 bg-copper-100 border-copper-300">
          {afterSaveFlash.label} {afterSaveFlash.nomorKartu || "baru"} tersimpan.
        </p>
      )}
      {kramaNonaktifTotal && (
        <div className="rounded-lg border border-copper-300 bg-copper-50 px-4 py-3 text-sm text-copper-900">
          <p className="font-medium">Krama nonaktif (meninggal/pindah/pawanengan)</p>
          <p className="mt-1">
            Kartu Pipil dan Pemasih ditandai Krama nonaktif. Peringatan perpanjangan dan
            perpanjangan Pemasih tidak berlaku.
          </p>
        </div>
      )}
      {kartuBermasa && ilikitaRelevan && (pemasihAkanHabis || pemasihTidakAktif) && (
        <div
          className={
            pemasihTidakAktif
              ? "rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
              : "rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-900"
          }
        >
          <p className="font-medium">
            Status {namaKartu}: {formatStatusIlikitaEfektif(krama.klasifikasi_kode, krama)}
            {hasMasaBerlakuTahun(krama.masa_berlaku_tahun) && (
              <>
                {" "}
                · Berlaku S/D {formatBerlakuSdKrama(krama) || "—"}
              </>
            )}
          </p>
          {pemasihAkanHabis && !pemasihTidakAktif && (
            <p className="mt-1">
              Masa berlaku akan habis dalam {PEMASIH_PERINGATAN_HARI} hari.
              {!isPemasih
                ? " Perpanjang manual setelah masa berlaku habis."
                : isAutoPerpanjangPemasihUntuk(krama, desa)
                  ? " Pemasih akan diperpanjang otomatis pada tanggal berlaku akhir sesuai pengaturan jenis ini."
                  : " Pemasih tidak diperpanjang otomatis untuk jenis ini."}
            </p>
          )}
          {pemasihTidakAktif && (
            <p className="mt-1">Lakukan perpanjangan untuk mengaktifkan kembali masa berlaku.</p>
          )}
        </div>
      )}
      {error && <p className="text-red-600 text-sm">{error}</p>}
      {krama && (
        <PemasihPerpanjangDialog
          kramaId={krama.id}
          nomorKartu={krama.nomor_kartu}
          kelompok={isPemasih ? "pemasih" : "mipil"}
          open={perpanjangOpen}
          onClose={() => setPerpanjangOpen(false)}
          onSuccess={load}
        />
      )}
      <KramaRingkasanCard krama={krama} />
      <KramaPrintPreviewView krama={krama} />
      <KramaPortalCard
        kramaId={krama.id}
        nomorKartu={krama.nomor_kartu}
        statusKrama={krama.status_krama}
      />
      {importFlash && (
        <p
          className={
            importFlash.kind === "ok"
              ? "text-sm rounded-lg px-4 py-1.5 border leading-snug text-copper-900 bg-copper-100 border-copper-300"
              : "text-sm rounded-lg px-4 py-1.5 border leading-snug text-red-600 bg-red-50 border-red-100"
          }
        >
          {importFlash.text}
        </p>
      )}
      {!kramaNonaktifTotal &&
        (krama.klasifikasi_kode === "MIPIL" ? (
          <AnggotaImportExportPanel
            kramaId={krama.id}
            nomorKartu={krama.nomor_kartu}
            canEdit={canEdit}
            onRefresh={async () => {
              load();
            }}
            onSaved={(msg) => {
              setImportFlash({ kind: "ok", text: msg });
              setTimeout(() => setImportFlash(null), 4000);
            }}
            onError={(msg) => {
              setImportFlash({ kind: "err", text: msg });
            }}
          />
        ) : (
          <PemasihAnggotaImportExportPanel
            kramaId={krama.id}
            nomorKartu={krama.nomor_kartu}
            canEdit={canEdit}
            onRefresh={async () => {
              load();
            }}
            onSaved={(msg) => {
              setImportFlash({ kind: "ok", text: msg });
              setTimeout(() => setImportFlash(null), 4000);
            }}
            onError={(msg) => {
              setImportFlash({ kind: "err", text: msg });
            }}
          />
        ))}
    </div>
  );
}
