import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { normalizeTanggalIsoForInput } from "../../lib/date-iso";
import { formatRupiah } from "../../lib/dudukan-hitung";
import { clampPage, LIST_PAGE_SIZE, paginateSlice } from "../../lib/pagination";
import { isAkunSubOfKelompok, resolveAkunDisplayNama } from "../../lib/services/akun-keuangan";
import { labelPlafonPool, listAlokasiPlafon, type PlafonPool } from "../../lib/services/kas-dudukan-alokasi";
import {
  createTransaksiPengeluaran,
  deleteTransaksiPengeluaran,
  getTransaksiPengeluaran,
  listTransaksiPengeluaran,
  updateTransaksiPengeluaran,
  type PengeluaranPosInput,
} from "../../lib/services/pengeluaran";
import type { AkunKeuanganRow, PosBiayaRow, TransaksiPengeluaranRow } from "../../lib/types";
import { cn, formatTanggalLahir, today } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Modal } from "../ui/Modal";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { DateInput } from "../ui/DateInput";
import { Input, Label, Select } from "../ui/Input";
import { ListPagination } from "../ui/ListPagination";
import { RupiahInput } from "../ui/RupiahInput";
import {
  LIST_CARD,
  LIST_CARD_PHONE,
  LIST_HEAD_ROW,
  LIST_TABLE,
  LIST_TABLE_ELEMENT,
} from "../ui/list-compact";
import { KasDudukanPlafonPanel } from "./KasDudukanPlafonPanel";
import {
  matchesNeedle,
  PHONE_ROW_CARD,
  POS_ROW_JUMLAH_CLASS,
  POS_ROW_POS_CLASS,
  type KeuanganTabDeps,
} from "./keuangan-shared";
import { WARNA_TAB } from "./keuangan-warna";

type PosBaris = PengeluaranPosInput & { key: string };

function emptyPosBaris(): PosBaris {
  return { key: crypto.randomUUID(), posBiayaId: "", jumlah: 0, keterangan: "" };
}

/** State & aksi tab Pengeluaran (dipanggil di KeuanganPage agar isian form bertahan antar tab). */
export function usePengeluaranTab(deps: KeuanganTabDeps, posBiaya: PosBiayaRow[]) {
  const { akun, akunTransaksional, canEdit, userId, setError, refreshSaldo, filter, onSaved } = deps;
  const filterKey = `${filter.akunIds?.join(",") ?? "*"}|${filter.dari ?? ""}|${filter.sampai ?? ""}`;
  const [riwayatKeluar, setRiwayatKeluar] = useState<TransaksiPengeluaranRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [pgQ, setPgQ] = useState("");
  const [pengeluaranPage, setPengeluaranPage] = useState(1);
  const [pengeluaranPageSize, setPengeluaranPageSize] = useState(LIST_PAGE_SIZE);
  const [pgTanggal, setPgTanggal] = useState(today());
  const [pgAkunId, setPgAkunId] = useState("");
  const [pgKet, setPgKet] = useState("");
  const [pgBaris, setPgBaris] = useState<PosBaris[]>([emptyPosBaris()]);
  const [pgBusy, setPgBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [alokasiPosIds, setAlokasiPosIds] = useState<Set<string>>(new Set());

  // Akun bawaan setelah daftar akun dimuat.
  useEffect(() => {
    const first = akunTransaksional[0];
    if (first) setPgAkunId((prev) => prev || first.id);
  }, [akunTransaksional]);

  const loadSeq = useRef(0);
  const loadPengeluaran = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    try {
      const rows = await listTransaksiPengeluaran({
        akunKeuanganIds: filter.akunIds,
        dari: filter.dari,
        sampai: filter.sampai,
      });
      if (seq !== loadSeq.current) return;
      setRiwayatKeluar(rows);
      setPengeluaranPage(1);
    } catch (e) {
      setError(String(e));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setError, filterKey]);

  const filteredRiwayatKeluar = useMemo(() => {
    const needle = pgQ.trim().toLowerCase();
    if (!needle) return riwayatKeluar;
    return riwayatKeluar.filter(
      (r) =>
        matchesNeedle(r.keterangan, needle) ||
        matchesNeedle(r.pos_keterangan, needle) ||
        matchesNeedle(r.akun_keuangan_nama, needle)
    );
  }, [riwayatKeluar, pgQ]);

  const pengeluaranSafePage = useMemo(
    () => clampPage(pengeluaranPage, filteredRiwayatKeluar.length, pengeluaranPageSize),
    [pengeluaranPage, filteredRiwayatKeluar.length, pengeluaranPageSize]
  );
  const pagedRiwayatKeluar = useMemo(
    () => paginateSlice(filteredRiwayatKeluar, pengeluaranSafePage, pengeluaranPageSize),
    [filteredRiwayatKeluar, pengeluaranSafePage, pengeluaranPageSize]
  );

  useEffect(() => {
    setPengeluaranPage(1);
  }, [pgQ]);

  useEffect(() => {
    if (pengeluaranPage !== pengeluaranSafePage) setPengeluaranPage(pengeluaranSafePage);
  }, [pengeluaranPage, pengeluaranSafePage]);

  const totalPg = pgBaris.reduce((s, b) => s + (Number(b.jumlah) > 0 ? Math.round(Number(b.jumlah)) : 0), 0);

  const pgAkun = useMemo(() => akun.find((a) => a.id === pgAkunId), [akun, pgAkunId]);
  const isPgPlafonUtama =
    isAkunSubOfKelompok(pgAkun, "kas_dudukan", akun) ||
    isAkunSubOfKelompok(pgAkun, "dana_kasukretan_lainnya", akun) ||
    isAkunSubOfKelompok(pgAkun, "dana_tim_bantuan", akun);
  const pgPlafonPool: PlafonPool = isAkunSubOfKelompok(pgAkun, "dana_tim_bantuan", akun)
    ? "bantuan"
    : "utama";

  useEffect(() => {
    void listAlokasiPlafon(pgPlafonPool).then((alok) => {
      setAlokasiPosIds(new Set(alok.map((x) => x.pos_biaya_id)));
    });
  }, [pgPlafonPool]);

  const posUntukPengeluaran = useMemo(() => {
    if (!isPgPlafonUtama) return posBiaya;
    return posBiaya.filter((p) => alokasiPosIds.has(p.id));
  }, [isPgPlafonUtama, posBiaya, alokasiPosIds]);

  useEffect(() => {
    if (!isPgPlafonUtama) return;
    setPgBaris((prev) =>
      prev.map((b) => (b.posBiayaId && !alokasiPosIds.has(b.posBiayaId) ? { ...b, posBiayaId: "" } : b))
    );
  }, [isPgPlafonUtama, alokasiPosIds, pgAkunId]);

  function resetFormPengeluaran() {
    setEditingId(null);
    setPgTanggal(today());
    setPgKet("");
    setPgBaris([emptyPosBaris()]);
    setError("");
    const first = akunTransaksional[0];
    if (first) setPgAkunId(first.id);
  }

  function bukaFormBaru() {
    if (!canEdit) return;
    resetFormPengeluaran();
    setFormOpen(true);
  }

  function tutupForm() {
    resetFormPengeluaran();
    setFormOpen(false);
  }

  async function mulaiEditPengeluaran(id: string) {
    if (!canEdit) return;
    setEditLoading(true);
    setError("");
    try {
      const row = await getTransaksiPengeluaran(id);
      if (!row) throw new Error("Transaksi tidak ditemukan");
      setEditingId(id);
      setFormOpen(true);
      setPgTanggal(normalizeTanggalIsoForInput(row.tanggal));
      setPgAkunId(row.akun_keuangan_id);
      setPgKet(row.keterangan ?? "");
      setPgBaris(
        row.pos?.length
          ? row.pos.map((p) => ({
              key: crypto.randomUUID(),
              posBiayaId: p.pos_biaya_id,
              jumlah: Math.round(Number(p.jumlah) || 0),
              keterangan: p.keterangan ?? "",
            }))
          : [emptyPosBaris()]
      );
    } catch (err) {
      setError(String(err));
    } finally {
      setEditLoading(false);
    }
  }

  async function simpanPengeluaran(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !userId) return;
    setPgBusy(true);
    setError("");
    const pos = pgBaris.map((b) => ({
      posBiayaId: b.posBiayaId,
      jumlah: Number(b.jumlah),
      keterangan: b.keterangan || undefined,
    }));
    try {
      if (editingId) {
        await updateTransaksiPengeluaran(editingId, {
          akunKeuanganId: pgAkunId,
          tanggal: pgTanggal,
          keterangan: pgKet || undefined,
          pos,
        });
      } else {
        await createTransaksiPengeluaran({
          akunKeuanganId: pgAkunId,
          tanggal: pgTanggal,
          keterangan: pgKet || undefined,
          createdBy: userId,
          pos,
        });
      }
      const wasEdit = Boolean(editingId);
      resetFormPengeluaran();
      setFormOpen(false);
      await Promise.all([loadPengeluaran(), refreshSaldo()]);
      onSaved(wasEdit ? "Perubahan pengeluaran berhasil disimpan." : "Pengeluaran berhasil disimpan.");
    } catch (err) {
      setError(String(err));
    } finally {
      setPgBusy(false);
    }
  }

  async function confirmHapusPengeluaran() {
    if (!deleteId) return;
    setDeleteBusy(true);
    try {
      await deleteTransaksiPengeluaran(deleteId);
      if (editingId === deleteId) resetFormPengeluaran();
      setDeleteId(null);
      await Promise.all([loadPengeluaran(), refreshSaldo()]);
    } catch (err) {
      setError(String(err));
    } finally {
      setDeleteBusy(false);
    }
  }

  return {
    loading,
    formOpen,
    bukaFormBaru,
    tutupForm,
    loadPengeluaran,
    pgQ,
    setPgQ,
    pengeluaranSafePage,
    setPengeluaranPage,
    pengeluaranPageSize,
    setPengeluaranPageSize,
    filteredRiwayatKeluar,
    pagedRiwayatKeluar,
    pgTanggal,
    setPgTanggal,
    pgAkunId,
    setPgAkunId,
    pgKet,
    setPgKet,
    pgBaris,
    setPgBaris,
    pgBusy,
    editingId,
    editLoading,
    deleteId,
    setDeleteId,
    deleteBusy,
    totalPg,
    isPgPlafonUtama,
    pgPlafonPool,
    posUntukPengeluaran,
    resetFormPengeluaran,
    mulaiEditPengeluaran,
    simpanPengeluaran,
    confirmHapusPengeluaran,
  };
}

export type PengeluaranTabModel = ReturnType<typeof usePengeluaranTab>;

export function KeuanganPengeluaranTab({
  model,
  akun,
  akunTransaksional,
  canEdit,
  isPhone,
}: {
  model: PengeluaranTabModel;
  akun: AkunKeuanganRow[];
  akunTransaksional: AkunKeuanganRow[];
  canEdit: boolean;
  isPhone: boolean;
}) {
  const {
    loading,
    pgQ,
    setPgQ,
    pengeluaranSafePage,
    setPengeluaranPage,
    pengeluaranPageSize,
    setPengeluaranPageSize,
    filteredRiwayatKeluar,
    pagedRiwayatKeluar,
    pgTanggal,
    setPgTanggal,
    pgAkunId,
    setPgAkunId,
    pgKet,
    setPgKet,
    pgBaris,
    setPgBaris,
    pgBusy,
    editingId,
    editLoading,
    setDeleteId,
    totalPg,
    isPgPlafonUtama,
    pgPlafonPool,
    posUntukPengeluaran,
    mulaiEditPengeluaran,
    simpanPengeluaran,
    formOpen,
    bukaFormBaru,
    tutupForm,
  } = model;

  return (
    <>
      {canEdit ? (
        <>
        <div className="flex justify-end">
          <Button type="button" icon={Plus} onClick={bukaFormBaru} className="h-9 text-xs">
            Catat pengeluaran
          </Button>
        </div>
        <Modal
          open={formOpen}
          title={editingId ? "Ubah pengeluaran" : "Catat pengeluaran"}
          onClose={tutupForm}
          canClose={!pgBusy}
          className="max-w-3xl"
        >
          {editingId && (
            <p className="text-xs text-copper-800 bg-copper-50 border border-copper-200 rounded px-2 py-1 mb-2">
              Mengubah transaksi {formatTanggalLahir(pgTanggal)} —{" "}
              <button
                type="button"
                className="text-copper-900 underline hover:no-underline"
                onClick={tutupForm}
              >
                Batal ubah
              </button>
            </p>
          )}
          <form onSubmit={simpanPengeluaran} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[9.5rem_minmax(0,1fr)_minmax(0,1.6fr)]">
              <div className="min-w-0">
                <Label className="text-[11px]">Tanggal</Label>
                <DateInput value={pgTanggal} onChange={setPgTanggal} required />
              </div>
              <div className="min-w-0">
                <Label className="text-[11px]">Dibayar dari akun</Label>
                <Select value={pgAkunId} onChange={(e) => setPgAkunId(e.target.value)} required>
                  {akunTransaksional.map((a) => (
                    <option key={a.id} value={a.id}>
                      {resolveAkunDisplayNama(a, akun)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="min-w-0">
                <Label className="text-[11px]">Keterangan umum</Label>
                <Input value={pgKet} onChange={(e) => setPgKet(e.target.value)} placeholder="Opsional" />
              </div>
            </div>
            {isPgPlafonUtama && pgAkunId && (
              <KasDudukanPlafonPanel
                akunKeuanganId={pgAkunId}
                tanggal={pgTanggal}
                baris={pgBaris}
                excludeTransaksiId={editingId}
                pool={pgPlafonPool}
              />
            )}
            <div className="space-y-2">
              <p className="text-xs font-medium text-copper-900">
                Pos biaya
                {isPgPlafonUtama && (
                  <span className="font-normal text-muted ml-1">
                    (plafon {labelPlafonPool(pgPlafonPool)}
                    {pgPlafonPool === "bantuan" ? " — akun Dana Tim Bantuan" : ""})
                  </span>
                )}
              </p>
              {pgBaris.map((b, i) => (
                <div key={b.key} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
                  <div className={POS_ROW_POS_CLASS}>
                    <Label className="text-[10px]">Pos</Label>
                    <Select
                      value={b.posBiayaId}
                      onChange={(e) => {
                        const next = [...pgBaris];
                        next[i] = { ...b, posBiayaId: e.target.value };
                        setPgBaris(next);
                      }}
                      required
                    >
                      <option value="">Pilih pos</option>
                      {posUntukPengeluaran.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nama}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className={POS_ROW_JUMLAH_CLASS}>
                    <Label className="text-[10px]">Jumlah</Label>
                    <RupiahInput
                      className="h-8 text-sm"
                      value={b.jumlah || ""}
                      onChange={(v) => {
                        const next = [...pgBaris];
                        next[i] = { ...b, jumlah: v === "" ? 0 : v };
                        setPgBaris(next);
                      }}
                      required
                    />
                  </div>
                  <div className="flex-1 min-w-[8rem]">
                    <Label className="text-[10px]">Ket. baris</Label>
                    <Input
                      value={b.keterangan ?? ""}
                      onChange={(e) => {
                        const next = [...pgBaris];
                        next[i] = { ...b, keterangan: e.target.value };
                        setPgBaris(next);
                      }}
                    />
                  </div>
                  {pgBaris.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      icon={Trash2}
                      className="h-8"
                      onClick={() => setPgBaris(pgBaris.filter((_, j) => j !== i))}
                    />
                  )}
                </div>
              ))}
              <Button
                type="button"
                variant="secondary"
                icon={Plus}
                className="h-7 text-xs"
                onClick={() => setPgBaris([...pgBaris, emptyPosBaris()])}
              >
                Tambah pos
              </Button>
            </div>
            <div className="flex items-center justify-between border-t border-copper-100 pt-2 gap-2">
              <span className="text-sm font-semibold">Total: {formatRupiah(totalPg)}</span>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-8 text-xs"
                  onClick={tutupForm}
                  disabled={pgBusy}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={pgBusy || totalPg <= 0} className="h-8 text-xs">
                  {pgBusy ? "Menyimpan…" : editingId ? "Simpan perubahan" : "Simpan pengeluaran"}
                </Button>
              </div>
            </div>
          </form>
        </Modal>
        </>
      ) : (
        <p className="text-sm text-muted">Hanya admin yang dapat mencatat pengeluaran.</p>
      )}

      <Card title="Riwayat pengeluaran" className={cn(WARNA_TAB["pengeluaran"].cardAccent, "mt-4", LIST_CARD, isPhone && LIST_CARD_PHONE, LIST_TABLE)}>
        <div className="mb-3 max-w-sm">
          <Label className="text-[11px]">Cari transaksi</Label>
          <Input
            className="text-sm h-9"
            placeholder="Ket. umum / ket. baris / akun…"
            value={pgQ}
            onChange={(e) => setPgQ(e.target.value)}
          />
        </div>
        {isPhone ? (
          <ul className="space-y-2">
            {loading ? (
              <li className="py-6 text-center text-xs text-muted">Memuat…</li>
            ) : pagedRiwayatKeluar.length === 0 ? (
              <li className="py-6 text-center text-xs text-muted">
                {pgQ.trim()
                  ? "Tidak ada pengeluaran yang cocok dengan pencarian."
                  : "Belum ada pengeluaran tercatat."}
              </li>
            ) : (
              pagedRiwayatKeluar.map((r) => (
                <li key={r.id} className={PHONE_ROW_CARD}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted">{formatTanggalLahir(r.tanggal)}</p>
                      <p className="truncate text-sm font-medium text-copper-950">{r.akun_keuangan_nama}</p>
                    </div>
                    <p className="shrink-0 text-sm font-bold tabular-nums text-red-800">
                      {formatRupiah(r.total_jumlah ?? 0)}
                    </p>
                  </div>
                  <p className="mt-1 text-[11px] text-muted leading-snug">{r.keterangan ?? "—"}</p>
                  {canEdit && (
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-copper-100 pt-2">
                      <Button
                        type="button"
                        variant="secondary"
                        icon={Pencil}
                        className="h-10 justify-center text-xs"
                        disabled={editLoading}
                        onClick={() => void mulaiEditPengeluaran(r.id)}
                      >
                        Ubah
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        icon={Trash2}
                        className="h-10 justify-center text-xs"
                        onClick={() => setDeleteId(r.id)}
                      >
                        Hapus
                      </Button>
                    </div>
                  )}
                </li>
              ))
            )}
          </ul>
        ) : (
          <div className="overflow-x-auto app-scroll-x">
            <table className={LIST_TABLE_ELEMENT}>
              <thead>
                <tr className={LIST_HEAD_ROW}>
                  <th>Tanggal</th>
                  <th>Akun</th>
                  <th className="text-right">Total</th>
                  <th className="pr-3">Keterangan</th>
                  {canEdit && <th />}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={canEdit ? 5 : 4} className="py-4 text-center text-muted text-sm">
                      Memuat…
                    </td>
                  </tr>
                ) : pagedRiwayatKeluar.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 5 : 4} className="py-4 text-center text-muted text-sm">
                      {pgQ.trim()
                        ? "Tidak ada pengeluaran yang cocok dengan pencarian."
                        : "Belum ada pengeluaran tercatat."}
                    </td>
                  </tr>
                ) : (
                  pagedRiwayatKeluar.map((r) => (
                    <tr key={r.id} className="border-b border-copper-100">
                      <td className="pr-3 py-1">{formatTanggalLahir(r.tanggal)}</td>
                      <td className="pr-3">{r.akun_keuangan_nama}</td>
                      <td className="pr-3 text-right tabular-nums">{formatRupiah(r.total_jumlah ?? 0)}</td>
                      <td className="pr-3 text-muted text-xs truncate max-w-xs">{r.keterangan ?? "—"}</td>
                      {canEdit && (
                        <td>
                          <span className="inline-flex">
                            <Button
                              type="button"
                              variant="ghost"
                              icon={Pencil}
                              iconOnly
                              title="Ubah"
                              disabled={editLoading}
                              onClick={() => void mulaiEditPengeluaran(r.id)}
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              icon={Trash2}
                              iconOnly
                              title="Hapus"
                              onClick={() => setDeleteId(r.id)}
                            />
                          </span>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        <ListPagination
          page={pengeluaranSafePage}
          totalItems={filteredRiwayatKeluar.length}
          pageSize={pengeluaranPageSize}
          onPageChange={setPengeluaranPage}
          onPageSizeChange={setPengeluaranPageSize}
          compact
        />
      </Card>
    </>
  );
}

export function KeuanganPengeluaranHapusDialog({ model }: { model: PengeluaranTabModel }) {
  const { deleteId, deleteBusy, setDeleteId, confirmHapusPengeluaran } = model;
  return (
    <ConfirmDialog
      open={deleteId != null}
      title="Hapus pengeluaran?"
      message="Transaksi pengeluaran akan dihapus dari buku kas."
      confirmLabel="Ya, hapus"
      busy={deleteBusy}
      onConfirm={() => void confirmHapusPengeluaran()}
      onCancel={() => {
        if (!deleteBusy) setDeleteId(null);
      }}
    />
  );
}
