import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CreditCard, HandCoins, KeyRound, Megaphone, Pin, Wallet } from "lucide-react";
import {
  fetchPortalPengumuman,
  fetchPortalPengumumanFoto,
  fetchPortalProfil,
  type PortalPengumuman,
  type PortalProfil,
} from "../../lib/api/portal";
import { usePortalAuth } from "../../context/PortalAuthContext";
import { Card } from "../../components/ui/Card";
import { formatTanggalLahir } from "../../lib/utils";

function PengumumanItem({ p }: { p: PortalPengumuman }) {
  const [buka, setBuka] = useState(false);
  const [foto, setFoto] = useState<string | null>(null);
  const panjang = p.isi.length > 140 || p.isi.includes("\n");

  useEffect(() => {
    if (!buka || !p.ada_foto || foto) return;
    fetchPortalPengumumanFoto(p.id)
      .then(setFoto)
      .catch(() => undefined);
  }, [buka, p.ada_foto, p.id, foto]);

  return (
    <li className="rounded-lg border border-copper-200 bg-copper-50/60 px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-copper-900">
        {p.disematkan && <Pin size={13} className="shrink-0 text-copper-600" aria-label="Disematkan" />}
        {p.judul}
      </p>
      <p className="text-[11px] text-muted">{formatTanggalLahir(p.tanggal_terbit)}</p>
      <p className={`mt-1 whitespace-pre-line text-sm text-copper-800 ${buka ? "" : "line-clamp-3"}`}>
        {p.isi}
      </p>
      {buka && foto && (
        <img src={foto} alt="" className="mt-2 max-h-72 w-full rounded-md object-contain" />
      )}
      {buka && p.tautan && (
        <a
          href={p.tautan}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block text-sm font-medium text-copper-700 underline"
        >
          {p.label_tautan || "Buka tautan"}
        </a>
      )}
      {(panjang || p.ada_foto || p.tautan) && (
        <button
          type="button"
          className="mt-1 block text-xs font-medium text-copper-700"
          onClick={() => setBuka((v) => !v)}
        >
          {buka ? "Tutup" : "Selengkapnya"}
        </button>
      )}
    </li>
  );
}

export function PortalHomePage() {
  const { user } = usePortalAuth();
  const [profil, setProfil] = useState<PortalProfil | null>(null);
  const [pengumuman, setPengumuman] = useState<PortalPengumuman[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchPortalProfil()
      .then((p) => {
        setProfil(p);
        if (!p.pengumuman_aktif) return;
        // Kegagalan pengumuman tidak boleh memblokir beranda.
        fetchPortalPengumuman()
          .then(setPengumuman)
          .catch(() => undefined);
      })
      .catch((e) => setError(String(e)));
  }, []);

  if (!user) return null;

  const isMipil = user.klasifikasiKode === "MIPIL";
  const isPemasih = user.klasifikasiKode === "KRAMA_TAMIU" || user.klasifikasiKode === "TAMIU";
  const kartuLabel = isMipil
    ? "Pipil & Kartu"
    : isPemasih
      ? "Ilikita & Kartu"
      : "Kartu Krama";
  const kartuHint = isMipil
    ? "Lihat Pipil dan kartu anggota"
    : isPemasih
      ? "Lihat Ilikita dan kartu anggota"
      : "Lihat kartu digital anggota keluarga";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-copper-900">Selamat datang</h1>
        <p className="text-sm text-muted">Ringkasan data krama Anda di cloud.</p>
      </div>

      {error && (
        <p className="text-xs text-red-600 flex items-center gap-1">
          <AlertTriangle size={14} />
          {error}
        </p>
      )}

      <Card className="text-sm space-y-1">
        <p className="font-medium text-copper-900">{profil?.kepala_nama ?? user.kepalaNama}</p>
        <p className="text-xs text-muted">
          {profil?.klasifikasi_nama ?? user.klasifikasiKode}
          {profil?.jenis_nama ? ` · ${profil.jenis_nama}` : ""}
        </p>
        <p className="text-xs text-muted">
          Kartu {profil?.nomor_kartu ?? user.nomorKartu} · Banjar {profil?.banjar_nama ?? "—"}
        </p>
      </Card>

      {pengumuman.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-copper-900">
            <Megaphone size={16} className="text-copper-700" aria-hidden />
            Pengumuman &amp; Berita
          </h2>
          <ul className="space-y-2">
            {pengumuman.map((p) => (
              <PengumumanItem key={p.id} p={p} />
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-3">
        <Link
          to="/portal/kartu"
          className="flex items-center gap-3 rounded-xl border border-copper-200 bg-copper-50/60 px-4 py-4 hover:border-copper-400 transition-colors"
        >
          <CreditCard className="text-copper-700 shrink-0" size={28} />
          <div>
            <p className="font-semibold text-copper-900">{kartuLabel}</p>
            <p className="text-xs text-muted">{kartuHint}</p>
          </div>
        </Link>
        {isMipil && (
          <Link
            to="/portal/paturunan"
            className="flex items-center gap-3 rounded-xl border border-copper-200 bg-copper-50/60 px-4 py-4 hover:border-copper-400 transition-colors"
          >
            <Wallet className="text-copper-700 shrink-0" size={28} />
            <div>
              <p className="font-semibold text-copper-900">Paturunan</p>
              <p className="text-xs text-muted">Tagihan iuran & riwayat pembayaran</p>
            </div>
          </Link>
        )}
        {isPemasih && (
          <Link
            to="/portal/dudukan"
            className="flex items-center gap-3 rounded-xl border border-copper-200 bg-copper-50/60 px-4 py-4 hover:border-copper-400 transition-colors"
          >
            <HandCoins className="text-copper-700 shrink-0" size={28} />
            <div>
              <p className="font-semibold text-copper-900">Dudukan</p>
              <p className="text-xs text-muted">Kontribusi bulanan & riwayat bayar</p>
            </div>
          </Link>
        )}
        <Link
          to="/portal/ganti-pin"
          className="flex items-center gap-3 rounded-xl border border-copper-200 bg-copper-50/60 px-4 py-4 hover:border-copper-400 transition-colors"
        >
          <KeyRound className="text-copper-700 shrink-0" size={28} />
          <div>
            <p className="font-semibold text-copper-900">Ganti PIN</p>
            <p className="text-xs text-muted">Ubah PIN login portal Anda</p>
          </div>
        </Link>
      </div>

      <p className="text-[11px] text-muted text-center px-2">
        Data tagihan hanya baca — pembayaran tetap melalui petugas atau kantor.
      </p>
    </div>
  );
}
