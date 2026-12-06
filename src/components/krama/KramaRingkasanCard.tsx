import { pemasihPrintMeta } from "../../lib/pemasih-print";
import { pemasihTableColumns, pipilTableColumns } from "../../lib/ilikita-table-columns";
import { formatBerlakuSdKrama, hasMasaBerlakuTahun } from "../../lib/masa-berlaku";
import type { KramaDetail } from "../../lib/types";
import { formatJenisKelamin, formatTempatTanggalLahir } from "../../lib/utils";

type Field = { label: string; value?: string | null };

function FieldGrid({ fields }: { fields: Field[] }) {
  return (
    <dl className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
      {fields.map((f) => (
        <div key={f.label} className="flex gap-1">
          <dt className="w-36 shrink-0 text-copper-800">{f.label}</dt>
          <dd className="min-w-0 break-words">
            <span className="text-copper-800">: </span>
            <span className="font-medium">{f.value?.trim() || "—"}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Ringkasan data krama dengan susunan mirip lembar Pipil/Pemasih (judul, data kepala,
 * tabel anggota) — HTML biasa, tanpa membuat PDF, sehingga ringan.
 */
export function KramaRingkasanCard({ krama }: { krama: KramaDetail }) {
  const isPipil = krama.klasifikasi_kode === "MIPIL";
  const meta = isPipil ? null : pemasihPrintMeta(krama.klasifikasi_kode);
  const officialTamiu = meta?.layout === "tamiu-official";
  const klasifikasi = krama.jenis_nama ?? krama.klasifikasi_nama;

  const judul = isPipil ? "PIPIL KULAWARGA KRAMA DESA ADAT" : (meta?.sheetTitle ?? klasifikasi);
  const nomor = isPipil
    ? `NPK. ${krama.nomor_kartu}`
    : `${meta?.nomorPrefix ?? "NPK"} . ${krama.nomor_kartu}`;

  const fields: Field[] = isPipil
    ? [
        { label: "Nama Pengarep", value: krama.kepala.nama_lengkap },
        { label: "Banjar Adat", value: krama.banjar_nama },
        { label: "Klasifikasi Krama", value: klasifikasi },
        { label: "Tempekan", value: krama.tempek_nama },
        { label: "Jenis Kelamin", value: formatJenisKelamin(krama.kepala.jenis_kelamin) },
        { label: "Arahan", value: krama.arahan_nama },
        {
          label: "Tempat & Tgl. Lahir",
          value: formatTempatTanggalLahir(krama.kepala.tempat_lahir, krama.kepala.tanggal_lahir),
        },
        { label: "Keterangan", value: krama.keterangan },
      ]
    : [
        { label: "Nama Pengajeg", value: krama.kepala.nama_lengkap },
        { label: "Klasifikasi", value: klasifikasi },
        { label: "Alamat", value: krama.alamat },
        { label: officialTamiu ? "Desa/Kel. Asal" : "Desa Adat Asal", value: krama.asal_desa_adat },
        { label: "RT/BTN", value: krama.rt_btn },
        { label: "Kecamatan Asal", value: krama.asal_kecamatan },
        { label: officialTamiu ? meta.labelTempek : "Tempek", value: krama.tempek_nama },
        { label: "Kabupaten Asal", value: krama.asal_kabupaten },
        { label: "Banjar Adat", value: krama.banjar_nama },
        ...(officialTamiu && meta.showProvinsiAsal
          ? [{ label: "Provinsi Asal", value: krama.asal_provinsi }]
          : []),
        ...(officialTamiu && meta.showAgamaPengajeg
          ? [{ label: "Agama", value: krama.kepala.agama }]
          : []),
      ];

  const columns = isPipil
    ? pipilTableColumns()
    : pemasihTableColumns(officialTamiu ? meta.nikColumnHeader : "NIKA", krama.klasifikasi_kode);
  const rows = krama.anggota_aktif.map((anggota, absIndex) => ({ anggota, absIndex }));
  const berlaku = hasMasaBerlakuTahun(krama.masa_berlaku_tahun) ? formatBerlakuSdKrama(krama) : "";

  return (
    <section className="rounded-lg border border-copper-300/75 bg-card shadow-sm overflow-hidden">
      <div className="border-b border-copper-300/90 bg-copper-100 px-4 py-2 text-center">
        <h3 className="font-bold tracking-tight text-copper-950">{judul}</h3>
        <p className="text-sm font-semibold text-copper-900">{nomor}</p>
      </div>
      <div className="space-y-3 p-4">
        <FieldGrid fields={fields} />
        {berlaku && (
          <p className="text-sm text-copper-800">
            Berlaku sampai: <strong>{berlaku}</strong>
          </p>
        )}
        <div className="overflow-x-auto rounded-md border border-copper-200">
          <table className="w-full min-w-[720px] border-collapse text-xs">
            <thead className="bg-copper-50">
              <tr>
                {columns.map((c) => (
                  <th
                    key={c.header}
                    className={`border-b border-copper-200 px-2 py-1.5 font-semibold text-copper-900 ${
                      c.align === "center" ? "text-center" : "text-left"
                    }`}
                    style={{ width: `${c.widthFrac * 100}%` }}
                  >
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-2 py-3 text-center text-muted">
                    Belum ada anggota aktif.
                  </td>
                </tr>
              ) : (
                rows.map((row, i) => (
                  <tr key={row.anggota.anggota_id} className="border-t border-copper-100 align-top">
                    {columns.map((c) => (
                      <td
                        key={c.header}
                        className={`px-2 py-1 ${c.align === "center" ? "text-center" : "text-left"}`}
                      >
                        {c.cell(i, row)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
