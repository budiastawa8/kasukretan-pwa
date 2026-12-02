import { ScanLine, UserPlus } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { AnggotaKeluargaTable } from "./AnggotaKeluargaTable";
import { KRAMA_FORM_SHELL } from "./krama-wizard-shared";
import type { KramaWizardModel } from "./useKramaWizard";

/** Kartu daftar anggota keluarga (tambah, scan KK, ubah, hapus) pada form Krama. */
export function KramaWizardAnggotaCard({ m }: { m: KramaWizardModel }) {
  const {
    krama,
    statusKrama,
    setScanKkOpen,
    anggotaNotice,
    setAnggotaNotice,
    anggotaNoticeWarning,
    setAnggotaNoticeWarning,
    setSkpAnggotaId,
    klasifikasi,
    isEdit,
    gelarLabel,
    tableRows,
    perluPengarepDulu,
    loadKrama,
    openAddAnggota,
    openEditAnggota,
    handleDeleteAnggota,
    kramaId,
  } = m;
  return (
    <Card compact className={KRAMA_FORM_SHELL}>
      <div className="flex flex-col gap-2 mb-1.5 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-sm font-semibold text-copper-950">Anggota Keluarga</h3>
        <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:shrink-0">
          <Button
            type="button"
            variant="secondary"
            icon={ScanLine}
            className="h-9 sm:h-8 px-2.5 text-xs justify-center"
            onClick={() => {
              setAnggotaNotice("");
              setAnggotaNoticeWarning(false);
              setScanKkOpen(true);
            }}
          >
            Scan KK
          </Button>
          <Button
            type="button"
            variant={perluPengarepDulu ? "primary" : "secondary"}
            icon={UserPlus}
            className="h-9 sm:h-8 px-2.5 text-xs justify-center"
            onClick={openAddAnggota}
          >
            {perluPengarepDulu ? gelarLabel : "Anggota"}
          </Button>
        </div>
      </div>
      {perluPengarepDulu && (
        <p className="text-[11px] rounded px-2 py-1 mb-1.5 border leading-snug text-amber-900 bg-amber-50 border-amber-200">
          Isi data {gelarLabel} terlebih dahulu (tombol «{gelarLabel}»). Anggota
          pertama otomatis menjadi {gelarLabel}; data kartu di bawah dapat diisi setelahnya.
        </p>
      )}
      {anggotaNotice && (
        <p
          className={cn(
            "text-[11px] rounded px-2 py-1 mb-1.5 border leading-snug",
            anggotaNoticeWarning
              ? "text-amber-900 bg-amber-50 border-amber-200"
              : "text-green-800 bg-green-50 border-green-100"
          )}
        >
          {anggotaNotice}
        </p>
      )}
      <AnggotaKeluargaTable
        klasifikasi={klasifikasi}
        rows={tableRows}
        canEdit
        draftMode={!isEdit}
        kramaId={kramaId}
        onEdit={openEditAnggota}
        onDelete={handleDeleteAnggota}
        onSkpAnggota={
          isEdit && klasifikasi === "MIPIL" && statusKrama === "aktif" && krama
            ? (key) => setSkpAnggotaId(key)
            : undefined
        }
        onRefresh={isEdit ? loadKrama : undefined}
      />
    </Card>
  );
}
