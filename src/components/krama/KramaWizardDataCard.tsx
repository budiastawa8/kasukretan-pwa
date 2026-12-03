import { statusIlikitaEfektif } from "../../lib/status-ilikita";
import { PEMASIH_PERINGATAN_HARI } from "../../lib/pemasih-perhatian";
import { cn } from "../../lib/utils";
import { Card } from "../ui/Card";
import { KRAMA_FORM_SHELL } from "./krama-wizard-shared";
import { KramaWizardIdentitasFields } from "./KramaWizardIdentitasFields";
import { KramaWizardWilayahFields } from "./KramaWizardWilayahFields";
import type { KramaWizardModel } from "./useKramaWizard";

/** Kartu data krama: identitas & status, wilayah & kontak, serta catatan masa berlaku. */
export function KramaWizardDataCard({ m }: { m: KramaWizardModel }) {
  const {
    krama,
    nomorKartu,
    klasifikasi,
    isEdit,
    isPemasih,
    gelarLabel,
    cardTitle,
    nomorLabel,
    kramaNonaktifEfektif,
    ilikitaPerpanjanganRelevan,
    pemasihAkanHabisPreview,
    pemasihAutoPerpanjangPreview,
    perluPengarepDulu,
  } = m;

  return (
    <Card
      compact
      className={cn("print:shadow-none", KRAMA_FORM_SHELL, perluPengarepDulu && "opacity-60")}
    >
      <div className="flex flex-col gap-1.5 rounded-md border border-copper-200/80 bg-gradient-to-r from-copper-50/90 to-transparent px-2.5 py-1.5 mb-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3 sm:gap-y-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-copper-500 shrink-0">
            Kartu
          </span>
          <span className="text-sm font-semibold text-copper-900 truncate">{cardTitle}</span>
        </div>
        <span className="font-mono text-[11px] sm:text-xs text-copper-700 shrink-0">
          {nomorLabel}: {isEdit ? nomorKartu : "(otomatis)"}
        </span>
      </div>

      <fieldset
        disabled={perluPengarepDulu}
        title={perluPengarepDulu ? `Tambahkan ${gelarLabel} terlebih dahulu` : undefined}
        className="m-0 min-w-0 border-0 p-0 grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        <KramaWizardIdentitasFields m={m} />

        <KramaWizardWilayahFields m={m} />
      </fieldset>

      {kramaNonaktifEfektif && (
        <p className="text-xs text-copper-800 bg-copper-50 border border-copper-200 rounded px-2.5 py-1 mt-2 leading-snug">
          Status aktif krama <strong>Nonaktif</strong> — Status Pipil dan Status Pemasih ikut{" "}
          <strong>Tidak Aktif</strong> (total). Tidak ada peringatan perpanjangan atau perpanjangan
          otomatis.
        </p>
      )}
      {isPemasih && ilikitaPerpanjanganRelevan && pemasihAkanHabisPreview && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1 mt-2 leading-snug">
          Masa berlaku Pemasih akan habis dalam {PEMASIH_PERINGATAN_HARI} hari.
          {pemasihAutoPerpanjangPreview
            ? " Jenis ini diperpanjang otomatis pada tanggal berlaku akhir."
            : " Perpanjangan tidak otomatis untuk jenis ini — gunakan menu detail setelah masa habis."}
        </p>
      )}
      {isPemasih &&
        isEdit &&
        krama &&
        ilikitaPerpanjanganRelevan &&
        statusIlikitaEfektif(klasifikasi, krama) === "tidak_aktif" && (
          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded px-2.5 py-1 mt-2 leading-snug">
            Status Pemasih tidak aktif. Buka halaman detail kartu untuk melakukan perpanjangan.
          </p>
        )}
    </Card>
  );
}
