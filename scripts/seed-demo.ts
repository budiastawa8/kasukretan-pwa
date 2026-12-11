/**
 * Seed data DUMMY untuk rekaman video promosi (desa demo). Hanya untuk DB lokal.
 *   TURSO_DATABASE_URL=file:./data/demo.db JWT_SECRET=... npm run db:init
 *   TURSO_DATABASE_URL=file:./data/demo.db JWT_SECRET=... npx tsx scripts/seed-demo.ts
 * Login: admin / demo1234 · petugas: petugas1 / demo1234 · portal krama: nomor kartu + PIN 1234
 */
import "./load-env.js";
import bcrypt from "bcryptjs";
import { randomUUID as uuid } from "node:crypto";
import { openTarget } from "./lib/db-tools.js";

const { client: db, url } = await openTarget();
if (!url.startsWith("file:")) {
  console.error(`[seed-demo] DITOLAK: target bukan file lokal (${url}).`);
  process.exit(1);
}
console.log(`[seed-demo] target: ${url}`);
const n = Number((await db.execute("SELECT COUNT(*) n FROM krama")).rows[0].n);
if (n > 0) {
  console.error("[seed-demo] DITOLAK: database sudah berisi krama. Pakai file baru.");
  process.exit(1);
}

const now = new Date();
const tahun = now.getFullYear();
const pad = (v: number, l: number) => String(v).padStart(l, "0");
const tgl = (bln: number, hari: number) => `${tahun}-${pad(bln, 2)}-${pad(hari, 2)}`;
const hash = await bcrypt.hash("demo1234", 10);
const pinHash = await bcrypt.hash("1234", 10);
const ex = (sql: string, args: (string | number | null)[] = []) => db.execute({ sql, args });

// Desa
const desa = (await ex("SELECT id FROM desa_adat LIMIT 1")).rows[0].id as string;
await ex(
  `UPDATE desa_adat SET kode_kabupaten='51', nama_kabupaten='Kabupaten Contoh', kode_kecamatan='01',
   nama_kecamatan='Kecamatan Contoh', kode_desa_adat='0001', nama_desa_adat='Desa Adat Dauh Pura (Demo)',
   alamat_desa_adat='Jl. Pura Desa No. 1, Bali', bandesa_nama='I Wayan Contoh', bandesa_jabatan='Bendesa Adat',
   panyarikan_nama='I Made Contoh', panyarikan_jabatan='Penyarikan', patengen_nama='Ni Luh Contoh',
   patengen_jabatan='Patengen' WHERE id=?`,
  [desa]
);

// Banjar & tempek
const banjar = [
  { id: uuid(), nama: "Banjar Dauh", kode: "01" },
  { id: uuid(), nama: "Banjar Kaja", kode: "02" },
];
for (const b of banjar) {
  await ex("INSERT INTO banjar (id, desa_adat_id, nama, kode) VALUES (?,?,?,?)", [b.id, desa, b.nama, b.kode]);
  await ex("INSERT INTO tempek (id, banjar_id, nama, kode) VALUES (?,?,?,?)", [uuid(), b.id, "Tempek 1", "1"]);
}

// Jenis, iuran
const jenisMipil = uuid();
await ex(
  "INSERT INTO jenis_krama_mipil (id, nama, kode, paturunan_persen, masa_berlaku_tahun) VALUES (?,?,?,?,?)",
  [jenisMipil, "Krama Mipil Penuh", "PENUH", 100, null]
);
const iuran = uuid();
await ex("INSERT INTO iuran_paturunan (id, nama, nominal, keterangan) VALUES (?,?,?,?)", [
  iuran, `Paturunan ${tahun}`, 150000, "Iuran dummy untuk demo",
]);

// Akun keuangan
const akunDudukan = (await ex("SELECT id FROM akun_keuangan WHERE jenis='kas_dudukan' AND is_kelompok=0 LIMIT 1")).rows[0].id as string;
const akunPaturunan = (await ex("SELECT id FROM akun_keuangan WHERE jenis='kas_paturunan' AND is_kelompok=0 LIMIT 1")).rows[0].id as string;

// Petugas
const petugas: string[] = [];
for (const [i, nama] of ["I Ketut Petugas", "Ni Komang Petugas"].entries()) {
  const id = uuid();
  petugas.push(id);
  await ex(
    "INSERT INTO tim_kasukretan (id, nama, banjar_id, jabatan, nomor_kontak, tipe, nomor_pengenal) VALUES (?,?,?,?,?,?,?)",
    [id, nama, banjar[i].id, "Petugas Pemungut", `08123456000${i}`, "banjar", pad(i + 1, 3)]
  );
  await ex(
    "INSERT INTO user (id, username, password_hash, peran, nama, must_change_password, tim_kasukretan_id) VALUES (?,?,?,?,?,0,?)",
    [uuid(), `petugas${i + 1}`, hash, "petugas", nama, id]
  );
}

// Admin: password dikenal, tanpa paksa ganti
await ex("UPDATE user SET password_hash=?, must_change_password=0 WHERE username='admin'", [hash]);

// Krama Mipil dummy
const klasMipil = (await ex("SELECT id FROM klasifikasi_krama WHERE kode='MIPIL'")).rows[0].id as string;
const namaL = ["I Wayan Arta", "I Made Sudira", "I Nyoman Karta", "I Ketut Wirya", "I Gede Santika", "I Putu Darma", "I Komang Yasa", "I Kadek Merta", "I Wayan Sutama", "I Made Widana"];
const namaP = ["Ni Luh Sari", "Ni Made Ayu", "Ni Nyoman Dewi", "Ni Ketut Rini", "Ni Putu Sinta", "Ni Komang Laksmi", "Ni Kadek Wati", "Ni Wayan Puspa", "Ni Made Sekar", "Ni Luh Indah"];
const kramaIds: string[] = [];
for (let i = 0; i < 20; i++) {
  const b = banjar[i % 2];
  const urut = Math.floor(i / 2) + 1;
  const nomor = `5101${"0001"}${b.kode}${pad(urut, 4)}`;
  const kid = uuid();
  const kepala = uuid();
  const istri = uuid();
  const fakeNik = (k: number) => `000000${pad(i * 10 + k, 10)}`;
  await ex(
    `INSERT INTO penduduk (id, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir, status_kawin, pekerjaan, nik_kependudukan, nik_atau_nika, agama)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [kepala, namaL[i % 10] + (i >= 10 ? " Jr." : ""), "L", "Denpasar", `19${70 + (i % 25)}-0${(i % 9) + 1}-15`, "Kawin", "Petani", fakeNik(1), `${nomor}01`, "Hindu"]
  );
  await ex(
    `INSERT INTO penduduk (id, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir, status_kawin, pekerjaan, nik_kependudukan, nik_atau_nika, agama)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [istri, namaP[i % 10], "P", "Denpasar", `19${73 + (i % 25)}-0${(i % 9) + 1}-20`, "Kawin", "Ibu Rumah Tangga", fakeNik(2), `${nomor}02`, "Hindu"]
  );
  await ex(
    `INSERT INTO krama (id, nomor_kartu, nomor_kartu_norm, jenis_kartu, desa_adat_id, banjar_id, alamat, klasifikasi_krama_id,
       jenis_krama_mipil_id, kepala_penduduk_id, tanggal_terdaftar, nomor_kontak)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [kid, nomor, nomor.toLowerCase(), "NPK", desa, b.id, `Jl. Contoh No. ${i + 1}`, klasMipil, jenisMipil, kepala, tgl(1, 5), `0812000000${pad(i, 2)}`]
  );
  await ex(
    `INSERT INTO anggota_keluarga (id, krama_id, penduduk_id, status_keluarga, urut_dalam_keluarga, nika, masuk_pada)
     VALUES (?,?,?,?,?,?,?)`,
    [uuid(), kid, kepala, "Pengarep", 1, `${nomor}01`, tgl(1, 5)]
  );
  await ex(
    `INSERT INTO anggota_keluarga (id, krama_id, penduduk_id, status_keluarga, urut_dalam_keluarga, nika, masuk_pada)
     VALUES (?,?,?,?,?,?,?)`,
    [uuid(), kid, istri, "Istri", 2, `${nomor}02`, tgl(1, 5)]
  );
  kramaIds.push(kid);
  if (i < 3) await ex("INSERT INTO krama_portal (krama_id, password_hash, pin_diubah_sendiri) VALUES (?,?,0)", [kid, pinHash]);
  if (i % 2 === 0) await ex("UPDATE penomoran_kartu_counter SET urutan_terakhir=urutan_terakhir WHERE banjar_id=?", [b.id]);
}
for (const b of banjar) {
  await ex("INSERT OR REPLACE INTO penomoran_kartu_counter (id, desa_adat_id, banjar_id, urutan_terakhir) VALUES (?,?,?,?)", [uuid(), desa, b.id, 10]);
}

// Pembayaran dummy: paturunan (10 pertama lunas), dudukan (Jan–3 bulan untuk 12 krama)
for (let i = 0; i < 10; i++) {
  await ex(
    "INSERT INTO paturunan_pembayaran (id, krama_id, iuran_id, jenis, jumlah, tanggal, petugas_id, akun_keuangan_id) VALUES (?,?,?,?,?,?,?,?)",
    [uuid(), kramaIds[i], iuran, "wajib", 150000, tgl(2, 1 + i), petugas[i % 2], akunPaturunan]
  );
}
for (let i = 0; i < 12; i++) {
  for (let bln = 1; bln <= 3; bln++) {
    await ex(
      "INSERT INTO dudukan_pembayaran (id, krama_id, tahun, bulan, jumlah, tanggal, petugas_id, akun_keuangan_id, jenis_nama) VALUES (?,?,?,?,?,?,?,?,?)",
      [uuid(), kramaIds[i], tahun, bln, 25000, tgl(bln, 10), petugas[i % 2], akunDudukan, "Krama Mipil Penuh"]
    );
  }
}

// Setoran: tandai semua pembayaran lama sudah disetor agar tak muncul peringatan "uang di tangan"
const adminId = (await ex("SELECT id FROM user WHERE username='admin'")).rows[0].id as string;
for (const p of petugas) {
  const sid = uuid();
  const tot =
    Number((await ex("SELECT COALESCE(SUM(jumlah),0) t FROM paturunan_pembayaran WHERE petugas_id=?", [p])).rows[0].t) +
    Number((await ex("SELECT COALESCE(SUM(jumlah),0) t FROM dudukan_pembayaran WHERE petugas_id=?", [p])).rows[0].t);
  await ex("INSERT INTO setoran (id, petugas_id, tanggal, total, keterangan, diterima_oleh) VALUES (?,?,?,?,?,?)", [
    sid, p, tgl(3, 31), tot, "Setoran dummy", adminId,
  ]);
  await ex("UPDATE paturunan_pembayaran SET setoran_id=?, tanggal_setor=? WHERE petugas_id=?", [sid, tgl(3, 31), p]);
  await ex("UPDATE dudukan_pembayaran SET setoran_id=?, tanggal_setor=? WHERE petugas_id=?", [sid, tgl(3, 31), p]);
}

const hit = Number((await ex("SELECT COUNT(*) n FROM krama")).rows[0].n);
console.log(`[seed-demo] selesai: ${hit} krama, 2 banjar, 2 petugas.`);
db.close();
