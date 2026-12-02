import { hasMasaBerlakuTahun } from "../../lib/masa-berlaku";
import { PEMASIH_PERINGATAN_HARI } from "../../lib/pemasih-perhatian";
import { DateInput } from "../ui/DateInput";
import { Label, Select } from "../ui/Input";
import { FieldReadonly, FormSection, FormHint } from "./krama-wizard-shared";
import type { KramaWizardModel } from "./useKramaWizard";

/** Bagian form Krama: identitas kepala, jenis, status, dan pratinjau masa berlaku. */
export function KramaWizardIdentitasFields({ m }: { m: KramaWizardModel }) {
  const {
    krama,
    tanggalPencatatan,
    setTanggalPencatatan,
    kepalaAnggotaKey,
    isEdit,
    isPipil,
    isKramaTamiu,
    isTamiu,
    isPemasih,
    usesTanggalPencatatan,
    gelarLabel,
    usesKepalaSelect,
    jenisNama,
    paturunan,
    tableRows,
    kepalaDisplay,
    pemasihKlasifikasiConfirmed,
    pemasihStatusPending,
    statusIlikitaLabel,
    ilikitaPerpanjanganRelevan,
    masaBerlakuTahunPreview,
    berlakuSdPreview,
    perluPengarepDulu,
    handleKepalaAnggotaChange,
  } = m;
  return (
    <>
          <FormSection title="Identitas & status" first />
          {usesKepalaSelect && (
            <div>
              <Label>Nama {gelarLabel}</Label>
              <Select
                value={kepalaAnggotaKey}
                onChange={(e) => void handleKepalaAnggotaChange(e.target.value)}
                required={tableRows.length > 0}
                disabled={!tableRows.length}
              >
                <option value="">
                  {tableRows.length ? "Pilih anggota" : "Tambahkan anggota terlebih dahulu"}
                </option>
                {tableRows.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.nama_lengkap}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {/* Readonly jenis hanya di md+ — di HP cukup Select di bawah (hindari duplikat) */}
          <FieldReadonly
            className="hidden md:block"
            label={
              isPipil
                ? "Jenis Krama Mipil"
                : !pemasihKlasifikasiConfirmed
                  ? "Jenis"
                  : isKramaTamiu
                    ? "Jenis Krama Tamiu"
                    : "Jenis Tamiu"
            }
            value={
              isEdit
                ? krama?.jenis_nama
                : !pemasihKlasifikasiConfirmed
                  ? "— isi agama pengajeg dulu —"
                  : jenisNama
            }
          />
          <FieldReadonly
            label={isPipil ? "Jenis kelamin (pengarep)" : "Jenis kelamin (pengajeg)"}
            value={kepalaDisplay?.jenis_kelamin}
          />
          {isPemasih && (
            <FieldReadonly
              label="Agama (pengajeg)"
              value={kepalaDisplay?.agama || "— isi lewat anggota —"}
            />
          )}
          {pemasihStatusPending ? (
            <p className="col-span-full rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-950">
              Agama pengajeg mengubah status menjadi{" "}
              <strong>{isKramaTamiu ? "Krama Tamiu" : "Tamiu"}</strong>. Pilih{" "}
              {isKramaTamiu ? "Jenis Krama Tamiu" : "Jenis Tamiu"}
              {isTamiu ? " dan Provinsi asal" : ""} lalu simpan data kartu.
            </p>
          ) : null}
          {usesTanggalPencatatan ? (
            <div>
              <Label>Tanggal pencatatan</Label>
              <DateInput
                value={tanggalPencatatan}
                onChange={setTanggalPencatatan}
                required
                disabled={perluPengarepDulu}
                className="!min-h-10 !py-2 md:!min-h-8 md:!py-1.5"
              />
              <FormHint>
                {isPipil
                  ? "Masa berlaku Pipil, cetakan kartu, dan data anggota."
                  : `Masa berlaku & peringatan ${PEMASIH_PERINGATAN_HARI} hari sebelum habis.`}
              </FormHint>
            </div>
          ) : null}
          {isPipil && paturunan != null && (
            <FieldReadonly label="% Paturunan" value={`${paturunan}%`} />
          )}
          <FieldReadonly
            label={isPipil ? "Status Pipil" : "Status Pemasih"}
            value={statusIlikitaLabel}
          />
          {usesTanggalPencatatan &&
            ilikitaPerpanjanganRelevan &&
            hasMasaBerlakuTahun(masaBerlakuTahunPreview) && (
            <FieldReadonly label="Berlaku S/D (pratinjau)" value={berlakuSdPreview || "—"} />
          )}

    </>
  );
}
