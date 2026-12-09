import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { serializeKramaFormSnapshot, type KramaFormSnapshotFields } from "../../lib/krama-form-snapshot";
import { useNavigate } from "react-router-dom";
import { useGuardedNavigate, useKramaFormGuard } from "../../context/KramaFormGuardContext";
import { useIsCompactClient, useIsPhoneClient } from "../../hooks/useClientFormFactor";
import {
  listBanjar,
  listTempek,
  listArahan,
  listJenisMipil,
  listJenisKramaTamiu,
  listJenisTamiu,
} from "../../lib/services/master";
import {
  getNyadaSuggestion,
  listJenisNyadaIds,
  isUmurMencapaiBatasNyada,
  parseBatasUmurNyada,
  resolvePengarepTanggalLahir,
  type NyadaSuggestion,
} from "../../lib/nyada-ketentuan";
import {
  isJenisBaluNglintik,
  isStatusPasangan,
  jenisDapukanKode,
  listJenisDapukanIds,
} from "../../lib/dapukan-ketentuan";
import { tentukanJenisDariStatusKawin } from "../../lib/jenis-cerai";
import { formatStatusKawin } from "../../lib/status-kawin";
import { getDesaAdat } from "../../lib/services/desa";
import { syncNyadaOtomatis, type NyadaManualInput } from "../../lib/services/nyada-otomatis";
import {
  addAnggota,
  createKrama,
  gantiPengarepMeninggal,
  getKramaDetail,
  releaseAnggotaManual,
  listRtBtnPemasih,
  setKramaKepala,
  updateAnggota,
  updateKrama,
} from "../../lib/services/krama";
import { tryKlasifikasiPemasihFromAgama, type KlasifikasiPemasih } from "../../lib/agama-tamiu";
import {
  kramaDetailPath,
  kramaListPath,
  type KramaAfterSaveFlash,
} from "../../lib/krama-routes";
import type {
  AnggotaDraft,
  Arahan,
  Banjar,
  DesaAdat,
  JenisKramaMipilRow,
  JenisKramaTamiuRow,
  JenisTamiuRow,
  KlasifikasiKode,
  KramaDetail,
  Tempek,
} from "../../lib/types";
import {
  gelarKepalaLabel,
  isKepalaPenduduk,
  isGelarKepalaStatus,
} from "../../lib/status-keluarga";
import {
  normalizeAlasanTidakAktif,
  normalizeKramaStatus,
  type AlasanTidakAktifKode,
} from "../../lib/krama-status";
import { type KramaNonaktifConfirmValues } from "./KramaNonaktifDialog";
import { type PengarepMeninggalCandidate } from "./PengarepMeninggalDialog";
import { formatBerlakuSdKrama } from "../../lib/masa-berlaku";
import { formatStatusIlikitaEfektif, isKramaNonaktifTotal } from "../../lib/status-ilikita";
import { isAutoPerpanjangPemasihUntuk } from "../../lib/ilikita-kebijakan";
import { isPemasihAkanHabis } from "../../lib/pemasih-perhatian";
import { today, uuid } from "../../lib/utils";
import { type AnggotaFormValues } from "./AnggotaFormDialog";
import { type AnggotaTableRow } from "./AnggotaKeluargaTable";
import type { AnggotaFromKk } from "../../lib/kk-scan/map-anggota";
import { DeleteAnggotaTarget, draftToKepalaPayload, PIPIL_ANGGOTA_PENDING_NOTICE, draftToTableRow, mergeAnggotaFormIntoRow } from "./krama-wizard-shared";

export type KramaWizardFormProps = {
  klasifikasi: KlasifikasiKode;
  title: string;
  kramaId?: string;
};

/**
 * Seluruh state, pemuatan data, dan aksi form Krama (Pipil / Pemasih). Tampilan dipecah
 * ke KramaWizardAnggotaCard, KramaWizardIdentitasFields, KramaWizardWilayahFields, dan
 * KramaWizardDialogs; KramaWizardForm merangkainya.
 */
export function useKramaWizard({
  klasifikasi: klasifikasiProp,
  title,
  kramaId,
}: KramaWizardFormProps) {
  const navigate = useGuardedNavigate();
  const navigateAfterSave = useNavigate();
  const { register, setSuppressUnsavedDialog } = useKramaFormGuard();
  const isPhone = useIsPhoneClient();
  /** Kamera scan KK hanya di HP/tablet; desktop pakai file lokal. */
  const scanKkAllowCamera = useIsCompactClient();
  const isPemasihEntry =
    klasifikasiProp === "KRAMA_TAMIU" || klasifikasiProp === "TAMIU";
  const [pemasihKode, setPemasihKode] = useState<KlasifikasiPemasih>(
    klasifikasiProp === "KRAMA_TAMIU" ? "KRAMA_TAMIU" : "TAMIU"
  );
  /** Pemasih: klasifikasi efektif mengikuti agama pengajeg. */
  const klasifikasi: KlasifikasiKode = isPemasihEntry ? pemasihKode : klasifikasiProp;
  const basePath = kramaListPath(klasifikasiProp);
  const isEdit = Boolean(kramaId);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEdit);
  const [krama, setKrama] = useState<KramaDetail | null>(null);
  const [nomorKartu, setNomorKartu] = useState("");

  const isPipil = klasifikasi === "MIPIL";
  const isKramaTamiu = klasifikasi === "KRAMA_TAMIU";
  const isTamiu = klasifikasi === "TAMIU";
  const isPemasih = isKramaTamiu || isTamiu;
  const usesTanggalPencatatan = isPipil || isPemasih;
  const gelarLabel = gelarKepalaLabel(klasifikasi);

  const [banjarId, setBanjarId] = useState("");
  const [banjarKode, setBanjarKode] = useState("");
  const [tempekId, setTempekId] = useState("");
  const [arahanId, setArahanId] = useState("");
  const [jenisMipilId, setJenisMipilId] = useState("");
  const [jenisSebelumCeraiId, setJenisSebelumCeraiId] = useState<string | null>(null);
  const [jenisKramaTamiuId, setJenisKramaTamiuId] = useState("");
  const [jenisTamiuId, setJenisTamiuId] = useState("");
  const [alamat, setAlamat] = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [rtBtn, setRtBtn] = useState("");
  const [rtBtnOptions, setRtBtnOptions] = useState<string[]>([]);
  const [asalDesa, setAsalDesa] = useState("");
  const [asalKec, setAsalKec] = useState("");
  const [asalKab, setAsalKab] = useState("");
  const [asalProv, setAsalProv] = useState("");
  const [nomorKontak, setNomorKontak] = useState("");
  const [statusKrama, setStatusKrama] = useState<"aktif" | "nonaktif">("aktif");
  const [alasanTidakAktif, setAlasanTidakAktif] = useState<AlasanTidakAktifKode | "">("");
  const [tanggalTidakAktif, setTanggalTidakAktif] = useState("");
  const [keteranganTidakAktif, setKeteranganTidakAktif] = useState("");
  const [tanggalPencatatan, setTanggalPencatatan] = useState(today);
  const [nonaktifModalOpen, setNonaktifModalOpen] = useState(false);
  const [meninggalPending, setMeninggalPending] = useState<KramaNonaktifConfirmValues | null>(
    null
  );
  const [meninggalBusy, setMeninggalBusy] = useState(false);
  const [meninggalError, setMeninggalError] = useState("");
  const [desa, setDesa] = useState<DesaAdat | null>(null);
  const [nyadaDialogOpen, setNyadaDialogOpen] = useState(false);
  const [nyadaSuggestion, setNyadaSuggestion] = useState<NyadaSuggestion | null>(null);
  const nyadaChoiceRef = useRef<((choice: "apply" | "skip" | "cancel") => void) | null>(null);
  const [nyadaManualOpen, setNyadaManualOpen] = useState(false);
  const nyadaManualRef = useRef<((values: NyadaManualInput | null) => void) | null>(null);

  const [anggotaDraft, setAnggotaDraft] = useState<AnggotaDraft[]>([]);
  /** clientId (baru) atau anggota_id (edit) — Pipil & Pemasih */
  const [kepalaAnggotaKey, setKepalaAnggotaKey] = useState("");
  const [dialogMode, setDialogMode] = useState<"add" | "edit" | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [scanKkOpen, setScanKkOpen] = useState(false);
  const [anggotaNotice, setAnggotaNotice] = useState("");
  const [anggotaNoticeWarning, setAnggotaNoticeWarning] = useState(false);
  /** Edit Pipil: perubahan anggota menunggu simpan kartu keseluruhan */
  const [anggotaEdits, setAnggotaEdits] = useState<Record<string, AnggotaFormValues>>({});
  const [anggotaPendingAdd, setAnggotaPendingAdd] = useState<AnggotaDraft[]>([]);
  const [initialKepalaAnggotaKey, setInitialKepalaAnggotaKey] = useState("");
  const [skpAnggotaId, setSkpAnggotaId] = useState<string | null>(null);
  const [deleteAnggotaTarget, setDeleteAnggotaTarget] = useState<DeleteAnggotaTarget | null>(
    null
  );
  const [deleteAnggotaBusy, setDeleteAnggotaBusy] = useState(false);
  const [deleteAnggotaError, setDeleteAnggotaError] = useState("");
  const [banjar, setBanjar] = useState<Banjar[]>([]);
  const [tempek, setTempek] = useState<Tempek[]>([]);
  const [arahan, setArahan] = useState<Arahan[]>([]);
  const [jenisMipil, setJenisMipil] = useState<JenisKramaMipilRow[]>([]);
  const [jenisKT, setJenisKT] = useState<JenisKramaTamiuRow[]>([]);
  const [jenisT, setJenisT] = useState<JenisTamiuRow[]>([]);

  const usesKepalaSelect = isPipil || isPemasih;

  const kepalaFromDraft = useMemo(() => {
    if (usesKepalaSelect) {
      return kepalaAnggotaKey
        ? anggotaDraft.find((a) => a.clientId === kepalaAnggotaKey)
        : undefined;
    }
    return anggotaDraft.find((a) => isGelarKepalaStatus(a.status_keluarga, klasifikasi));
  }, [anggotaDraft, usesKepalaSelect, kepalaAnggotaKey]);

  const jenisNama = useMemo(() => {
    if (isPipil) return jenisMipil.find((j) => j.id === jenisMipilId)?.nama;
    if (isKramaTamiu) return jenisKT.find((j) => j.id === jenisKramaTamiuId)?.nama;
    return jenisT.find((j) => j.id === jenisTamiuId)?.nama;
  }, [isPipil, isKramaTamiu, jenisMipil, jenisMipilId, jenisKT, jenisKramaTamiuId, jenisT, jenisTamiuId]);

  const paturunan = jenisMipil.find((j) => j.id === jenisMipilId)?.paturunan_persen;

  const [formBaseline, setFormBaseline] = useState<string | null>(null);

  const formFields: KramaFormSnapshotFields = useMemo(
    () => ({
      banjarId,
      tempekId,
      arahanId,
      jenisMipilId,
      jenisKramaTamiuId,
      jenisTamiuId,
      alamat,
      keterangan,
      rtBtn,
      asalDesa,
      asalKec,
      asalKab,
      asalProv,
      nomorKontak,
      statusKrama,
      alasanTidakAktif,
      tanggalTidakAktif,
      keteranganTidakAktif,
      tanggalPencatatan: usesTanggalPencatatan ? tanggalPencatatan : "",
    }),
    [
      banjarId,
      tempekId,
      arahanId,
      jenisMipilId,
      jenisKramaTamiuId,
      jenisTamiuId,
      alamat,
      keterangan,
      rtBtn,
      asalDesa,
      asalKec,
      asalKab,
      asalProv,
      nomorKontak,
      statusKrama,
      alasanTidakAktif,
      tanggalTidakAktif,
      keteranganTidakAktif,
      usesTanggalPencatatan,
      tanggalPencatatan,
    ]
  );

  function handleStatusAktifChange(next: "aktif" | "nonaktif") {
    if (next === "aktif") {
      setStatusKrama("aktif");
      setAlasanTidakAktif("");
      setTanggalTidakAktif("");
      setKeteranganTidakAktif("");
      return;
    }
    setNonaktifModalOpen(true);
  }

  function confirmNonaktif(values: KramaNonaktifConfirmValues) {
    if (values.alasanTidakAktif === "meninggal" && isPipil && isEdit && krama && kramaId) {
      setNonaktifModalOpen(false);
      setMeninggalError("");
      setMeninggalPending(values);
      return;
    }
    applyNonaktif(values);
  }

  function applyNonaktif(values: KramaNonaktifConfirmValues) {
    setStatusKrama("nonaktif");
    setAlasanTidakAktif(values.alasanTidakAktif);
    setTanggalTidakAktif(values.tanggalTidakAktif);
    setKeteranganTidakAktif(values.keteranganTidakAktif);
    setNonaktifModalOpen(false);
  }

  const deferMipilAnggotaSave = isPipil && isEdit;
  const hasPendingMipilAnggota =
    deferMipilAnggotaSave &&
    (Object.keys(anggotaEdits).length > 0 || anggotaPendingAdd.length > 0);
  const hasPendingNewPipilAnggota = isPipil && !isEdit && anggotaDraft.length > 0;

  const formSnapshot = useMemo(
    () =>
      serializeKramaFormSnapshot(formFields, {
        isEdit,
        anggotaDraft,
        mipilAnggotaPending: deferMipilAnggotaSave
          ? {
              edits: anggotaEdits,
              adds: anggotaPendingAdd,
              kepalaAnggotaKey,
            }
          : undefined,
      }),
    [
      formFields,
      isEdit,
      anggotaDraft,
      deferMipilAnggotaSave,
      anggotaEdits,
      anggotaPendingAdd,
      kepalaAnggotaKey,
    ]
  );

  const isFormDirty =
    !loadingData && formBaseline !== null && formSnapshot !== formBaseline;

  const showPipilAnggotaPendingBanner =
    isPipil && (hasPendingMipilAnggota || hasPendingNewPipilAnggota);

  const kodeDapukanKrama = jenisDapukanKode(krama?.jenis_krama_mipil_id, desa);
  const pengarepHanyaPasangan =
    !!kodeDapukanKrama || isJenisBaluNglintik(krama?.jenis_krama_mipil_id, desa);

  const penggantiPengarepCandidates = useMemo<PengarepMeninggalCandidate[]>(() => {
    if (!krama) return [];
    return krama.anggota_aktif
      .filter((a) => !isKepalaPenduduk(a.penduduk_id, krama.kepala.id))
      .filter((a) => !pengarepHanyaPasangan || isStatusPasangan(a.status_keluarga))
      .map((a) => ({
        anggota_id: a.anggota_id,
        nama_lengkap: a.nama_lengkap,
        status_keluarga: a.status_keluarga ?? "",
        tanggal_lahir: a.tanggal_lahir,
      }));
  }, [krama, pengarepHanyaPasangan]);

  const catatanDapukanMeninggal = useMemo(() => {
    if (!pengarepHanyaPasangan) return undefined;
    if (kodeDapukanKrama === "dapukan") {
      const dapukanNama = jenisMipil.find((j) => j.id === desa?.jenis_dapukan_mipil_id)?.nama;
      const batas = parseBatasUmurNyada(desa?.batas_umur_dapukan);
      return `Krama Dapukan: istri/suami melanjutkan sebagai ${dapukanNama ?? "Krama Dapukan"}${
        batas != null ? `, atau langsung Nyada bila sudah berumur ${batas} tahun` : ""
      }. Anak tidak menggantikan Pengarep.`;
    }
    return "Pengarep Balu Nglintik tidak digantikan anak. Bila tidak ada istri/suami, kartu dinonaktifkan.";
  }, [pengarepHanyaPasangan, kodeDapukanKrama, jenisMipil, desa]);

  async function handleGantiPengarepMeninggal(values: {
    penggantiAnggotaId: string;
    pertahankanNyada: boolean;
  }) {
    if (!kramaId || !meninggalPending) return;
    if (isFormDirty) {
      setMeninggalError(
        "Ada perubahan kartu yang belum disimpan. Simpan atau batalkan perubahan tersebut terlebih dahulu."
      );
      return;
    }
    setMeninggalBusy(true);
    setMeninggalError("");
    try {
      await gantiPengarepMeninggal({
        kramaId,
        penggantiAnggotaId: values.penggantiAnggotaId,
        tanggalMeninggal: meninggalPending.tanggalTidakAktif,
        pertahankanNyada: values.pertahankanNyada,
      });
      const pengganti = penggantiPengarepCandidates.find(
        (c) => c.anggota_id === values.penggantiAnggotaId
      );
      setMeninggalPending(null);
      setLoadingData(true);
      try {
        await loadKrama();
      } finally {
        setLoadingData(false);
      }
      setAnggotaNotice(
        `Pengarep diganti oleh ${pengganti?.nama_lengkap ?? "anggota terpilih"}. Pengarep sebelumnya tercatat meninggal.`
      );
      setAnggotaNoticeWarning(false);
    } catch (e) {
      setMeninggalError(String(e));
    } finally {
      setMeninggalBusy(false);
    }
  }

  const wasLoadingRef = useRef(true);

  useEffect(() => {
    if (loadingData) {
      wasLoadingRef.current = true;
      setFormBaseline(null);
      return;
    }
    if (wasLoadingRef.current) {
      wasLoadingRef.current = false;
      setFormBaseline(formSnapshot);
    }
  }, [loadingData, formSnapshot]);

  useEffect(() => {
    listBanjar().then(setBanjar);
    if (isPipil) {
      listJenisMipil().then(setJenisMipil);
      getDesaAdat().then(setDesa);
    }
    if (isPemasihEntry) {
      listJenisKramaTamiu().then(setJenisKT);
      listJenisTamiu().then(setJenisT);
    }
  }, [isPipil, isPemasihEntry]);

  function applyPemasihKodeFromAgama(agama?: string | null) {
    if (!isPemasihEntry) return;
    const next = tryKlasifikasiPemasihFromAgama(agama);
    if (!next) return;
    setPemasihKode((prev) => {
      if (prev === next) return prev;
      if (next === "KRAMA_TAMIU") setJenisTamiuId("");
      else setJenisKramaTamiuId("");
      return next;
    });
  }

  useEffect(() => {
    if (banjarId) {
      listTempek(banjarId).then(setTempek);
      const b = banjar.find((x) => x.id === banjarId);
      if (b) setBanjarKode(b.kode);
    } else setTempek([]);
    if (!isPipil) setArahanId("");
  }, [banjarId, banjar, isPipil]);

  useEffect(() => {
    if (isPipil && tempekId) listArahan(tempekId).then(setArahan);
    else setArahan([]);
  }, [tempekId, isPipil]);

  useEffect(() => {
    if (!isPemasih) {
      setRtBtnOptions([]);
      return;
    }
    void listRtBtnPemasih({ banjarId: banjarId || undefined, statusKrama: "aktif" }).then(
      setRtBtnOptions
    );
  }, [isPemasih, banjarId]);

  async function loadKrama() {
    if (!kramaId) return;
    const k = await getKramaDetail(kramaId);
    if (!k) throw new Error("Krama tidak ditemukan");
    if (isPemasihEntry) {
      if (k.klasifikasi_kode !== "KRAMA_TAMIU" && k.klasifikasi_kode !== "TAMIU") {
        throw new Error("Jenis krama tidak sesuai");
      }
      setPemasihKode(k.klasifikasi_kode);
    } else if (k.klasifikasi_kode !== klasifikasiProp) {
      throw new Error("Jenis krama tidak sesuai");
    }
    setKrama(k);
    setNomorKartu(k.nomor_kartu);
    setBanjarId(k.banjar_id);
    setBanjarKode(k.banjar_kode);
    setTempekId(k.tempek_id ?? "");
    setArahanId(k.arahan_id ?? "");
    setJenisMipilId(k.jenis_krama_mipil_id ?? "");
    setJenisSebelumCeraiId(k.jenis_sebelum_cerai_id ?? null);
    setJenisKramaTamiuId(k.jenis_krama_tamiu_id ?? "");
    setJenisTamiuId(k.jenis_tamiu_id ?? "");
    setAlamat(k.alamat ?? "");
    setKeterangan(k.keterangan ?? "");
    setRtBtn(k.rt_btn ?? "");
    setAsalDesa(k.asal_desa_adat ?? "");
    setAsalKec(k.asal_kecamatan ?? "");
    setAsalKab(k.asal_kabupaten ?? "");
    setAsalProv(k.asal_provinsi ?? "");
    setNomorKontak(k.nomor_kontak ?? "");
    setStatusKrama(normalizeKramaStatus(k.status_krama));
    setAlasanTidakAktif(normalizeAlasanTidakAktif(k.alasan_tidak_aktif) ?? "");
    setTanggalTidakAktif(k.tanggal_tidak_aktif?.slice(0, 10) ?? "");
    setKeteranganTidakAktif(k.keterangan_tidak_aktif ?? "");
    if (
      k.klasifikasi_kode === "MIPIL" ||
      k.klasifikasi_kode === "KRAMA_TAMIU" ||
      k.klasifikasi_kode === "TAMIU"
    ) {
      setTanggalPencatatan(k.tanggal_terdaftar?.slice(0, 10) || today());
    }
    if (
      k.klasifikasi_kode === "MIPIL" ||
      k.klasifikasi_kode === "KRAMA_TAMIU" ||
      k.klasifikasi_kode === "TAMIU"
    ) {
      const kepalaAnggota = k.anggota_aktif.find((a) =>
        isKepalaPenduduk(a.penduduk_id, k.kepala.id)
      );
      const kepalaKey = kepalaAnggota?.anggota_id ?? "";
      setKepalaAnggotaKey(kepalaKey);
      setInitialKepalaAnggotaKey(kepalaKey);
    }
    if (k.klasifikasi_kode === "MIPIL") {
      setAnggotaEdits({});
      setAnggotaPendingAdd([]);
    }
  }

  useEffect(() => {
    if (!kramaId) return;
    setLoadingData(true);
    loadKrama()
      .catch((e) => setError(String(e)))
      .finally(() => setLoadingData(false));
  }, [kramaId, klasifikasi]);

  const tableRows: AnggotaTableRow[] = isEdit
    ? deferMipilAnggotaSave
      ? [
          ...(krama?.anggota_aktif.map((a) => {
            const row: AnggotaTableRow = {
              key: a.anggota_id,
              nama_lengkap: a.nama_lengkap,
              jenis_kelamin: a.jenis_kelamin,
              status_keluarga: a.status_keluarga,
              status_kawin: a.status_kawin,
              tempat_lahir: a.tempat_lahir,
              tanggal_lahir: a.tanggal_lahir,
              pekerjaan: a.pekerjaan,
              nik_atau_nika: a.nik_atau_nika?.trim() || a.nik_kependudukan?.trim() || undefined,
              nika: a.nika,
              nrkt: a.nrkt,
              nrt: a.nrt,
              isKepala: usesKepalaSelect && isKepalaPenduduk(a.penduduk_id, krama!.kepala.id),
            };
            const edit = anggotaEdits[a.anggota_id];
            return edit ? mergeAnggotaFormIntoRow(row, edit) : row;
          }) ?? []),
          ...anggotaPendingAdd.map((a) =>
            draftToTableRow(a, usesKepalaSelect && a.clientId === kepalaAnggotaKey)
          ),
        ]
      : (krama?.anggota_aktif.map((a) => ({
          key: a.anggota_id,
          nama_lengkap: a.nama_lengkap,
          jenis_kelamin: a.jenis_kelamin,
          status_keluarga: a.status_keluarga,
          status_kawin: a.status_kawin,
          tempat_lahir: a.tempat_lahir,
          tanggal_lahir: a.tanggal_lahir,
          pekerjaan: a.pekerjaan,
          nik_atau_nika: a.nik_atau_nika?.trim() || a.nik_kependudukan?.trim() || undefined,
          nika: a.nika,
          nrkt: a.nrkt,
          nrt: a.nrt,
          isKepala: usesKepalaSelect && isKepalaPenduduk(a.penduduk_id, krama!.kepala.id),
        })) ?? [])
    : anggotaDraft.map((a) =>
        draftToTableRow(a, usesKepalaSelect && a.clientId === kepalaAnggotaKey)
      );

  const pipilFamilyForDialog = useMemo(() => {
    if (!isPipil || dialogMode === null) return [];
    const excludeKey = dialogMode === "edit" ? editingKey : null;
    return tableRows
      .filter((r) => r.key !== excludeKey)
      .map((r) => ({
        nama_lengkap: r.nama_lengkap,
        status_keluarga: r.status_keluarga,
      }));
  }, [isPipil, dialogMode, editingKey, tableRows]);

  const kepalaDisplay = useMemo(() => {
    if (usesKepalaSelect) {
      if (isEdit && krama) {
        const fromTable = tableRows.find((r) => r.key === kepalaAnggotaKey);
        if (fromTable) {
          const dbAnggota = krama.anggota_aktif.find((a) => a.anggota_id === fromTable.key);
          return {
            nama_lengkap: fromTable.nama_lengkap,
            jenis_kelamin: fromTable.jenis_kelamin,
            agama: dbAnggota?.agama ?? krama.kepala.agama,
          };
        }
        return {
          nama_lengkap: krama.kepala.nama_lengkap,
          jenis_kelamin: krama.kepala.jenis_kelamin,
          agama: krama.kepala.agama,
        };
      }
      if (kepalaFromDraft) {
        return {
          nama_lengkap: kepalaFromDraft.nama_lengkap,
          jenis_kelamin: kepalaFromDraft.jenis_kelamin,
          agama: kepalaFromDraft.agama,
        };
      }
      return null;
    }
    if (isEdit && krama?.kepala) {
      return {
        nama_lengkap: krama.kepala.nama_lengkap,
        jenis_kelamin: krama.kepala.jenis_kelamin,
        agama: krama.kepala.agama,
      };
    }
    if (kepalaFromDraft) {
      return {
        nama_lengkap: kepalaFromDraft.nama_lengkap,
        jenis_kelamin: kepalaFromDraft.jenis_kelamin,
        agama: kepalaFromDraft.agama,
      };
    }
    return null;
  }, [usesKepalaSelect, isEdit, krama, kepalaAnggotaKey, kepalaFromDraft, tableRows]);

  useEffect(() => {
    applyPemasihKodeFromAgama(kepalaDisplay?.agama);
  }, [kepalaDisplay?.agama, isPemasihEntry]);

  /** Baru: KT vs Tamiu baru pasti setelah agama pengajeg diisi. */
  const pemasihKlasifikasiConfirmed =
    !isPemasihEntry || tryKlasifikasiPemasihFromAgama(kepalaDisplay?.agama) != null;

  const cardTitle = isPipil
    ? "PIPIL KULAWARGA KRAMA DESA ADAT"
    : !pemasihKlasifikasiConfirmed
      ? "PEMASIH"
      : isKramaTamiu
        ? "PEMASIH KRAMA TAMIU"
        : "PEMASIH TAMIU";

  const pemasihStatusPending =
    isPemasihEntry &&
    isEdit &&
    krama &&
    (krama.klasifikasi_kode === "KRAMA_TAMIU" || krama.klasifikasi_kode === "TAMIU") &&
    krama.klasifikasi_kode !== pemasihKode;

  function notifyAnggotaPendingMipil() {
    setAnggotaNotice(PIPIL_ANGGOTA_PENDING_NOTICE);
    setAnggotaNoticeWarning(true);
  }

  async function handleKepalaAnggotaChange(anggotaKey: string) {
    if (!anggotaKey) {
      setKepalaAnggotaKey("");
      return;
    }
    setKepalaAnggotaKey(anggotaKey);
    if (isEdit && kramaId && !deferMipilAnggotaSave) {
      try {
        await setKramaKepala(kramaId, anggotaKey);
        await loadKrama();
      } catch (e) {
        setError(String(e));
      }
    }
  }

  function openAddAnggota() {
    setAnggotaNotice("");
    setAnggotaNoticeWarning(false);
    setEditingKey(null);
    setDialogMode("add");
  }

  function openEditAnggota(key: string) {
    setAnggotaNotice("");
    setAnggotaNoticeWarning(false);
    setEditingKey(key);
    setDialogMode("edit");
  }

  async function saveAnggotaAdd(values: AnggotaFormValues) {
    if (!isEdit || !kramaId) {
      saveAnggotaDraft(values);
      return;
    }
    if (deferMipilAnggotaSave) {
      const clientId = uuid();
      const statusAwal =
        isGelarKepalaStatus(values.status_keluarga, klasifikasi) && isPipil
          ? "Istri"
          : values.status_keluarga;
      setAnggotaPendingAdd((prev) => [...prev, { ...values, clientId, status_keluarga: statusAwal }]);
      if (usesKepalaSelect && !kepalaAnggotaKey) {
        setKepalaAnggotaKey(clientId);
      }
      notifyAnggotaPendingMipil();
      setDialogMode(null);
      setEditingKey(null);
      return;
    }
    try {
      const statusAwal =
        isGelarKepalaStatus(values.status_keluarga, klasifikasi) && isPipil
          ? "Istri"
          : values.status_keluarga;
      await addAnggota({
        kramaId,
        statusKeluarga: statusAwal,
        penduduk: {
          nama_lengkap: values.nama_lengkap,
          jenis_kelamin: values.jenis_kelamin,
          tempat_lahir: values.tempat_lahir,
          tanggal_lahir: values.tanggal_lahir,
          status_kawin: values.status_kawin,
          pekerjaan: values.pekerjaan,
          nama_ibu: values.nama_ibu,
          nama_ayah: values.nama_ayah,
          nik_atau_nika: values.nik_atau_nika,
          agama: values.agama,
          foto_url: values.foto_url,
        },
      });
      await loadKrama();
      setAnggotaNotice("Anggota baru berhasil ditambahkan.");
      setAnggotaNoticeWarning(false);
      setDialogMode(null);
      setEditingKey(null);
    } catch (e) {
      setError(String(e));
      throw e;
    }
  }

  function saveAnggotaDraft(values: AnggotaFormValues) {
    if (dialogMode === "add") {
      const clientId = uuid();
      const list = [...anggotaDraft, { ...values, clientId }];
      const becomesKepala = usesKepalaSelect && !kepalaAnggotaKey;
      if (becomesKepala) {
        setKepalaAnggotaKey(clientId);
      }
      setAnggotaDraft(list);
      if (becomesKepala || (usesKepalaSelect && kepalaAnggotaKey === clientId)) {
        applyPemasihKodeFromAgama(values.agama);
      }
      notifyAnggotaPendingMipil();
    } else if (editingKey) {
      setAnggotaDraft((prev) => {
        const list = prev.map((a) =>
          a.clientId === editingKey ? { ...a, ...values, clientId: editingKey } : a
        );
        return list;
      });
      if (usesKepalaSelect && editingKey === kepalaAnggotaKey) {
        applyPemasihKodeFromAgama(values.agama);
      }
      notifyAnggotaPendingMipil();
    }
    setDialogMode(null);
    setEditingKey(null);
  }

  async function importAnggotaFromKk(members: AnggotaFromKk[]) {
    if (members.length === 0) return;

    if (!isEdit) {
      /** Baris pertama tabel KK = calon Pengarep/Pengajeg (bisa diganti sebelum simpan). */
      let firstId = "";
      const additions: AnggotaDraft[] = members.map((m, i) => {
        const clientId = uuid();
        if (i === 0) firstId = clientId;
        return { ...m, clientId };
      });
      setAnggotaDraft((prev) => [...prev, ...additions]);
      if (usesKepalaSelect && firstId) setKepalaAnggotaKey(firstId);
      setAnggotaNotice(
        `${members.length} anggota dari tabel KK ditambahkan. Baris pertama dijadikan calon ${gelarLabel} — periksa lalu simpan kartu.`
      );
      setAnggotaNoticeWarning(true);
      return;
    }

    if (!kramaId) throw new Error("Data krama tidak lengkap.");

    if (deferMipilAnggotaSave) {
      let firstId = "";
      const additions: AnggotaDraft[] = members.map((m, i) => {
        const clientId = uuid();
        if (i === 0) firstId = clientId;
        const statusAwal =
          isGelarKepalaStatus(m.status_keluarga, klasifikasi) && isPipil
            ? "Istri"
            : m.status_keluarga;
        return { ...m, clientId, status_keluarga: statusAwal };
      });
      setAnggotaPendingAdd((prev) => [...prev, ...additions]);
      if (usesKepalaSelect && firstId && !kepalaAnggotaKey) setKepalaAnggotaKey(firstId);
      notifyAnggotaPendingMipil();
      setAnggotaNotice(
        `${members.length} anggota dari tabel KK menunggu penyimpanan. Periksa calon ${gelarLabel} bila perlu.`
      );
      setAnggotaNoticeWarning(true);
      return;
    }

    let firstNewId: string | null = null;
    for (const m of members) {
      const statusAwal =
        isGelarKepalaStatus(m.status_keluarga, klasifikasi) && isPipil
          ? "Istri"
          : m.status_keluarga;
      const id = await addAnggota({
        kramaId,
        statusKeluarga: statusAwal,
        penduduk: {
          nama_lengkap: m.nama_lengkap,
          jenis_kelamin: m.jenis_kelamin,
          tempat_lahir: m.tempat_lahir,
          tanggal_lahir: m.tanggal_lahir,
          status_kawin: m.status_kawin,
          pekerjaan: m.pekerjaan,
          nama_ibu: m.nama_ibu,
          nama_ayah: m.nama_ayah,
          nik_atau_nika: m.nik_atau_nika,
          agama: m.agama,
        },
      });
      if (!firstNewId) firstNewId = id;
    }
    if (usesKepalaSelect && firstNewId && !kepalaAnggotaKey) {
      await setKramaKepala(kramaId, firstNewId);
    }
    await loadKrama();
    setAnggotaNotice(
      `${members.length} anggota dari tabel KK berhasil ditambahkan.` +
        (usesKepalaSelect && firstNewId && !kepalaAnggotaKey
          ? ` Baris pertama dijadikan calon ${gelarLabel}.`
          : "")
    );
    setAnggotaNoticeWarning(false);
  }

  async function saveAnggotaEdit(values: AnggotaFormValues) {
    if (!kramaId || !editingKey || !krama) {
      throw new Error("Data krama tidak lengkap. Muat ulang halaman lalu coba lagi.");
    }
    if (deferMipilAnggotaSave) {
      const pending = anggotaPendingAdd.find((a) => a.clientId === editingKey);
      if (pending) {
        setAnggotaPendingAdd((prev) =>
          prev.map((a) => (a.clientId === editingKey ? { ...a, ...values, clientId: editingKey } : a))
        );
      } else {
        setAnggotaEdits((prev) => ({ ...prev, [editingKey]: values }));
      }
      notifyAnggotaPendingMipil();
      setDialogMode(null);
      setEditingKey(null);
      return;
    }
    try {
      const editingAnggota = krama.anggota_aktif.find((a) => a.anggota_id === editingKey);
      const isKepalaMember = Boolean(
        editingAnggota && isKepalaPenduduk(editingAnggota.penduduk_id, krama.kepala.id)
      );
      await updateAnggota({
        kramaId,
        anggotaId: editingKey,
        statusKeluarga: isKepalaMember ? undefined : values.status_keluarga,
        penduduk: {
          nama_lengkap: values.nama_lengkap,
          jenis_kelamin: values.jenis_kelamin,
          tempat_lahir: values.tempat_lahir,
          tanggal_lahir: values.tanggal_lahir,
          status_kawin: values.status_kawin,
          pekerjaan: values.pekerjaan,
          nama_ibu: values.nama_ibu,
          nama_ayah: values.nama_ayah,
          nik_atau_nika: values.nik_atau_nika,
          agama: values.agama,
          foto_url: values.foto_url,
        },
      });
      await loadKrama();
      setAnggotaNotice("Perubahan anggota berhasil disimpan.");
      setAnggotaNoticeWarning(false);
      setDialogMode(null);
      setEditingKey(null);
    } catch (e) {
      setError(String(e));
      throw e;
    }
  }

  async function flushPendingMipilAnggota(): Promise<void> {
    if (!kramaId || !deferMipilAnggotaSave) return;
    const clientToAnggotaId = new Map<string, string>();
    for (const draft of anggotaPendingAdd) {
      const statusAwal =
        isGelarKepalaStatus(draft.status_keluarga, klasifikasi) && isPipil
          ? "Istri"
          : draft.status_keluarga;
      const anggotaId = await addAnggota({
        kramaId,
        statusKeluarga: statusAwal,
        penduduk: {
          nama_lengkap: draft.nama_lengkap,
          jenis_kelamin: draft.jenis_kelamin,
          tempat_lahir: draft.tempat_lahir,
          tanggal_lahir: draft.tanggal_lahir,
          status_kawin: draft.status_kawin,
          pekerjaan: draft.pekerjaan,
          nama_ibu: draft.nama_ibu,
          nama_ayah: draft.nama_ayah,
          nik_atau_nika: draft.nik_atau_nika,
          agama: draft.agama,
          foto_url: draft.foto_url,
        },
      });
      clientToAnggotaId.set(draft.clientId, anggotaId);
    }
    for (const [anggotaId, values] of Object.entries(anggotaEdits)) {
      const editingAnggota = krama?.anggota_aktif.find((a) => a.anggota_id === anggotaId);
      const isKepalaMember = Boolean(
        editingAnggota && isKepalaPenduduk(editingAnggota.penduduk_id, krama!.kepala.id)
      );
      await updateAnggota({
        kramaId,
        anggotaId,
        statusKeluarga: isKepalaMember ? undefined : values.status_keluarga,
        penduduk: {
          nama_lengkap: values.nama_lengkap,
          jenis_kelamin: values.jenis_kelamin,
          tempat_lahir: values.tempat_lahir,
          tanggal_lahir: values.tanggal_lahir,
          status_kawin: values.status_kawin,
          pekerjaan: values.pekerjaan,
          nama_ibu: values.nama_ibu,
          nama_ayah: values.nama_ayah,
          nik_atau_nika: values.nik_atau_nika,
          agama: values.agama,
          foto_url: values.foto_url,
        },
      });
    }
    const resolvedKepalaKey = clientToAnggotaId.get(kepalaAnggotaKey) ?? kepalaAnggotaKey;
    if (resolvedKepalaKey && resolvedKepalaKey !== initialKepalaAnggotaKey) {
      await setKramaKepala(kramaId, resolvedKepalaKey);
    }
    setAnggotaEdits({});
    setAnggotaPendingAdd([]);
    setInitialKepalaAnggotaKey(resolvedKepalaKey);
    setAnggotaNotice("");
    setAnggotaNoticeWarning(false);
  }

  function anggotaNamaForKey(key: string): string {
    if (!isEdit) {
      return anggotaDraft.find((a) => a.clientId === key)?.nama_lengkap ?? "anggota ini";
    }
    if (deferMipilAnggotaSave) {
      const pending = anggotaPendingAdd.find((a) => a.clientId === key);
      if (pending) return pending.nama_lengkap;
      const edit = anggotaEdits[key];
      if (edit?.nama_lengkap) return edit.nama_lengkap;
    }
    return krama?.anggota_aktif.find((a) => a.anggota_id === key)?.nama_lengkap ?? "anggota ini";
  }

  function handleDeleteAnggota(key: string) {
    const nama = anggotaNamaForKey(key);
    if (!isEdit) {
      setDeleteAnggotaError("");
      setDeleteAnggotaTarget({ key, nama, kind: "draft" });
      return;
    }
    if (deferMipilAnggotaSave && anggotaPendingAdd.some((a) => a.clientId === key)) {
      setDeleteAnggotaError("");
      setDeleteAnggotaTarget({ key, nama, kind: "pending" });
      return;
    }
    setDeleteAnggotaError("");
    setDeleteAnggotaTarget({ key, nama, kind: "persisted" });
  }

  async function confirmDeleteAnggota() {
    if (!deleteAnggotaTarget) return;
    const { key, kind } = deleteAnggotaTarget;

    const kepalaPenggantiKey = () =>
      tableRows.find((r) => r.key !== key)?.key ?? "";

    if (kind === "draft") {
      setAnggotaDraft((prev) => prev.filter((a) => a.clientId !== key));
      if (kepalaAnggotaKey === key) setKepalaAnggotaKey(kepalaPenggantiKey());
      setDeleteAnggotaTarget(null);
      return;
    }

    if (kind === "pending") {
      setAnggotaPendingAdd((prev) => prev.filter((a) => a.clientId !== key));
      if (kepalaAnggotaKey === key) setKepalaAnggotaKey(kepalaPenggantiKey());
      setDeleteAnggotaTarget(null);
      return;
    }

    if (!kramaId) return;
    setDeleteAnggotaBusy(true);
    setDeleteAnggotaError("");
    try {
      await releaseAnggotaManual(kramaId, key);
      if (deferMipilAnggotaSave) {
        setAnggotaEdits((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
      await loadKrama();
      setDeleteAnggotaTarget(null);
    } catch (e) {
      setDeleteAnggotaError(String(e));
    } finally {
      setDeleteAnggotaBusy(false);
    }
  }

  const deleteAnggotaMessage = useMemo(() => {
    if (!deleteAnggotaTarget) return "";
    const { nama, kind } = deleteAnggotaTarget;
    const kartu = isPipil ? "Pipil" : "Pemasih";
    if (kind === "persisted") {
      if (isPipil) {
        return `Hapus ${nama} dari kartu Pipil ini? Anggota dikeluarkan dari daftar aktif dan nomor NIKA-nya dilepas sehingga slot urut dapat dipakai lagi. Untuk keluar resmi (pindah/meninggal), gunakan menu Surat Keterangan Pindah atau Keluar Pipil.`;
      }
      return `Hapus ${nama} dari kartu ${kartu} ini? Anggota akan dikeluarkan dari daftar aktif.`;
    }
    const base = `Hapus ${nama} dari daftar anggota? Perubahan belum disimpan ke database.`;
    if (usesKepalaSelect && deleteAnggotaTarget.key === kepalaAnggotaKey) {
      const pengganti = tableRows.find((r) => r.key !== deleteAnggotaTarget.key);
      return pengganti
        ? `${base} ${nama} adalah ${gelarLabel}; ${pengganti.nama_lengkap} otomatis menjadi ${gelarLabel} pengganti.`
        : `${base} ${nama} adalah ${gelarLabel}; tambahkan ${gelarLabel} baru setelah ini.`;
    }
    return base;
  }, [deleteAnggotaTarget, isPipil, usesKepalaSelect, kepalaAnggotaKey, tableRows, gelarLabel]);

  function getDialogInitial(): AnggotaFormValues | undefined {
    if (dialogMode === "add") return undefined;
    if (!editingKey) return undefined;
    if (!isEdit) {
      const a = anggotaDraft.find((x) => x.clientId === editingKey);
      if (!a) return undefined;
      const { clientId: _c, ...rest } = a;
      return rest;
    }
    const pending = anggotaPendingAdd.find((x) => x.clientId === editingKey);
    if (pending) {
      const { clientId: _c, ...rest } = pending;
      return rest;
    }
    const edited = anggotaEdits[editingKey];
    if (edited) return edited;
    const a = krama?.anggota_aktif.find((x) => x.anggota_id === editingKey);
    if (!a) return undefined;
    return {
      nama_lengkap: a.nama_lengkap,
      jenis_kelamin: a.jenis_kelamin,
      status_keluarga: a.status_keluarga,
      tempat_lahir: a.tempat_lahir ?? undefined,
      tanggal_lahir: a.tanggal_lahir?.trim() || undefined,
      status_kawin: a.status_kawin ?? undefined,
      pekerjaan: a.pekerjaan ?? undefined,
      nama_ibu: a.nama_ibu ?? undefined,
      nama_ayah: a.nama_ayah ?? undefined,
      nik_atau_nika: a.nik_atau_nika?.trim() || a.nik_kependudukan?.trim() || undefined,
      agama: a.agama ?? undefined,
      foto_url: a.foto_url ?? undefined,
    };
  }

  const persistForm = useCallback(
    async (opts?: {
      jenisMipilId?: string;
      nyadaManual?: NyadaManualInput;
    }): Promise<{ id: string; nomorKartu?: string } | null> => {
    const mipilJenisId = opts?.jenisMipilId ?? jenisMipilId;
    setLoading(true);
    setError("");
    try {
      if (!isEdit) {
        if (usesKepalaSelect) {
          if (!kepalaAnggotaKey || !kepalaFromDraft) {
            throw new Error(`Tambahkan anggota lalu pilih Nama ${gelarLabel}`);
          }
        } else if (!kepalaFromDraft) {
          throw new Error(`Tambahkan anggota dan tetapkan satu ${gelarLabel}`);
        }
        const created = await createKrama({
          klasifikasiKode: klasifikasi,
          banjarId,
          banjarKode,
          tempekId: tempekId || undefined,
          arahanId: isPipil ? arahanId || undefined : undefined,
          alamat,
          keterangan: isPipil ? keterangan : undefined,
          rtBtn: isPemasih ? rtBtn : undefined,
          asalDesaAdat: isPemasih ? asalDesa : undefined,
          asalKecamatan: isPemasih ? asalKec : undefined,
          asalKabupaten: isPemasih ? asalKab : undefined,
          asalProvinsi: isTamiu ? asalProv : undefined,
          jenisMipilId: isPipil ? mipilJenisId : undefined,
          jenisKramaTamiuId: isKramaTamiu ? jenisKramaTamiuId : undefined,
          jenisTamiuId: isTamiu ? jenisTamiuId : undefined,
          nomorKontak,
          statusKrama,
          alasanTidakAktif: statusKrama === "nonaktif" ? alasanTidakAktif : undefined,
          tanggalTidakAktif: statusKrama === "nonaktif" ? tanggalTidakAktif : undefined,
          keteranganTidakAktif: statusKrama === "nonaktif" ? keteranganTidakAktif : undefined,
          tanggalTerdaftar: usesTanggalPencatatan ? tanggalPencatatan : undefined,
          anggota: anggotaDraft,
          kepalaAnggotaClientId: usesKepalaSelect ? kepalaAnggotaKey : undefined,
          kepala: draftToKepalaPayload(kepalaFromDraft!),
          jenisSebelumCeraiId: isPipil ? jenisSebelumCeraiId : undefined,
          nyadaManual: isPipil ? opts?.nyadaManual : undefined,
        });
        return created;
      }

      if (!kramaId || !krama) throw new Error("Data krama tidak ada");
      await updateKrama({
        kramaId,
        klasifikasiKode: klasifikasi,
        banjarId,
        banjarKode,
        tempekId: tempekId || undefined,
        arahanId: isPipil ? arahanId || undefined : undefined,
        alamat,
        keterangan: isPipil ? keterangan : undefined,
        rtBtn: isPemasih ? rtBtn : undefined,
        asalDesaAdat: isPemasih ? asalDesa : undefined,
        asalKecamatan: isPemasih ? asalKec : undefined,
        asalKabupaten: isPemasih ? asalKab : undefined,
        asalProvinsi: isTamiu ? asalProv : undefined,
        jenisMipilId: isPipil ? mipilJenisId : undefined,
        jenisKramaTamiuId: isKramaTamiu ? jenisKramaTamiuId : undefined,
        jenisTamiuId: isTamiu ? jenisTamiuId : undefined,
        nomorKontak,
        statusKrama,
        alasanTidakAktif: statusKrama === "nonaktif" ? alasanTidakAktif : undefined,
        tanggalTidakAktif: statusKrama === "nonaktif" ? tanggalTidakAktif : undefined,
        keteranganTidakAktif: statusKrama === "nonaktif" ? keteranganTidakAktif : undefined,
        tanggalTerdaftar: usesTanggalPencatatan ? tanggalPencatatan : undefined,
        kepala: {
          nama_lengkap: krama.kepala.nama_lengkap,
          jenis_kelamin: krama.kepala.jenis_kelamin,
          tempat_lahir: krama.kepala.tempat_lahir ?? undefined,
          tanggal_lahir: krama.kepala.tanggal_lahir ?? undefined,
          status_kawin: krama.kepala.status_kawin ?? undefined,
          pekerjaan: krama.kepala.pekerjaan ?? undefined,
          nama_ibu: krama.kepala.nama_ibu ?? undefined,
          nama_ayah: krama.kepala.nama_ayah ?? undefined,
          nik_atau_nika: krama.kepala.nik_atau_nika ?? undefined,
          agama: kepalaDisplay?.agama ?? krama.kepala.agama ?? undefined,
          foto_url: krama.kepala.foto_url ?? undefined,
        },
        jenisSebelumCeraiId: isPipil ? jenisSebelumCeraiId : undefined,
        nyadaManual: isPipil ? opts?.nyadaManual : undefined,
      });
      if (deferMipilAnggotaSave) {
        await flushPendingMipilAnggota();
        await loadKrama();
      } else if (usesTanggalPencatatan) {
        await loadKrama();
      }
      return { id: kramaId, nomorKartu: krama.nomor_kartu };
    } catch (e) {
      setError(String(e));
      return null;
    } finally {
      setLoading(false);
    }
  },
  [
    isEdit,
    kepalaFromDraft,
    kepalaAnggotaKey,
    usesKepalaSelect,
    anggotaDraft,
    gelarLabel,
    klasifikasi,
    banjarId,
    banjarKode,
    tempekId,
    isPipil,
    arahanId,
    alamat,
    keterangan,
    isPemasih,
    rtBtn,
    asalDesa,
    asalKec,
    asalKab,
    isTamiu,
    asalProv,
    nomorKontak,
    statusKrama,
    alasanTidakAktif,
    tanggalTidakAktif,
    keteranganTidakAktif,
    tanggalPencatatan,
    jenisMipilId,
    jenisSebelumCeraiId,
    isKramaTamiu,
    jenisKramaTamiuId,
    jenisTamiuId,
    anggotaDraft,
    kramaId,
    krama,
    kepalaDisplay,
    deferMipilAnggotaSave,
    anggotaEdits,
    anggotaPendingAdd,
    initialKepalaAnggotaKey,
    usesTanggalPencatatan,
  ]);

  const computeNyadaSuggestion = useCallback(
    async (desaForCheck: DesaAdat | null) => {
      const pengarepTgl = resolvePengarepTanggalLahir({
        isEdit,
        klasifikasi,
        krama,
        kepalaFromDraft,
      });
      return getNyadaSuggestion({
        klasifikasi,
        desa: desaForCheck,
        jenisMipilId,
        pengarepTanggalLahir: pengarepTgl,
        jenisMipilNama: (id) => jenisMipil.find((j) => j.id === id)?.nama,
      });
    },
    [isEdit, klasifikasi, krama, kepalaFromDraft, jenisMipilId, jenisMipil]
  );

  const saveWithNyadaCheck = useCallback(async (): Promise<{
    id: string;
    nomorKartu?: string;
  } | null> => {
    if (!isPipil) {
      return persistForm();
    }

    let desaForCheck = desa;
    if (!desaForCheck) {
      desaForCheck = await getDesaAdat();
      if (desaForCheck) setDesa(desaForCheck);
    }

    const suggestion = await computeNyadaSuggestion(desaForCheck);
    let choice: "apply" | "skip" | "cancel" | null = null;
    if (suggestion) {
      setNyadaSuggestion(suggestion);
      setNyadaDialogOpen(true);
      setSuppressUnsavedDialog(true);
      try {
        choice = await new Promise<"apply" | "skip" | "cancel">((resolve) => {
          nyadaChoiceRef.current = resolve;
        });
      } finally {
        setNyadaDialogOpen(false);
        setNyadaSuggestion(null);
        setSuppressUnsavedDialog(false);
      }
      if (choice === "cancel") return null;
    }
    const jenisOverride = choice === "apply" ? suggestion?.jenisNyadaId : undefined;

    let nyadaManual: NyadaManualInput | undefined;
    const jenisLama = isEdit ? krama?.jenis_krama_mipil_id?.trim() || "" : "";
    const pengarepTgl = resolvePengarepTanggalLahir({ isEdit, klasifikasi, krama, kepalaFromDraft });
    if (
      !jenisOverride &&
      jenisMipilId !== jenisLama &&
      jenisMipilId === desaForCheck?.jenis_krama_mipil_id?.trim() &&
      !jenisDapukanKode(jenisLama, desaForCheck) &&
      !isUmurMencapaiBatasNyada(pengarepTgl, desaForCheck?.jenis_umur_nyada)
    ) {
      setNyadaManualOpen(true);
      setSuppressUnsavedDialog(true);
      try {
        const hasil = await new Promise<NyadaManualInput | null>((resolve) => {
          nyadaManualRef.current = resolve;
        });
        if (!hasil) return null;
        nyadaManual = hasil;
      } finally {
        setNyadaManualOpen(false);
        setSuppressUnsavedDialog(false);
      }
    }

    const saved = await persistForm({
      jenisMipilId: jenisOverride,
      nyadaManual,
    });
    if (saved && jenisOverride) setJenisMipilId(jenisOverride);
    // createKrama sudah syncNyadaOtomatis untuk Pipil baru — jangan ulang.
    if (saved && statusKrama === "aktif" && isEdit) {
      const berubah = await syncNyadaOtomatis({ kramaId: saved.id }).catch(() => 0);
      if (berubah > 0) {
        const terbaru = await getKramaDetail(saved.id).catch(() => null);
        if (terbaru) setJenisMipilId(terbaru.jenis_krama_mipil_id ?? "");
      }
    }
    return saved;
  }, [
    isPipil,
    isEdit,
    klasifikasi,
    krama,
    kepalaFromDraft,
    jenisMipilId,
    desa,
    statusKrama,
    computeNyadaSuggestion,
    persistForm,
    setSuppressUnsavedDialog,
  ]);

  function resolveNyadaChoice(choice: "apply" | "skip" | "cancel") {
    nyadaChoiceRef.current?.(choice);
    nyadaChoiceRef.current = null;
  }

  function resolveNyadaManual(values: NyadaManualInput | null) {
    nyadaManualRef.current?.(values);
    nyadaManualRef.current = null;
  }

  useEffect(() => {
    return () => setSuppressUnsavedDialog(false);
  }, [setSuppressUnsavedDialog]);

  useEffect(() => {
    register({
      isDirty: isFormDirty,
      onSave: async () => {
        const saved = await saveWithNyadaCheck();
        if (!saved) return false;
        setFormBaseline(formSnapshot);
        return true;
      },
    });
    return () => register(null);
  }, [register, isFormDirty, saveWithNyadaCheck, formSnapshot]);

  async function submit() {
    const saved = await saveWithNyadaCheck();
    if (!saved) return;
    setFormBaseline(formSnapshot);
    register(null);
    // Lewati guard "simpan perubahan?" — data baru saja disimpan; baseline React belum ter-update.
    const label: KramaAfterSaveFlash["label"] = isPipil ? "Pipil" : "Pemasih";
    navigateAfterSave(kramaDetailPath(klasifikasiProp, saved.id), {
      replace: true,
      state: {
        afterSave: {
          nomorKartu: saved.nomorKartu ?? "",
          label,
        } satisfies KramaAfterSaveFlash,
      },
    });
  }

  const nomorLabel = isPipil
    ? "NPK"
    : !pemasihKlasifikasiConfirmed
      ? "No."
      : isKramaTamiu
        ? "NPKT"
        : "NPT";

  const kramaNonaktifEfektif =
    statusKrama === "nonaktif" || (isEdit && krama ? isKramaNonaktifTotal(krama) : false);
  const labelPemasih = klasifikasi === "KRAMA_TAMIU" || klasifikasi === "TAMIU";
  const statusIlikitaLabel = kramaNonaktifEfektif
    ? "Krama nonaktif"
    : isEdit && krama
      ? formatStatusIlikitaEfektif(klasifikasi, krama)
      : labelPemasih
        ? "Berlaku"
        : "Aktif";
  const ilikitaPerpanjanganRelevan = statusKrama === "aktif";

  const masaBerlakuTahunPreview = useMemo(() => {
    if (!usesTanggalPencatatan) return null;
    if (isEdit && krama?.masa_berlaku_tahun != null) return krama.masa_berlaku_tahun;
    if (isPipil) return jenisMipil.find((j) => j.id === jenisMipilId)?.masa_berlaku_tahun ?? null;
    const row = isKramaTamiu
      ? jenisKT.find((j) => j.id === jenisKramaTamiuId)
      : jenisT.find((j) => j.id === jenisTamiuId);
    return row?.masa_berlaku_tahun ?? null;
  }, [
    usesTanggalPencatatan,
    isEdit,
    krama?.masa_berlaku_tahun,
    isPipil,
    jenisMipil,
    jenisMipilId,
    isKramaTamiu,
    jenisKT,
    jenisKramaTamiuId,
    jenisT,
    jenisTamiuId,
  ]);

  const berlakuSdPreview = useMemo(() => {
    if (!usesTanggalPencatatan || !ilikitaPerpanjanganRelevan || masaBerlakuTahunPreview == null) {
      return "";
    }
    const stub = {
      klasifikasi_kode: klasifikasi,
      tanggal_terdaftar: tanggalPencatatan,
      tanggal_berlaku_mulai_pemasih: isPemasih ? tanggalPencatatan : null,
      masa_berlaku_tahun: masaBerlakuTahunPreview,
      anggota_aktif: krama?.anggota_aktif ?? [],
      kepala: krama?.kepala,
    } as KramaDetail;
    return formatBerlakuSdKrama(stub);
  }, [
    usesTanggalPencatatan,
    isPemasih,
    ilikitaPerpanjanganRelevan,
    masaBerlakuTahunPreview,
    klasifikasi,
    tanggalPencatatan,
    krama,
  ]);

  const pemasihAkanHabisPreview = useMemo(() => {
    if (!isPemasih || !ilikitaPerpanjanganRelevan || masaBerlakuTahunPreview == null) {
      return false;
    }
    const stub = {
      ...(krama ?? {}),
      klasifikasi_kode: klasifikasi,
      status_krama: statusKrama,
      status_pemasih: "aktif",
      tanggal_terdaftar: tanggalPencatatan,
      tanggal_berlaku_mulai_pemasih: tanggalPencatatan,
      masa_berlaku_tahun: masaBerlakuTahunPreview,
      anggota_aktif: krama?.anggota_aktif ?? [],
      kepala: krama?.kepala ?? { id: "", nama_lengkap: "" },
    } as KramaDetail;
    return isPemasihAkanHabis(stub);
  }, [
    isPemasih,
    ilikitaPerpanjanganRelevan,
    krama,
    klasifikasi,
    statusKrama,
    tanggalPencatatan,
    masaBerlakuTahunPreview,
  ]);

  const pemasihAutoPerpanjangPreview = useMemo(() => {
    if (!isPemasih) return false;
    const row = isKramaTamiu
      ? jenisKT.find((j) => j.id === jenisKramaTamiuId)
      : jenisT.find((j) => j.id === jenisTamiuId);
    return isAutoPerpanjangPemasihUntuk(
      {
        klasifikasi_kode: klasifikasi,
        masa_berlaku_tahun: masaBerlakuTahunPreview,
        auto_perpanjang_pemasih: row?.auto_perpanjang ?? 0,
      },
      desa
    );
  }, [
    isPemasih,
    isKramaTamiu,
    jenisKT,
    jenisKramaTamiuId,
    jenisT,
    jenisTamiuId,
    klasifikasi,
    masaBerlakuTahunPreview,
    desa,
  ]);

  const pengarepKetentuan = useMemo(
    () => ({
      batasUmurNyada: parseBatasUmurNyada(desa?.jenis_umur_nyada),
      nyadaBerlakuMulai: desa?.nyada_berlaku_mulai,
      jenisNyadaId: desa?.jenis_krama_mipil_id,
      jenisCeraiMatiId: desa?.jenis_cerai_mati_mipil_id,
      jenisCeraiHidupId: desa?.jenis_cerai_hidup_mipil_id,
      jenisDapukanIds: [
        ...listJenisDapukanIds(desa),
        ...listJenisNyadaIds(desa).filter((id) => id !== desa?.jenis_krama_mipil_id?.trim()),
      ],
    }),
    [desa]
  );

  const isPengarepForm = useMemo(() => {
    if (!isPipil || dialogMode === null) return false;
    if (isEdit && dialogMode === "edit" && krama && editingKey) {
      const a = krama.anggota_aktif.find((x) => x.anggota_id === editingKey);
      return Boolean(a && isKepalaPenduduk(a.penduduk_id, krama.kepala.id));
    }
    if (!isEdit && dialogMode === "edit" && editingKey && kepalaAnggotaKey) {
      return editingKey === kepalaAnggotaKey;
    }
    if (!isEdit && dialogMode === "add" && !kepalaAnggotaKey) return true;
    return false;
  }, [isPipil, dialogMode, isEdit, krama, editingKey, kepalaAnggotaKey]);

  const tambahPengarepPertama =
    !isEdit && usesKepalaSelect && dialogMode === "add" && !kepalaAnggotaKey;
  const perluPengarepDulu = !isEdit && usesKepalaSelect && tableRows.length === 0;

  const kepalaStatusKawin = isPipil
    ? (tableRows.find((r) => r.key === kepalaAnggotaKey)?.status_kawin ?? null)
    : null;
  const kepalaStatusKawinSig = `${kepalaAnggotaKey}|${kepalaStatusKawin ?? ""}`;
  const kepalaStatusKawinSigRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isPipil || (isEdit && !krama)) {
      kepalaStatusKawinSigRef.current = null;
      return;
    }
    const sebelumnya = kepalaStatusKawinSigRef.current;
    kepalaStatusKawinSigRef.current = kepalaStatusKawinSig;
    if (sebelumnya === null && isEdit) return;
    if (sebelumnya === kepalaStatusKawinSig) return;

    const hasil = tentukanJenisDariStatusKawin({
      statusKawin: kepalaStatusKawin,
      jenisId: jenisMipilId,
      jenisSebelumCeraiId,
      desa,
    });
    if (!hasil) return;
    setJenisMipilId(hasil.jenisId);
    setJenisSebelumCeraiId(hasil.jenisSebelumCeraiId);
    const namaJenis = jenisMipil.find((j) => j.id === hasil.jenisId)?.nama ?? "jenis baru";
    const sebab =
      hasil.alasan === "kawin_lagi"
        ? `${gelarLabel} kembali berstatus Kawin`
        : `${gelarLabel} berstatus ${formatStatusKawin(kepalaStatusKawin)}`;
    setAnggotaNotice(
      `${sebab} — Jenis Krama Mipil otomatis diubah menjadi ${namaJenis}. Klik «${
        isEdit ? "Simpan perubahan" : "Simpan kartu"
      }» untuk menyimpan.`
    );
    setAnggotaNoticeWarning(true);
  }, [
    isPipil,
    isEdit,
    krama,
    kepalaStatusKawinSig,
    kepalaStatusKawin,
    jenisMipilId,
    jenisSebelumCeraiId,
    desa,
    jenisMipil,
    gelarLabel,
  ]);


  return {
    error,
    loading,
    loadingData,
    krama,
    nomorKartu,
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
    keteranganTidakAktif,
    tanggalPencatatan,
    setTanggalPencatatan,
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
    kepalaAnggotaKey,
    dialogMode,
    setDialogMode,
    editingKey,
    setEditingKey,
    scanKkOpen,
    setScanKkOpen,
    anggotaNotice,
    setAnggotaNotice,
    anggotaNoticeWarning,
    setAnggotaNoticeWarning,
    skpAnggotaId,
    setSkpAnggotaId,
    deleteAnggotaTarget,
    setDeleteAnggotaTarget,
    deleteAnggotaBusy,
    deleteAnggotaError,
    setDeleteAnggotaError,
    banjar,
    tempek,
    arahan,
    jenisMipil,
    jenisKT,
    jenisT,
    navigate,
    isPhone,
    scanKkAllowCamera,
    klasifikasi,
    basePath,
    isEdit,
    isPipil,
    isKramaTamiu,
    isTamiu,
    isPemasih,
    usesTanggalPencatatan,
    gelarLabel,
    usesKepalaSelect,
    kepalaFromDraft,
    jenisNama,
    paturunan,
    showPipilAnggotaPendingBanner,
    kodeDapukanKrama,
    penggantiPengarepCandidates,
    catatanDapukanMeninggal,
    tableRows,
    pipilFamilyForDialog,
    kepalaDisplay,
    pemasihKlasifikasiConfirmed,
    cardTitle,
    pemasihStatusPending,
    deleteAnggotaMessage,
    nomorLabel,
    kramaNonaktifEfektif,
    statusIlikitaLabel,
    ilikitaPerpanjanganRelevan,
    masaBerlakuTahunPreview,
    berlakuSdPreview,
    pemasihAkanHabisPreview,
    pemasihAutoPerpanjangPreview,
    pengarepKetentuan,
    isPengarepForm,
    tambahPengarepPertama,
    perluPengarepDulu,
    handleStatusAktifChange,
    confirmNonaktif,
    applyNonaktif,
    handleGantiPengarepMeninggal,
    loadKrama,
    handleKepalaAnggotaChange,
    openAddAnggota,
    openEditAnggota,
    saveAnggotaAdd,
    saveAnggotaDraft,
    importAnggotaFromKk,
    saveAnggotaEdit,
    handleDeleteAnggota,
    confirmDeleteAnggota,
    getDialogInitial,
    resolveNyadaChoice,
    resolveNyadaManual,
    submit,
    title,
    kramaId,
  };
}

export type KramaWizardModel = ReturnType<typeof useKramaWizard>;
