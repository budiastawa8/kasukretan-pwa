import { formatAlasanNyada, isKramaNyada } from "../../lib/nyada-ketentuan";
import { formatAlasanTidakAktif, KRAMA_STATUS_OPTIONS } from "../../lib/krama-status";
import { cn, formatTanggalLahir } from "../../lib/utils";
import {
  Input,
  Label,
  Select,
} from "../ui/Input";
import { CreatableCombobox } from "../ui/CreatableCombobox";
import { FormSection, FormHint } from "./krama-wizard-shared";
import type { KramaWizardModel } from "./useKramaWizard";

/** Bagian form Krama: wilayah (banjar/tempek/arahan), alamat, asal, dan kontak. */
export function KramaWizardWilayahFields({ m }: { m: KramaWizardModel }) {
  const {
    krama,
    banjarId,
    setBanjarId,
    tempekId,
    setTempekId,
    arahanId,
    setArahanId,
    jenisMipilId,
    setJenisMipilId,
    jenisKramaTamiuId,
    setJenisKramaTamiuId,
    jenisTamiuId,
    setJenisTamiuId,
    alamat,
    setAlamat,
    keterangan,
    setKeterangan,
    rtBtn,
    setRtBtn,
    rtBtnOptions,
    asalDesa,
    setAsalDesa,
    asalKec,
    setAsalKec,
    asalKab,
    setAsalKab,
    asalProv,
    setAsalProv,
    nomorKontak,
    setNomorKontak,
    statusKrama,
    alasanTidakAktif,
    tanggalTidakAktif,
    setNonaktifModalOpen,
    desa,
    banjar,
    tempek,
    arahan,
    jenisMipil,
    jenisKT,
    jenisT,
    isEdit,
    isPipil,
    isKramaTamiu,
    isTamiu,
    isPemasih,
    kodeDapukanKrama,
    pemasihKlasifikasiConfirmed,
    handleStatusAktifChange,
  } = m;
  return (
    <>
          <FormSection title="Wilayah & kontak" />
          <div>
            <Label>Banjar</Label>
            <Select value={banjarId} onChange={(e) => setBanjarId(e.target.value)} required>
              <option value="">Pilih banjar</option>
              {banjar.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.kode} — {b.nama}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Tempek</Label>
            <Select value={tempekId} onChange={(e) => setTempekId(e.target.value)} required>
              <option value="">Pilih tempek</option>
              {tempek.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nama}
                </option>
              ))}
            </Select>
          </div>
          {isPipil && (
            <div>
              <Label>Arahan (opsional)</Label>
              <Select value={arahanId} onChange={(e) => setArahanId(e.target.value)}>
                <option value="">—</option>
                {arahan.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nama}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {isPipil && (
            <div>
              <Label>Jenis Krama Mipil</Label>
              <Select value={jenisMipilId} onChange={(e) => setJenisMipilId(e.target.value)} required>
                <option value="">Pilih jenis</option>
                {jenisMipil.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nama} ({j.paturunan_persen}%)
                  </option>
                ))}
              </Select>
              {isEdit &&
                krama &&
                jenisMipilId === krama.jenis_krama_mipil_id &&
                isKramaNyada(krama.jenis_krama_mipil_id, desa) &&
                formatAlasanNyada(krama.alasan_nyada) && (
                  <FormHint>
                    Nyada: {formatAlasanNyada(krama.alasan_nyada)}
                    {krama.nyada_sejak ? ` · sejak ${formatTanggalLahir(krama.nyada_sejak)}` : ""}
                    {krama.keterangan_nyada ? ` · ${krama.keterangan_nyada}` : ""}
                  </FormHint>
                )}
              {isEdit && krama && jenisMipilId === krama.jenis_krama_mipil_id && kodeDapukanKrama && (
                <FormHint>
                  Dapukan
                  {krama.nyada_sejak ? ` sejak ${formatTanggalLahir(krama.nyada_sejak)}` : ""}
                  {" · otomatis Nyada saat tidak ada lagi Anak belum kawin"}
                  {krama.dapukan_batas
                    ? ` atau paling lambat ${formatTanggalLahir(krama.dapukan_batas)}`
                    : ""}
                </FormHint>
              )}
            </div>
          )}
          {pemasihKlasifikasiConfirmed && isKramaTamiu && (
            <div>
              <Label>Jenis Krama Tamiu</Label>
              <Select
                value={jenisKramaTamiuId}
                onChange={(e) => setJenisKramaTamiuId(e.target.value)}
                required
              >
                <option value="">Pilih jenis</option>
                {jenisKT.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nama}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {pemasihKlasifikasiConfirmed && isTamiu && (
            <div>
              <Label>Jenis Tamiu</Label>
              <Select value={jenisTamiuId} onChange={(e) => setJenisTamiuId(e.target.value)} required>
                <option value="">Pilih jenis</option>
                {jenisT.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nama}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {isPemasih && (
            <div>
              <Label title="Pilih dari daftar pemasih di banjar atau ketik baru">RT/BTN</Label>
              <CreatableCombobox
                value={rtBtn}
                onChange={setRtBtn}
                options={rtBtnOptions}
                placeholder={banjarId ? "Pilih atau ketik RT/BTN" : "Pilih banjar dulu"}
                required
                disabled={!banjarId}
              />
            </div>
          )}
          <div className={cn(isPemasih ? "sm:col-span-2" : "lg:col-span-2")}>
            <Label>{isKramaTamiu ? "Alamat sekarang" : "Alamat"}</Label>
            <Input value={alamat} onChange={(e) => setAlamat(e.target.value)} required />
          </div>
          {isPipil && (
            <div>
              <Label>Keterangan</Label>
              <Input value={keterangan} onChange={(e) => setKeterangan(e.target.value)} />
            </div>
          )}
          {isPemasih && (
            <>
              <div>
                <Label>Desa asal</Label>
                <Input value={asalDesa} onChange={(e) => setAsalDesa(e.target.value)} required />
              </div>
              <div>
                <Label>Kecamatan asal</Label>
                <Input value={asalKec} onChange={(e) => setAsalKec(e.target.value)} required />
              </div>
              <div>
                <Label>Kabupaten asal</Label>
                <Input value={asalKab} onChange={(e) => setAsalKab(e.target.value)} required />
              </div>
              {isTamiu && (
                <div>
                  <Label>Provinsi asal</Label>
                  <Input value={asalProv} onChange={(e) => setAsalProv(e.target.value)} required />
                </div>
              )}
            </>
          )}
          <div>
            <Label>Nomor kontak</Label>
            <Input
              type="tel"
              inputMode="tel"
              value={nomorKontak}
              onChange={(e) => setNomorKontak(e.target.value.replace(/[^\d+\-\s]/g, ""))}
              placeholder="08xxxxxxxxxx"
            />
          </div>
          <div>
            <Label>Status aktif</Label>
            <Select
              value={statusKrama}
              onChange={(e) =>
                handleStatusAktifChange(e.target.value as "aktif" | "nonaktif")
              }
            >
              {KRAMA_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
            {statusKrama === "nonaktif" && alasanTidakAktif && tanggalTidakAktif && (
              <FormHint>
                {formatAlasanTidakAktif(alasanTidakAktif)} · mulai{" "}
                {formatTanggalLahir(tanggalTidakAktif)}
                {" · "}
                <button
                  type="button"
                  className="underline hover:text-copper-900"
                  onClick={() => setNonaktifModalOpen(true)}
                >
                  Ubah
                </button>
              </FormHint>
            )}
          </div>
    </>
  );
}
