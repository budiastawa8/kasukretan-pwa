import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  createPembayaranDudukanMulti,
  deletePembayaranDudukan,
  listRiwayatDudukanKrama,
  updatePembayaranDudukan,
} from "../../lib/services/dudukan-pembayaran";
import {
  createKeringananDudukanMulti,
  deleteKeringananDudukan,
  listKeringananDudukanKrama,
  updateKeringananDudukan,
} from "../../lib/services/dudukan-keringanan";
import { getDesaAdat } from "../../lib/services/desa";
import {
  bacaKeringananSekaligus,
  hitungBulanPotongDudukan,
  type KeringananSekaligus,
} from "../../lib/dudukan-hitung";
import {
  getKramaDudukanDetail,
  getTunggakanDudukanKrama,
  type DudukanKramaDetail,
  type DudukanTunggakanBulan,
} from "../../lib/services/dudukan";
import {
  akunPembayaranOptionLabel,
  getDefaultAkunDudukanId,
  getDefaultAkunTimBantuanId,
  isPetugasTimBantuanAktif,
  listAkunForPembayaranDudukan,
} from "../../lib/services/akun-keuangan";
import { normalizeTanggalIsoForInput } from "../../lib/date-iso";
import type { DudukanKeringananRow, DudukanPembayaranRow } from "../../lib/types";
import { today } from "../../lib/utils";
import { useIsPhoneClient } from "../../hooks/useClientFormFactor";
import type { RupiahInputValue } from "../../lib/rupiah-input";
import {
  completePembayaranBaruSave,
  useCetakStrukSetelahSimpan,
  usePembayaranAkunDanPetugas,
  useSetorLangsung,
} from "../pembayaran/pembayaran-dialog-shared";
import { useLocation, useNavigate } from "react-router-dom";
import { buildStrukDudukanDialog, bukaStrukDesktop } from "../../lib/struk-desktop";
import { useAuth } from "../../context/AuthContext";

export type BulanPilih = DudukanTunggakanBulan & {
  dipilih: boolean;
  jumlahInput: RupiahInputValue;
};

export function periodeId(tahun: number, bulan: number) {
  return `${tahun}-${bulan}`;
}

export function bisaKeringanan(b: DudukanTunggakanBulan) {
  return b.sisa > 0 && !b.keringanan_id && !b.di_muka;
}

/** Referensi stabil — hindari loop loadAkun di usePembayaranAkunDanPetugas. */
async function getDefaultAkunDudukanUntukPetugas(
  petugasId?: string | null
): Promise<string> {
  if (await isPetugasTimBantuanAktif(petugasId)) return getDefaultAkunTimBantuanId();
  return getDefaultAkunDudukanId();
}

/** Props DudukanPembayaranDialog — juga masukan useDudukanPembayaran. */
export type DudukanPembayaranDialogProps = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onSaved?: (message: string) => void;
  onPembayaranBaru?: (info: {
    items: { tahun: number; bulan: number; jumlah: number }[];
    tanggal: string;
  }) => void;
  canEdit: boolean;
  canDeleteFinancial?: boolean;
  kramaId: string;
  initialTab?: "bayar" | "riwayat";
  initialEditingPaymentId?: string | null;
  initialKeringananPeriode?: { tahun: number; bulan: number } | null;
  /** Mode petugas lapangan: petugas terkunci, selalu belum disetor, tanpa ubah/keringanan. */
  lockedPetugasId?: string;
};

/**
 * Seluruh state, kalkulasi, dan aksi dialog Pembayaran Dudukan. Tampilan ada di
 * DudukanBayarTab / DudukanRiwayatTab; dialog hanya merangkai keduanya.
 */
export function useDudukanPembayaran({
  open,
  onClose,
  onSuccess,
  onSaved,
  canEdit,
  canDeleteFinancial = false,
  kramaId,
  initialTab = "bayar",
  initialEditingPaymentId = null,
  initialKeringananPeriode = null,
  lockedPetugasId,
  onPembayaranBaru,
}: DudukanPembayaranDialogProps) {
  const { user } = useAuth();
  const isPhone = useIsPhoneClient();
  const petugasLapangan = Boolean(lockedPetugasId);
  const canKelola = canEdit && !petugasLapangan;
  const bisaHapus = (p: DudukanPembayaranRow) =>
    petugasLapangan
      ? p.petugas_id === lockedPetugasId && !p.tanggal_setor && !p.setoran_id
      : canDeleteFinancial;
  const [detail, setDetail] = useState<DudukanKramaDetail | null>(null);
  const [kebijakan, setKebijakan] = useState<KeringananSekaligus | null>(null);
  const [bulanList, setBulanList] = useState<BulanPilih[]>([]);
  const [riwayat, setRiwayat] = useState<DudukanPembayaranRow[]>([]);
  const [riwayatKeringanan, setRiwayatKeringanan] = useState<DudukanKeringananRow[]>([]);
  const {
    petugasList,
    akunList,
    akunLabelCtx,
    petugasId,
    setPetugasId,
    akunKeuanganId,
    setAkunKeuanganId,
  } = usePembayaranAkunDanPetugas({
    open,
    banjarId: detail?.banjar_id ?? "",
    listAkunTransaksional: listAkunForPembayaranDudukan,
    getDefaultAkunId: getDefaultAkunDudukanUntukPetugas,
    lockedPetugasId,
  });
  const [tanggal, setTanggal] = useState(today());
  const [keterangan, setKeterangan] = useState("");
  const [disetorLangsung, setDisetorLangsung] = useSetorLangsung();
  const [cetakStruk, setCetakStruk] = useCetakStrukSetelahSimpan();
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editJumlah, setEditJumlah] = useState<RupiahInputValue>("");
  const [editTanggal, setEditTanggal] = useState("");
  const [editPetugasId, setEditPetugasId] = useState("");
  const [editAkunKeuanganId, setEditAkunKeuanganId] = useState("");
  const [editKeterangan, setEditKeterangan] = useState("");

  const [editingKeringananId, setEditingKeringananId] = useState<string | null>(null);
  const [editKerJumlah, setEditKerJumlah] = useState<RupiahInputValue>("");
  const [editKerTanggal, setEditKerTanggal] = useState("");
  const [editKerPetugasId, setEditKerPetugasId] = useState("");
  const [editKerKeterangan, setEditKerKeterangan] = useState("");

  const [keringananMode, setKeringananMode] = useState(false);
  const [kerTanggal, setKerTanggal] = useState(today());
  const [kerPetugasId, setKerPetugasId] = useState("");
  const [kerKeterangan, setKerKeterangan] = useState("");
  const [tab, setTab] = useState<"bayar" | "riwayat">("bayar");
  const [tampilkanLunas, setTampilkanLunas] = useState(false);
  /** Mobile: pilih periode dulu, baru isi meta + simpan. */
  const [mobileBayarStep, setMobileBayarStep] = useState<"pilih" | "meta">("pilih");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteKeringananId, setDeleteKeringananId] = useState<string | null>(null);
  const [deleteKeringananBusy, setDeleteKeringananBusy] = useState(false);
  const [showKeterangan, setShowKeterangan] = useState(false);

  const bulanDenganSisa = useMemo(
    () => bulanList.filter((b) => b.sisa > 0),
    [bulanList]
  );
  const tunggakanBulan = useMemo(
    () => bulanList.filter((b) => b.sisa > 0 && !b.di_muka),
    [bulanList]
  );
  const totalSisa = useMemo(
    () => tunggakanBulan.reduce((sum, b) => sum + b.sisa, 0),
    [tunggakanBulan]
  );
  const totalBayarKotor = useMemo(() => {
    return bulanList
      .filter((b) => b.dipilih)
      .reduce((sum, b) => {
        const n = b.jumlahInput === "" ? 0 : b.jumlahInput;
        return sum + (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);
      }, 0);
  }, [bulanList]);
  // Pot. Keringanan bayar sekaligus: bulan terakhir dari pilihan penuh dipotong (keringanan otomatis).
  const keringananSekaligusAktif = canKelola && disetorLangsung !== false && !keringananMode;
  const { bulanPotong, nominalPotong } = useMemo(() => {
    const kosong = { bulanPotong: 0, nominalPotong: 0 };
    if (!keringananSekaligusAktif || !kebijakan) return kosong;
    const dipilih = bulanList.filter((b) => b.dipilih && b.sisa > 0);
    const penuh = dipilih.every(
      (b) => !b.keringanan_id && Math.round(Number(b.jumlahInput) || 0) === Math.round(b.sisa)
    );
    if (!penuh) return kosong;
    const k = hitungBulanPotongDudukan(dipilih.length, kebijakan);
    if (k <= 0) return kosong;
    return {
      bulanPotong: k,
      nominalPotong: dipilih.slice(dipilih.length - k).reduce((s, b) => s + Math.round(b.sisa), 0),
    };
  }, [keringananSekaligusAktif, kebijakan, bulanList]);
  const totalBayar = totalBayarKotor - nominalPotong;
  const bulanDipilih = useMemo(
    () => bulanList.filter((b) => b.dipilih && b.sisa > 0),
    [bulanList]
  );
  const jumlahDipilih = bulanDipilih.length;
  const bulanBisaKeringanan = useMemo(
    () => bulanList.filter(bisaKeringanan),
    [bulanList]
  );
  const bulanKeringananDipilih = useMemo(
    () => bulanBisaKeringanan.filter((b) => b.dipilih),
    [bulanBisaKeringanan]
  );
  const totalKeringanan = useMemo(() => {
    return bulanKeringananDipilih.reduce((sum, b) => {
      const n = b.jumlahInput === "" ? 0 : b.jumlahInput;
      return sum + (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);
    }, 0);
  }, [bulanKeringananDipilih]);
  const bulanLunas = useMemo(
    () => bulanList.length - bulanDenganSisa.length,
    [bulanList.length, bulanDenganSisa.length]
  );
  const bulanTabel = useMemo(
    () => (tampilkanLunas ? bulanList : bulanList.filter((b) => b.sisa > 0)),
    [bulanList, tampilkanLunas]
  );
  const jumlahRiwayat = riwayat.length + riwayatKeringanan.length;

  const loadData = useCallback(async () => {
    if (!open || !kramaId) return;
    setError("");
    try {
      const [d, tunggakan, rw, rk, desa] = await Promise.all([
        getKramaDudukanDetail(kramaId),
        getTunggakanDudukanKrama(kramaId),
        listRiwayatDudukanKrama(kramaId),
        listKeringananDudukanKrama(kramaId),
        getDesaAdat(),
      ]);
      setDetail(d);
      setKebijakan(bacaKeringananSekaligus(desa));
      setBulanList(
        tunggakan.map((b) => ({
          ...b,
          dipilih: false,
          jumlahInput: "",
        }))
      );
      setRiwayat(rw);
      setRiwayatKeringanan(rk);
    } catch (err) {
      setError(String(err));
    }
  }, [open, kramaId]);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setTampilkanLunas(false);
      setTanggal(today());
      setPetugasId("");
      setAkunKeuanganId("");
      setKeterangan("");
      setShowKeterangan(false);
      setError("");
      setEditingId(null);
      setEditingKeringananId(null);
      setKeringananMode(false);
      setMobileBayarStep("pilih");
      setBulanList([]);
      void loadData();
    }
  }, [open, loadData, initialTab]);

  const appliedEditIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      appliedEditIdRef.current = null;
      return;
    }
    if (!initialEditingPaymentId || !canEdit) return;
    if (appliedEditIdRef.current === initialEditingPaymentId) return;
    const row = riwayat.find((p) => p.id === initialEditingPaymentId);
    if (!row) return;
    appliedEditIdRef.current = initialEditingPaymentId;
    setTab("riwayat");
    mulaiEdit(row);
  }, [open, initialEditingPaymentId, canEdit, riwayat]);

  const appliedKeringananPeriodeRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      appliedKeringananPeriodeRef.current = null;
      return;
    }
    if (!initialKeringananPeriode || !canEdit) return;
    const key = `${initialKeringananPeriode.tahun}-${initialKeringananPeriode.bulan}`;
    if (appliedKeringananPeriodeRef.current === key) return;
    const b = bulanList.find(
      (x) =>
        x.tahun === initialKeringananPeriode.tahun &&
        x.bulan === initialKeringananPeriode.bulan
    );
    if (!b || !bisaKeringanan(b)) return;
    appliedKeringananPeriodeRef.current = key;
    setTab("bayar");
    bukaKeringanan(b);
  }, [open, initialKeringananPeriode, canEdit, bulanList]);

  useEffect(() => {
    if (!open || kerPetugasId || petugasList.length !== 1) return;
    setKerPetugasId(petugasList[0]!.id);
  }, [open, kerPetugasId, petugasList]);

  useEffect(() => {
    if (isPhone && mobileBayarStep === "meta" && jumlahDipilih === 0) {
      setMobileBayarStep("pilih");
    }
  }, [isPhone, mobileBayarStep, jumlahDipilih]);

  function bukaKeringanan(b?: DudukanTunggakanBulan) {
    if (b && !bisaKeringanan(b)) return;
    const focusId = b ? periodeId(b.tahun, b.bulan) : null;
    setBulanList((prev) => {
      return prev.map((item) => {
        const eligible = bisaKeringanan(item);
        const isFocus = focusId != null && periodeId(item.tahun, item.bulan) === focusId;
        const checked = eligible && (isFocus || item.dipilih);
        return {
          ...item,
          dipilih: Boolean(checked),
          jumlahInput: checked
            ? item.jumlahInput !== ""
              ? item.jumlahInput
              : item.sisa
            : "",
        };
      });
    });
    setTab("bayar");
    setKeringananMode(true);
    setKerTanggal(today());
    setKerKeterangan("");
    setError("");
  }

  function batalKeringanan() {
    setKeringananMode(false);
    setBulanList((prev) =>
      prev.map((item) => ({ ...item, dipilih: false, jumlahInput: "" }))
    );
  }

  async function handleSimpanKeringanan() {
    if (!canEdit || !keringananMode) return;
    if (!kerPetugasId) {
      setError("Petugas wajib dipilih");
      return;
    }
    if (!kerKeterangan.trim()) {
      setError("Alasan keringanan wajib diisi");
      return;
    }
    const items = bulanKeringananDipilih
      .map((b) => ({
        tahun: b.tahun,
        bulan: b.bulan,
        jumlah: b.jumlahInput === "" ? 0 : b.jumlahInput,
      }))
      .filter((b) => Number.isFinite(b.jumlah) && b.jumlah > 0);
    if (!items.length) {
      setError("Centang minimal satu bulan dan isi jumlah keringanan");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await createKeringananDudukanMulti({
        kramaId,
        tanggal: kerTanggal,
        petugasId: kerPetugasId,
        keterangan: kerKeterangan,
        items,
      });
      setKeringananMode(false);
      await loadData();
      onSuccess();
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  function mulaiEditKeringanan(k: DudukanKeringananRow) {
    batalEdit();
    setEditingKeringananId(k.id);
    setEditKerJumlah(Math.round(Number(k.jumlah) || 0));
    setEditKerTanggal(normalizeTanggalIsoForInput(k.tanggal));
    setEditKerPetugasId(k.petugas_id ?? "");
    setEditKerKeterangan(k.keterangan ?? "");
    setError("");
  }

  function batalEditKeringanan() {
    setEditingKeringananId(null);
  }

  async function handleSimpanEditKeringanan(
    e: React.FormEvent,
    k: DudukanKeringananRow
  ) {
    e.preventDefault();
    if (!canEdit) return;
    if (!editKerPetugasId) {
      setError("Petugas wajib dipilih");
      return;
    }
    if (!editKerKeterangan.trim()) {
      setError("Alasan keringanan wajib diisi");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await updateKeringananDudukan(k.id, {
        kramaId,
        tahun: k.tahun,
        bulan: k.bulan,
        jumlah: editKerJumlah === "" ? 0 : editKerJumlah,
        tanggal: editKerTanggal,
        petugasId: editKerPetugasId,
        keterangan: editKerKeterangan,
      });
      batalEditKeringanan();
      await loadData();
      onSuccess();
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  function requestHapusKeringanan(id: string) {
    if (!canDeleteFinancial) return;
    setDeleteKeringananId(id);
  }

  async function confirmHapusKeringanan() {
    if (!deleteKeringananId || !canDeleteFinancial) return;
    setDeleteKeringananBusy(true);
    setError("");
    try {
      if (editingKeringananId === deleteKeringananId) batalEditKeringanan();
      await deleteKeringananDudukan(deleteKeringananId);
      setDeleteKeringananId(null);
      await loadData();
      onSuccess();
    } catch (err) {
      setError(String(err));
    } finally {
      setDeleteKeringananBusy(false);
    }
  }

  function toggleBulan(id: string, checked: boolean) {
    setBulanList((prev) =>
      prev.map((b) => {
        if (periodeId(b.tahun, b.bulan) !== id) return b;
        if (keringananMode ? !bisaKeringanan(b) : b.sisa <= 0) return b;
        return {
          ...b,
          dipilih: checked,
          jumlahInput: checked ? (b.jumlahInput !== "" ? b.jumlahInput : b.sisa) : "",
        };
      })
    );
  }

  function setJumlahBulan(id: string, value: RupiahInputValue) {
    setBulanList((prev) =>
      prev.map((b) =>
        periodeId(b.tahun, b.bulan) === id ? { ...b, jumlahInput: value } : b
      )
    );
  }

  function isiSisaBulan(id: string) {
    setBulanList((prev) =>
      prev.map((b) => {
        if (periodeId(b.tahun, b.bulan) !== id || b.sisa <= 0) return b;
        return { ...b, dipilih: true, jumlahInput: b.sisa };
      })
    );
  }

  /** Bayar semua tunggakan saja — bulan di muka (belum kewajiban) tidak ikut. */
  function isiSemuaSisa() {
    const adaTunggakan = tunggakanBulan.length > 0;
    setBulanList((prev) =>
      prev.map((b) => {
        const tunggakan = b.sisa > 0 && !b.di_muka;
        return tunggakan
          ? { ...b, dipilih: true, jumlahInput: b.sisa }
          : { ...b, dipilih: false, jumlahInput: "" };
      })
    );
    if (isPhone && adaTunggakan) setMobileBayarStep("meta");
  }

  function kosongkanPilihan() {
    setBulanList((prev) =>
      prev.map((b) => ({ ...b, dipilih: false, jumlahInput: "" }))
    );
    if (isPhone) setMobileBayarStep("pilih");
  }

  /** Pilih N bulan tunggakan terlama (urutan list = kronologis; di muka dikecualikan). */
  function pilihNBulanTerlama(n: number) {
    setBulanList((prev) => {
      const eligible = prev.filter((b) => b.sisa > 0 && !b.di_muka);
      const pick = new Set(
        eligible.slice(0, Math.max(0, n)).map((b) => periodeId(b.tahun, b.bulan))
      );
      return prev.map((b) => {
        const dipilih = pick.has(periodeId(b.tahun, b.bulan));
        return {
          ...b,
          dipilih,
          jumlahInput: dipilih ? b.sisa : "",
        };
      });
    });
  }

  /** Pilih N bulan terlama (tunggakan dulu, lalu di muka) penuh untuk kebijakan bayar sekaligus. */
  function pilihBulanKeringanan12() {
    if (!kebijakan) return;
    setBulanList((prev) => {
      const eligible = prev.filter((b) => b.sisa > 0 && !b.keringanan_id);
      const pick = new Set(
        eligible.slice(0, kebijakan.bayar).map((b) => periodeId(b.tahun, b.bulan))
      );
      return prev.map((b) => {
        const dipilih = pick.has(periodeId(b.tahun, b.bulan));
        return { ...b, dipilih, jumlahInput: dipilih ? b.sisa : "" };
      });
    });
    if (isPhone) setMobileBayarStep("meta");
  }

  function pilihSemuaKeringanan() {
    setBulanList((prev) =>
      prev.map((b) =>
        bisaKeringanan(b)
          ? { ...b, dipilih: true, jumlahInput: b.jumlahInput !== "" ? b.jumlahInput : b.sisa }
          : { ...b, dipilih: false, jumlahInput: "" }
      )
    );
  }

  function mulaiEdit(p: DudukanPembayaranRow) {
    batalEditKeringanan();
    setEditingId(p.id);
    setEditJumlah(Math.round(Number(p.jumlah) || 0));
    setEditTanggal(normalizeTanggalIsoForInput(p.tanggal));
    setEditPetugasId(p.petugas_id ?? "");
    setEditAkunKeuanganId(p.akun_keuangan_id ?? akunKeuanganId);
    setEditKeterangan(p.keterangan ?? "");
    setError("");
  }

  function batalEdit() {
    setEditingId(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    if (!petugasId) {
      setError("Petugas wajib dipilih");
      return;
    }
    if (!akunKeuanganId) {
      setError("Akun penerimaan wajib dipilih");
      return;
    }

    const items = bulanList
      .filter((b) => b.dipilih && b.sisa > 0)
      .map((b) => ({
        tahun: b.tahun,
        bulan: b.bulan,
        jumlah: b.jumlahInput === "" ? 0 : b.jumlahInput,
      }))
      .filter((b) => Number.isFinite(b.jumlah) && b.jumlah > 0);

    if (!items.length) {
      setError("Pilih minimal satu bulan dan isi jumlah pembayaran");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const saved = await createPembayaranDudukanMulti({
        kramaId,
        tanggal,
        petugasId,
        akunKeuanganId,
        keterangan: keterangan || undefined,
        items,
        disetorLangsung: petugasLapangan ? false : disetorLangsung,
        keringananSekaligus: bulanPotong > 0,
      });
      const itemsTunai = bulanPotong > 0 ? items.slice(0, items.length - bulanPotong) : items;
      const itemsPotongan = bulanPotong > 0 ? items.slice(items.length - bulanPotong) : [];
      onPembayaranBaru?.({ items: itemsTunai, tanggal });
      setKeterangan("");
      completePembayaranBaruSave(
        saved.mode === "queued"
          ? "Pembayaran disimpan di perangkat — akan dikirim saat sinyal kembali."
          : "Pembayaran dudukan berhasil disimpan.",
        {
          onSuccess,
          onClose,
          onSaved,
        }
      );
      if (cetakStruk && !petugasLapangan && detail) {
        bukaStrukDesktop(
          navigate,
          {
            kind: "dudukan",
            payload: buildStrukDudukanDialog({
              detail,
              items: itemsTunai,
              potongan: itemsPotongan,
              tanggal,
              petugasNama: petugasList.find((p) => p.id === petugasId)?.nama ?? "—",
            }),
          },
          location.pathname + location.search
        );
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleSimpanEdit(e: React.FormEvent, p: DudukanPembayaranRow) {
    e.preventDefault();
    if (!canEdit) return;
    if (!editPetugasId) {
      setError("Petugas wajib dipilih");
      return;
    }
    if (!editAkunKeuanganId) {
      setError("Akun penerimaan wajib dipilih");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await updatePembayaranDudukan(p.id, {
        kramaId,
        tahun: p.tahun,
        bulan: p.bulan,
        jumlah: editJumlah === "" ? 0 : editJumlah,
        tanggal: editTanggal,
        petugasId: editPetugasId,
        akunKeuanganId: editAkunKeuanganId,
        keterangan: editKeterangan || undefined,
      });
      batalEdit();
      await loadData();
      onSuccess();
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  function requestHapus(p: DudukanPembayaranRow) {
    if (!bisaHapus(p)) return;
    setDeleteId(p.id);
  }

  async function confirmHapus(alasan: { kode: string; teks: string }) {
    if (!deleteId) return;
    setDeleteBusy(true);
    setError("");
    try {
      if (editingId === deleteId) batalEdit();
      await deletePembayaranDudukan(deleteId, {
        ...alasan,
        dihapusOlehPetugasId: lockedPetugasId ?? undefined,
        dihapusOlehUserId: user?.id,
      });
      setDeleteId(null);
      await loadData();
      onSuccess();
    } catch (err) {
      setError(String(err));
    } finally {
      setDeleteBusy(false);
    }
  }

  const petugasOptions = (
    <>
      <option value="">Pilih petugas</option>
      {petugasList.map((p) => (
        <option key={p.id} value={p.id}>
          {p.nama} ({p.jabatan})
        </option>
      ))}
    </>
  );

  const akunOptions = (
    <>
      <option value="">Pilih akun</option>
      {akunList.map((a) => (
        <option key={a.id} value={a.id}>
          {akunPembayaranOptionLabel(a, akunLabelCtx)}
        </option>
      ))}
    </>
  );

  return {
    cetakStruk,
    setCetakStruk,
    detail,
    riwayat,
    error,
    tab,
    setTab,
    deleteId,
    setDeleteId,
    deleteBusy,
    deleteKeringananId,
    setDeleteKeringananId,
    deleteKeringananBusy,
    isPhone,
    jumlahRiwayat,
    confirmHapusKeringanan,
    confirmHapus,
    open,
    onClose,
    bulanList,
    tanggal,
    setTanggal,
    keterangan,
    setKeterangan,
    disetorLangsung,
    setDisetorLangsung,
    loading,
    keringananMode,
    kerTanggal,
    setKerTanggal,
    kerPetugasId,
    setKerPetugasId,
    kerKeterangan,
    setKerKeterangan,
    tampilkanLunas,
    setTampilkanLunas,
    mobileBayarStep,
    setMobileBayarStep,
    showKeterangan,
    setShowKeterangan,
    petugasLapangan,
    canKelola,
    bulanDenganSisa,
    tunggakanBulan,
    totalSisa,
    totalBayar,
    kebijakan,
    bulanPotong,
    nominalPotong,
    pilihBulanKeringanan12,
    bulanDipilih,
    jumlahDipilih,
    bulanBisaKeringanan,
    bulanKeringananDipilih,
    totalKeringanan,
    bulanLunas,
    bulanTabel,
    petugasOptions,
    akunOptions,
    bukaKeringanan,
    batalKeringanan,
    handleSimpanKeringanan,
    requestHapusKeringanan,
    toggleBulan,
    setJumlahBulan,
    isiSisaBulan,
    isiSemuaSisa,
    kosongkanPilihan,
    pilihNBulanTerlama,
    pilihSemuaKeringanan,
    handleSubmit,
    petugasList,
    akunList,
    petugasId,
    setPetugasId,
    akunKeuanganId,
    setAkunKeuanganId,
    canEdit,
    canDeleteFinancial,
    riwayatKeringanan,
    editingId,
    editJumlah,
    setEditJumlah,
    editTanggal,
    setEditTanggal,
    editPetugasId,
    setEditPetugasId,
    editAkunKeuanganId,
    setEditAkunKeuanganId,
    editKeterangan,
    setEditKeterangan,
    editingKeringananId,
    editKerJumlah,
    setEditKerJumlah,
    editKerTanggal,
    setEditKerTanggal,
    editKerPetugasId,
    setEditKerPetugasId,
    editKerKeterangan,
    setEditKerKeterangan,
    bisaHapus,
    mulaiEditKeringanan,
    batalEditKeringanan,
    handleSimpanEditKeringanan,
    mulaiEdit,
    batalEdit,
    handleSimpanEdit,
    requestHapus,
  };
}

export type DudukanPembayaranModel = ReturnType<typeof useDudukanPembayaran>;
