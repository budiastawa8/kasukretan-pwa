import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Link2, Pencil, Pin, Plus, Trash2, X } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { DateInput } from "../components/ui/DateInput";
import { Input, Label } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { appAlert, appConfirm } from "../components/ui/AppDialogHost";
import { DESA_ADAT_UPDATED_EVENT, getDesaAdat } from "../lib/services/desa";
import {
  createPengumuman,
  deletePengumuman,
  getFotoPengumuman,
  listPengumuman,
  setPengumumanAktif,
  updatePengumuman,
  type PengumumanInput,
  type PengumumanRow,
} from "../lib/services/pengumuman";
import { kompresFotoPengumuman } from "../lib/foto-pengumuman";
import { cn, formatTanggalLahir, today } from "../lib/utils";

type Item = Omit<PengumumanRow, "foto_url">;

type FormState = {
  id: string | null;
  judul: string;
  isi: string;
  disematkan: boolean;
  tanggalTerbit: string;
  tanggalBerakhir: string;
  tautan: string;
  labelTautan: string;
  fotoUrl: string;
};

function formKosong(): FormState {
  return {
    id: null,
    judul: "",
    isi: "",
    disematkan: false,
    tanggalTerbit: today(),
    tanggalBerakhir: "",
    tautan: "",
    labelTautan: "",
    fotoUrl: "",
  };
}

function statusLabel(r: Item): { text: string; cls: string } {
  if (!r.aktif) return { text: "Nonaktif", cls: "bg-copper-100 text-copper-700 border-copper-200" };
  const t = today();
  if (r.tanggal_terbit > t) return { text: "Terjadwal", cls: "bg-amber-100 text-amber-900 border-amber-200" };
  if (r.tanggal_berakhir && r.tanggal_berakhir < t) {
    return { text: "Berakhir", cls: "bg-red-100 text-red-800 border-red-200" };
  }
  return { text: "Tayang", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" };
}

export function PengumumanPage() {
  const [rows, setRows] = useState<Item[]>([]);
  const [aktifDesa, setAktifDesa] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [list, desa] = await Promise.all([listPengumuman(), getDesaAdat()]);
      setRows(list);
      setAktifDesa(Number(desa?.portal_pengumuman_aktif) === 1);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    window.addEventListener(DESA_ADAT_UPDATED_EVENT, load);
    return () => window.removeEventListener(DESA_ADAT_UPDATED_EVENT, load);
  }, [load]);

  async function bukaEdit(r: Item) {
    try {
      const foto = await getFotoPengumuman(r.id);
      setForm({
        id: r.id,
        judul: r.judul,
        isi: r.isi,
        disematkan: r.disematkan === 1,
        tanggalTerbit: r.tanggal_terbit,
        tanggalBerakhir: r.tanggal_berakhir ?? "",
        tautan: r.tautan ?? "",
        labelTautan: r.label_tautan ?? "",
        fotoUrl: foto ?? "",
      });
    } catch (e) {
      await appAlert(e);
    }
  }

  async function pilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !form) return;
    try {
      const url = await kompresFotoPengumuman(file);
      setForm((f) => (f ? { ...f, fotoUrl: url } : f));
    } catch (err) {
      await appAlert(err);
    }
  }

  async function simpan() {
    if (!form) return;
    const input: PengumumanInput = {
      judul: form.judul,
      isi: form.isi,
      disematkan: form.disematkan,
      tanggalTerbit: form.tanggalTerbit,
      tanggalBerakhir: form.tanggalBerakhir || null,
      tautan: form.tautan || null,
      labelTautan: form.labelTautan || null,
      fotoUrl: form.fotoUrl || null,
    };
    setSaving(true);
    try {
      if (form.id) await updatePengumuman(form.id, input);
      else await createPengumuman(input);
      setForm(null);
      await load();
    } catch (e) {
      await appAlert(e);
    } finally {
      setSaving(false);
    }
  }

  async function hapus(r: Item) {
    if (!(await appConfirm(`Hapus pengumuman "${r.judul}"?`, { danger: true, confirmLabel: "Hapus" }))) {
      return;
    }
    try {
      await deletePengumuman(r.id);
      await load();
    } catch (e) {
      await appAlert(e);
    }
  }

  async function toggleAktif(r: Item) {
    try {
      await setPengumumanAktif(r.id, !r.aktif);
      await load();
    } catch (e) {
      await appAlert(e);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-copper-900">Pengumuman &amp; Berita</h1>
          <p className="text-xs text-muted">Tampil di Beranda Portal Krama.</p>
        </div>
        <Button icon={Plus} onClick={() => setForm(formKosong())} disabled={aktifDesa === false}>
          Tambah
        </Button>
      </div>

      {aktifDesa === false && (
        <Card className="text-sm">
          Fitur belum diaktifkan untuk desa ini. Administrator dapat mencentangnya di{" "}
          <strong>Master → Masa Berlaku → Kebijakan Ilikita</strong>. Pengumuman yang sudah ada
          tidak tampil di portal selama fitur nonaktif.
        </Card>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
      {loading && <p className="text-sm text-muted">Memuat…</p>}
      {!loading && rows.length === 0 && !error && (
        <p className="text-sm text-muted">Belum ada pengumuman.</p>
      )}

      <div className="space-y-2">
        {rows.map((r) => {
          const st = statusLabel(r);
          return (
            <Card key={r.id} className="text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-copper-900 flex items-center gap-1.5">
                    {r.disematkan === 1 && <Pin size={14} className="text-copper-600 shrink-0" />}
                    <span className="truncate">{r.judul}</span>
                  </p>
                  <p className="text-xs text-muted">
                    Terbit {formatTanggalLahir(r.tanggal_terbit)}
                    {r.tanggal_berakhir ? ` · s/d ${formatTanggalLahir(r.tanggal_berakhir)}` : ""}
                  </p>
                </div>
                <span
                  className={cn("shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium", st.cls)}
                >
                  {st.text}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 whitespace-pre-line text-copper-800">{r.isi}</p>
              {r.tautan && (
                <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                  <Link2 size={12} /> {r.label_tautan || r.tautan}
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" icon={Pencil} onClick={() => void bukaEdit(r)}>
                  Ubah
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void toggleAktif(r)}>
                  {r.aktif ? "Nonaktifkan" : "Aktifkan"}
                </Button>
                <Button size="sm" variant="ghost" icon={Trash2} onClick={() => void hapus(r)}>
                  Hapus
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {form && (
        <Modal
          open
          title={form.id ? "Ubah Pengumuman" : "Pengumuman Baru"}
          onClose={() => !saving && setForm(null)}
        >
          <div className="space-y-3">
            <div>
              <Label htmlFor="pg-judul">Judul</Label>
              <Input
                id="pg-judul"
                value={form.judul}
                maxLength={150}
                onChange={(e) => setForm({ ...form, judul: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="pg-isi">Isi</Label>
              <textarea
                id="pg-isi"
                rows={6}
                maxLength={4000}
                value={form.isi}
                onChange={(e) => setForm({ ...form, isi: e.target.value })}
                className="w-full rounded-md border border-copper-200 bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-copper-400/40 focus:border-copper-400"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Tanggal terbit</Label>
                <DateInput
                  value={form.tanggalTerbit}
                  onChange={(v) => setForm({ ...form, tanggalTerbit: v })}
                />
              </div>
              <div>
                <Label>Berakhir (opsional)</Label>
                <DateInput
                  value={form.tanggalBerakhir}
                  onChange={(v) => setForm({ ...form, tanggalBerakhir: v })}
                  min={form.tanggalTerbit}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.disematkan}
                onChange={(e) => setForm({ ...form, disematkan: e.target.checked })}
              />
              Sematkan di bagian atas
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="pg-tautan">Tautan (https://…)</Label>
                <Input
                  id="pg-tautan"
                  value={form.tautan}
                  placeholder="https://drive.google.com/…"
                  onChange={(e) => setForm({ ...form, tautan: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="pg-label">Teks tautan</Label>
                <Input
                  id="pg-label"
                  value={form.labelTautan}
                  maxLength={60}
                  placeholder="Unduh surat edaran"
                  onChange={(e) => setForm({ ...form, labelTautan: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Foto (opsional, otomatis dikecilkan ≤ 50 KB)</Label>
              {form.fotoUrl ? (
                <div className="relative inline-block">
                  <img src={form.fotoUrl} alt="" className="max-h-40 rounded-md border border-copper-200" />
                  <button
                    type="button"
                    aria-label="Hapus foto"
                    className="absolute -right-2 -top-2 rounded-full bg-red-700 p-1 text-white"
                    onClick={() => setForm({ ...form, fotoUrl: "" })}
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-copper-200 bg-copper-100 px-3.5 py-2 text-sm font-medium text-copper-900 hover:bg-copper-200">
                  <ImagePlus size={18} /> Pilih foto
                  <input type="file" accept="image/*" className="hidden" onChange={pilihFoto} />
                </label>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" disabled={saving} onClick={() => setForm(null)}>
                Batal
              </Button>
              <Button disabled={saving} onClick={() => void simpan()}>
                {saving ? "Menyimpan…" : "Simpan"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
