import {
  isKramaNyada,
  parseBatasUmurNyada,
  resolveJenisSetelahLepasNyada,
  resolvePengarepTanggalLahir,
} from "../../lib/nyada-ketentuan";
import { KramaNonaktifDialog } from "./KramaNonaktifDialog";
import { PengarepMeninggalDialog } from "./PengarepMeninggalDialog";
import { KramaNyadaSuggestionDialog } from "./KramaNyadaSuggestionDialog";
import { NyadaManualDialog } from "./NyadaManualDialog";
import { hitungUmur } from "../../lib/utils";
import { AnggotaFormDialog } from "./AnggotaFormDialog";
import { KeluarPipilIntraDesaDialog } from "./KeluarPipilIntraDesaDialog";
import { ScanKkDialog } from "./ScanKkDialog";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import type { KramaWizardModel } from "./useKramaWizard";

/** Dialog-dialog form Krama: scan KK, anggota, nonaktif, pengarep meninggal, nyada, hapus anggota. */
export function KramaWizardDialogs({ m }: { m: KramaWizardModel }) {
  const {
    krama,
    jenisMipilId,
    alasanTidakAktif,
    tanggalTidakAktif,
    keteranganTidakAktif,
    nonaktifModalOpen,
    setNonaktifModalOpen,
    meninggalPending,
    setMeninggalPending,
    meninggalBusy,
    meninggalError,
    desa,
    nyadaDialogOpen,
    nyadaSuggestion,
    nyadaManualOpen,
    dialogMode,
    setDialogMode,
    editingKey,
    setEditingKey,
    scanKkOpen,
    setScanKkOpen,
    skpAnggotaId,
    setSkpAnggotaId,
    deleteAnggotaTarget,
    setDeleteAnggotaTarget,
    deleteAnggotaBusy,
    deleteAnggotaError,
    setDeleteAnggotaError,
    jenisMipil,
    scanKkAllowCamera,
    klasifikasi,
    isEdit,
    gelarLabel,
    kepalaFromDraft,
    penggantiPengarepCandidates,
    catatanDapukanMeninggal,
    pipilFamilyForDialog,
    deleteAnggotaMessage,
    pengarepKetentuan,
    isPengarepForm,
    tambahPengarepPertama,
    confirmNonaktif,
    applyNonaktif,
    handleGantiPengarepMeninggal,
    loadKrama,
    saveAnggotaAdd,
    saveAnggotaDraft,
    importAnggotaFromKk,
    saveAnggotaEdit,
    confirmDeleteAnggota,
    getDialogInitial,
    resolveNyadaChoice,
    resolveNyadaManual,
  } = m;
  return (
    <>
      <ScanKkDialog
        open={scanKkOpen}
        klasifikasi={klasifikasi}
        allowCamera={scanKkAllowCamera}
        onClose={() => setScanKkOpen(false)}
        onConfirm={importAnggotaFromKk}
      />

      <AnggotaFormDialog
        key={
          dialogMode !== null ? `${dialogMode}:${editingKey ?? "new"}` : "anggota-closed"
        }
        open={dialogMode !== null}
        formSessionKey={
          dialogMode === null ? null : `${dialogMode}:${editingKey ?? "new"}`
        }
        klasifikasi={klasifikasi}
        title={
          tambahPengarepPertama
            ? `Tambah ${gelarLabel}`
            : dialogMode === "add"
              ? "Tambah Anggota"
              : "Edit Anggota"
        }
        pengarepBaru={tambahPengarepPertama}
        initial={getDialogInitial()}
        isKepalaMember={
          dialogMode === "edit" &&
          isEdit &&
          Boolean(
            krama &&
              editingKey &&
              krama.anggota_aktif.find((a) => a.anggota_id === editingKey)?.penduduk_id ===
                krama.kepala.id
          )
        }
        isPengarepForm={isPengarepForm}
        pengarepKetentuan={pengarepKetentuan}
        jenisMipil={jenisMipil}
        jenisMipilId={jenisMipilId}
        pipilFamilyMembers={pipilFamilyForDialog}
        onSave={
          dialogMode === "add"
            ? isEdit
              ? saveAnggotaAdd
              : saveAnggotaDraft
            : isEdit
              ? saveAnggotaEdit
              : saveAnggotaDraft
        }
        onCancel={() => {
          setDialogMode(null);
          setEditingKey(null);
        }}
      />

      <KramaNonaktifDialog
        open={nonaktifModalOpen}
        initial={{
          alasanTidakAktif,
          tanggalTidakAktif,
          keteranganTidakAktif,
        }}
        onConfirm={confirmNonaktif}
        onCancel={() => setNonaktifModalOpen(false)}
      />

      <PengarepMeninggalDialog
        open={meninggalPending !== null}
        pengarepNama={krama?.kepala.nama_lengkap ?? ""}
        tanggalMeninggal={meninggalPending?.tanggalTidakAktif ?? ""}
        candidates={penggantiPengarepCandidates}
        isNyada={isKramaNyada(krama?.jenis_krama_mipil_id, desa)}
        alasanNyada={krama?.alasan_nyada}
        batasUmurNyada={parseBatasUmurNyada(desa?.jenis_umur_nyada)}
        jenisTanpaNyadaNama={
          jenisMipil.find((j) => j.id === resolveJenisSetelahLepasNyada(krama, desa))?.nama
        }
        catatan={catatanDapukanMeninggal}
        busy={meninggalBusy}
        error={meninggalError}
        onGanti={(v) => void handleGantiPengarepMeninggal(v)}
        onNonaktifkan={() => {
          if (meninggalPending) applyNonaktif(meninggalPending);
          setMeninggalPending(null);
        }}
        onCancel={() => setMeninggalPending(null)}
      />

      <KramaNyadaSuggestionDialog
        open={nyadaDialogOpen}
        suggestion={nyadaSuggestion}
        onApplyJenis={() => resolveNyadaChoice("apply")}
        onSaveWithoutChange={() => resolveNyadaChoice("skip")}
        onCancel={() => resolveNyadaChoice("cancel")}
      />

      <NyadaManualDialog
        open={nyadaManualOpen}
        jenisNyadaNama={jenisMipil.find((j) => j.id === jenisMipilId)?.nama ?? "Nyada"}
        umurPengarep={hitungUmur(
          resolvePengarepTanggalLahir({ isEdit, klasifikasi, krama, kepalaFromDraft })
        )}
        batasUmurNyada={parseBatasUmurNyada(desa?.jenis_umur_nyada)}
        onConfirm={(v) => resolveNyadaManual(v)}
        onCancel={() => resolveNyadaManual(null)}
      />

      {isEdit && krama && skpAnggotaId && (
        <KeluarPipilIntraDesaDialog
          open={Boolean(skpAnggotaId)}
          onClose={() => setSkpAnggotaId(null)}
          krama={krama}
          anggotaId={skpAnggotaId}
          onDone={() => void loadKrama()}
        />
      )}

      <ConfirmDialog
        open={deleteAnggotaTarget !== null}
        title="Hapus anggota keluarga?"
        message={deleteAnggotaMessage}
        error={deleteAnggotaError}
        busy={deleteAnggotaBusy}
        onConfirm={() => void confirmDeleteAnggota()}
        onCancel={() => {
          if (deleteAnggotaBusy) return;
          setDeleteAnggotaTarget(null);
          setDeleteAnggotaError("");
        }}
      />
    </>
  );
}
