/**
 * Satu-satunya daftar migrasi skema database (Turso / file lokal).
 *
 * Dipakai di dua tempat:
 * - runtime API (`server/ensure-migrations.ts`) — database desa yang sudah berjalan;
 * - `npm run db:init` / `db:import` (`scripts/lib/db-tools.ts`) — database baru/impor.
 *
 * Setiap migrasi yang sudah jalan dicatat di tabel `schema_migrations`, jadi saat
 * runtime cukup satu query untuk tahu skema sudah mutakhir.
 *
 * Aturan menambah perubahan skema:
 * 1. Tambahkan entri BARU di akhir `MIGRATIONS` (id berurutan, jangan ubah entri lama).
 * 2. Tetap idempoten (cek kolom/tabel dulu): restore berkas `.db` lama menjalankan ulang
 *    semua migrasi yang belum tercatat di berkas itu.
 * 3. Jangan ubah `src/lib/db/schema.sql` maupun `src/lib/db/migrations.ts` — keduanya
 *    baseline beku (dijaga test `server/migrations.test.ts`).
 */

import { randomUUID } from "node:crypto";

export type MigrationDb = {
  execute(sql: string, args?: unknown[]): Promise<void>;
  select(sql: string, args?: unknown[]): Promise<Record<string, unknown>[]>;
};

export type Migration = {
  id: string;
  up(db: MigrationDb): Promise<void>;
};

async function tableHasColumn(db: MigrationDb, table: string, column: string): Promise<boolean> {
  const rows = await db.select(`PRAGMA table_info(${table})`);
  return rows.some((r) => String(r.name) === column);
}

async function ensureColumn(db: MigrationDb, table: string, column: string, ddl: string): Promise<void> {
  if (await tableHasColumn(db, table, column)) return;
  try {
    await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  } catch (err) {
    // Dua instance serverless bisa menambah kolom yang sama bersamaan.
    if (!/duplicate column/i.test(String((err as Error)?.message ?? err))) throw err;
  }
}

/** Migrasi cloud yang dulu dijalankan setiap cold start (isi `ensure-migrations.ts` lama). */
async function cloudBaseline(db: MigrationDb): Promise<void> {
  // Pengingat setoran: kontak WhatsApp Tim Kasukretan
  await ensureColumn(db, "tim_kasukretan", "nomor_kontak", "TEXT");

  // Tim Bantuan (toggle desa + tipe anggota)
  await ensureColumn(db, "desa_adat", "tim_bantuan_aktif", "INTEGER NOT NULL DEFAULT 0");
  await ensureColumn(db, "tim_kasukretan", "tipe", "TEXT NOT NULL DEFAULT 'banjar'");

  // Kartu tanda pengenal Tim Kasukretan
  await ensureColumn(db, "tim_kasukretan", "nomor_pengenal", "TEXT");
  await ensureColumn(db, "tim_kasukretan", "foto_url", "TEXT");
  await ensureColumn(db, "tim_kasukretan", "aktif", "INTEGER NOT NULL DEFAULT 1");
  // Normalisasi string kosong → NULL agar UNIQUE index aman
  await db.execute(
    `UPDATE tim_kasukretan SET nomor_pengenal = NULL
     WHERE nomor_pengenal IS NOT NULL AND trim(nomor_pengenal) = ''`
  );
  const desaRows = await db.select(`SELECT kode_desa_adat FROM desa_adat LIMIT 1`);
  const kodeRaw = String(desaRows[0]?.kode_desa_adat ?? "").replace(/\D/g, "");
  const kodeDesa = (kodeRaw.length >= 4 ? kodeRaw.slice(0, 4) : kodeRaw.padStart(4, "0")) || "0000";
  const allTim = await db.select(
    `SELECT id, nomor_pengenal FROM tim_kasukretan ORDER BY created_at ASC, nama ASC`
  );
  let maxUrut = 0;
  for (const r of allTim) {
    const digits = String(r.nomor_pengenal ?? "").replace(/\D/g, "");
    if (!digits) continue;
    const urut = Number.parseInt(digits.slice(-3), 10);
    if (Number.isFinite(urut) && urut > maxUrut) maxUrut = urut;
  }
  for (const row of allTim) {
    const digits = String(row.nomor_pengenal ?? "").replace(/\D/g, "");
    const already = digits.length === 7 && digits.slice(0, 4) === kodeDesa;
    if (already) continue;
    let urut = digits ? Number.parseInt(digits.slice(-3), 10) : 0;
    if (!Number.isFinite(urut) || urut <= 0) {
      maxUrut += 1;
      urut = maxUrut;
    } else {
      maxUrut = Math.max(maxUrut, urut);
    }
    const nomor = `${kodeDesa}${String(urut).padStart(3, "0")}`;
    await db.execute(
      `UPDATE tim_kasukretan SET nomor_pengenal = ?, updated_at = datetime('now') WHERE id = ?`,
      [nomor, row.id]
    );
  }
  await db.execute(
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_tim_kasukretan_nomor_pengenal
     ON tim_kasukretan (nomor_pengenal)`
  );

  // Halaman publik cek tunggakan Paturunan (default off)
  await ensureColumn(db, "desa_adat", "cek_tunggakan_paturunan_publik", "INTEGER NOT NULL DEFAULT 0");

  // Nyada saat Dapukan: Balu Ngempu (pemilihan jenis mipil terpisah dari Nglintik)
  await ensureColumn(db, "desa_adat", "jenis_balu_ngempu_mipil_id", "TEXT");

  // Pencarian cepat nomor kartu
  await ensureColumn(db, "krama", "nomor_kartu_norm", "TEXT");
  await db.execute(
    `UPDATE krama SET nomor_kartu_norm = lower(replace(nomor_kartu, '-', ''))
     WHERE nomor_kartu_norm IS NULL OR nomor_kartu_norm = ''
        OR nomor_kartu_norm <> lower(replace(nomor_kartu, '-', ''))`
  );
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_krama_nomor_kartu_norm ON krama (nomor_kartu_norm)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_krama_status_banjar ON krama (status_krama, banjar_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_krama_kepala ON krama (kepala_penduduk_id)`);

  // Akun PIN portal krama (login /portal)
  await db.execute(
    `CREATE TABLE IF NOT EXISTS krama_portal (
      krama_id TEXT PRIMARY KEY REFERENCES krama(id) ON DELETE CASCADE,
      password_hash TEXT NOT NULL,
      aktif INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  );

  // Punia Kasukretan & Dana Kerjasama (uang di tangan petugas)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS penerimaan_dana_lain (
      id TEXT PRIMARY KEY,
      jenis TEXT NOT NULL,
      pos_pemasukan_id TEXT NOT NULL REFERENCES pos_pemasukan(id),
      jumlah REAL NOT NULL,
      tanggal TEXT NOT NULL,
      petugas_id TEXT REFERENCES tim_kasukretan(id),
      akun_keuangan_id TEXT REFERENCES akun_keuangan(id),
      keterangan TEXT,
      sumber_tipe TEXT NOT NULL,
      krama_id TEXT REFERENCES krama(id),
      lembaga_badan_id TEXT REFERENCES lembaga_badan(id),
      sumber_nama TEXT,
      kegiatan TEXT,
      mitra_jenis TEXT,
      jumlah_orang INTEGER,
      satuan_waktu TEXT,
      lama REAL,
      tarif_satuan REAL,
      setoran_id TEXT REFERENCES setoran(id),
      tanggal_setor TEXT,
      created_by TEXT REFERENCES user(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_penerimaan_dana_lain_setor ON penerimaan_dana_lain (setoran_id)`);
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_penerimaan_dana_lain_tanggal_setor ON penerimaan_dana_lain (tanggal_setor)`
  );
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_penerimaan_dana_lain_petugas ON penerimaan_dana_lain (petugas_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_penerimaan_dana_lain_tanggal ON penerimaan_dana_lain (tanggal)`);

  // Jejak hapus pembayaran (audit) — snapshot sebelum hard-delete
  await db.execute(`
    CREATE TABLE IF NOT EXISTS pembayaran_hapus_log (
      id TEXT PRIMARY KEY,
      sumber TEXT NOT NULL,
      pembayaran_id TEXT NOT NULL,
      tanggal_transaksi TEXT NOT NULL,
      jumlah REAL NOT NULL,
      uraian TEXT,
      krama_id TEXT,
      nomor_kartu TEXT,
      kepala_nama TEXT,
      petugas_id TEXT,
      petugas_nama TEXT,
      alasan_kode TEXT NOT NULL,
      alasan_teks TEXT NOT NULL,
      dihapus_oleh_petugas_id TEXT,
      dihapus_oleh_user_id TEXT,
      dihapus_oleh_nama TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_pembayaran_hapus_log_created ON pembayaran_hapus_log (created_at)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_pembayaran_hapus_log_petugas ON pembayaran_hapus_log (petugas_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_pembayaran_hapus_log_sumber ON pembayaran_hapus_log (sumber)`);

  // Plafon Tim Bantuan terpisah
  await db.execute(`
    CREATE TABLE IF NOT EXISTS kas_tim_bantuan_alokasi (
      id TEXT PRIMARY KEY,
      pos_biaya_id TEXT NOT NULL UNIQUE REFERENCES pos_biaya(id),
      persen REAL NOT NULL,
      urutan INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  const bantuanAlokasiCount = await db.select(`SELECT COUNT(*) as c FROM kas_tim_bantuan_alokasi`);
  if (Number(bantuanAlokasiCount[0]?.c ?? 0) === 0) {
    const dariUtama = await db.select(
      `SELECT pos_biaya_id, persen, urutan FROM kas_dudukan_alokasi ORDER BY urutan`
    );
    for (const row of dariUtama) {
      await db.execute(
        `INSERT INTO kas_tim_bantuan_alokasi (id, pos_biaya_id, persen, urutan, created_at)
         VALUES (?, ?, ?, ?, datetime('now'))`,
        [randomUUID(), String(row.pos_biaya_id), Number(row.persen) || 0, Number(row.urutan) || 0]
      );
    }
  }
  await ensureColumn(db, "transaksi_pengeluaran", "plafon_pool", "TEXT NOT NULL DEFAULT 'utama'");

  // Kelompok + Tunai Dana Tim Bantuan
  const kelompokTimBantuan = await db.select(
    `SELECT id FROM akun_keuangan WHERE jenis = 'dana_tim_bantuan' AND is_kelompok = 1 LIMIT 1`
  );
  let kelompokTimBantuanId = String(kelompokTimBantuan[0]?.id ?? "");
  if (!kelompokTimBantuanId) {
    kelompokTimBantuanId = randomUUID();
    await db.execute(
      `INSERT INTO akun_keuangan (id, nama, jenis, urutan, is_kelompok, aktif, created_at)
       VALUES (?, 'Dana Tim Bantuan', 'dana_tim_bantuan', 4, 1, 1, datetime('now'))`,
      [kelompokTimBantuanId]
    );
  }
  const tunaiTimBantuan = await db.select(
    `SELECT id FROM akun_keuangan
     WHERE parent_akun_id = ? AND jenis = 'dana_tim_bantuan' AND COALESCE(is_kelompok, 0) = 0
     ORDER BY urutan, nama LIMIT 1`,
    [kelompokTimBantuanId]
  );
  if (!tunaiTimBantuan[0]) {
    await db.execute(
      `INSERT INTO akun_keuangan (id, nama, jenis, urutan, is_kelompok, parent_akun_id, aktif, created_at)
       VALUES (?, 'Dana Tim Bantuan - Tunai', 'dana_tim_bantuan', 1, 0, ?, 1, datetime('now'))`,
      [randomUUID(), kelompokTimBantuanId]
    );
  }
}

/**
 * Objek yang dulu hanya dibuat migrasi desktop (`src/lib/db/migrations.ts`) saat
 * `db:init`/`db:import`. Database desa yang diimpor sebelum objek itu ditambahkan
 * tidak pernah mendapatkannya — migrasi ini menyusulkannya.
 */
async function paritasSkemaDesktop(db: MigrationDb): Promise<void> {
  await ensureColumn(db, "desa_adat", "charge_biaya_admin_pemasih", "INTEGER NOT NULL DEFAULT 0");
  for (const table of ["pos_biaya", "pos_pemasukan"]) {
    await ensureColumn(db, table, "kelompok_akun", "TEXT");
    await ensureColumn(db, table, "is_system", "INTEGER NOT NULL DEFAULT 0");
  }
  await ensureColumn(db, "krama", "biaya_terbit_transaksi_id", "TEXT");
  await ensureColumn(db, "pemasih_perpanjangan_riwayat", "tarif_nominal", "REAL");
  await ensureColumn(db, "pemasih_perpanjangan_riwayat", "transaksi_pemasukan_id", "TEXT");

  // Setoran petugas → bendahara
  await ensureColumn(db, "user", "tim_kasukretan_id", "TEXT REFERENCES tim_kasukretan(id)");
  await db.execute(
    `CREATE TABLE IF NOT EXISTS setoran (
      id TEXT PRIMARY KEY,
      petugas_id TEXT REFERENCES tim_kasukretan(id),
      tanggal TEXT NOT NULL,
      total REAL NOT NULL,
      keterangan TEXT,
      diterima_oleh TEXT REFERENCES user(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  );
  for (const table of ["paturunan_pembayaran", "dudukan_pembayaran"]) {
    await ensureColumn(db, table, "setoran_id", "TEXT");
    await ensureColumn(db, table, "tanggal_setor", "TEXT");
  }

  await db.execute(`CREATE TABLE IF NOT EXISTS app_sync_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
  await db.execute(
    `CREATE TABLE IF NOT EXISTS ringkasan_cache (
      kunci TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`
  );

  const indexes = [
    `idx_paturunan_pembayaran_setoran ON paturunan_pembayaran (setoran_id)`,
    `idx_paturunan_pembayaran_tanggal_setor ON paturunan_pembayaran (tanggal_setor)`,
    `idx_dudukan_pembayaran_setoran ON dudukan_pembayaran (setoran_id)`,
    `idx_dudukan_pembayaran_tanggal_setor ON dudukan_pembayaran (tanggal_setor)`,
    `idx_krama_klasifikasi_status ON krama (klasifikasi_krama_id, status_krama)`,
    `idx_anggota_keluarga_krama_status ON anggota_keluarga (krama_id, status)`,
    `idx_paturunan_pembayaran_iuran_krama ON paturunan_pembayaran (iuran_id, krama_id)`,
    `idx_paturunan_pembayaran_tanggal ON paturunan_pembayaran (tanggal)`,
    `idx_dudukan_pembayaran_krama_periode ON dudukan_pembayaran (krama_id, tahun, bulan)`,
  ];
  for (const idx of indexes) await db.execute(`CREATE INDEX IF NOT EXISTS ${idx}`);
}

/**
 * Indeks tanggal untuk dashboard (aktivitas terbaru, pemasukan/pengeluaran bulan berjalan)
 * agar ORDER BY tanggal DESC LIMIT n dan filter periode tidak memindai seluruh tabel.
 */
async function indeksTanggalDashboard(db: MigrationDb): Promise<void> {
  const indexes = [
    `idx_dudukan_pembayaran_tanggal ON dudukan_pembayaran (tanggal)`,
    `idx_transaksi_pemasukan_tanggal ON transaksi_pemasukan (tanggal)`,
    `idx_transaksi_pengeluaran_tanggal ON transaksi_pengeluaran (tanggal)`,
    `idx_transaksi_pemasukan_pos_transaksi ON transaksi_pemasukan_pos (transaksi_id)`,
    `idx_transaksi_pengeluaran_pos_transaksi ON transaksi_pengeluaran_pos (transaksi_id)`,
  ];
  for (const idx of indexes) await db.execute(`CREATE INDEX IF NOT EXISTS ${idx}`);
}

/** Penanda PIN portal yang diganti sendiri oleh krama (tidak ditimpa PIN massal admin). */
async function pinPortalDiubahSendiri(db: MigrationDb): Promise<void> {
  await ensureColumn(db, "krama_portal", "pin_diubah_sendiri", "INTEGER NOT NULL DEFAULT 0");
}

/** Saklar desa: krama boleh mengunduh salinan digital (PDF) dari portal. Default aktif. */
async function portalUnduhSalinan(db: MigrationDb): Promise<void> {
  await ensureColumn(db, "desa_adat", "portal_unduh_salinan", "INTEGER NOT NULL DEFAULT 1");
}

/** Pengumuman & berita di portal krama + saklar desa (opt-in, default mati). */
async function pengumumanPortal(db: MigrationDb): Promise<void> {
  await ensureColumn(db, "desa_adat", "portal_pengumuman_aktif", "INTEGER NOT NULL DEFAULT 0");
  await db.execute(
    `CREATE TABLE IF NOT EXISTS pengumuman (
      id TEXT PRIMARY KEY,
      judul TEXT NOT NULL,
      isi TEXT NOT NULL,
      disematkan INTEGER NOT NULL DEFAULT 0,
      tanggal_terbit TEXT NOT NULL,
      tanggal_berakhir TEXT,
      aktif INTEGER NOT NULL DEFAULT 1,
      tautan TEXT,
      label_tautan TEXT,
      foto_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  );
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_pengumuman_terbit ON pengumuman (aktif, tanggal_terbit)`
  );
}

/**
 * Keringanan Dudukan bayar sekaligus: bayar N bulan → potong M bulan (keringanan otomatis).
 * Default nonaktif (potong = 0). Contoh: bayar 12, potong 2.
 */
async function keringananDudukanSekaligus(db: MigrationDb): Promise<void> {
  await ensureColumn(db, "desa_adat", "keringanan_dudukan_bulan_bayar", "INTEGER NOT NULL DEFAULT 12");
  await ensureColumn(db, "desa_adat", "keringanan_dudukan_bulan_potong", "INTEGER NOT NULL DEFAULT 0");
}

/**
 * Pembayaran petugas dari antrian offline yang saat sinkron ternyata sisa tagihannya
 * sudah lunas/lebih kecil: disimpan apa adanya, ditandai di sini untuk dicek admin.
 */
async function pembayaranPerluDicek(db: MigrationDb): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS pembayaran_perlu_dicek (
      id TEXT PRIMARY KEY,
      tabel TEXT NOT NULL,
      pembayaran_id TEXT NOT NULL,
      krama_id TEXT,
      petugas_id TEXT,
      jumlah REAL NOT NULL DEFAULT 0,
      sisa_saat_sinkron REAL,
      catatan TEXT,
      status TEXT NOT NULL DEFAULT 'baru',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_pembayaran_perlu_dicek_status ON pembayaran_perlu_dicek (status, created_at)`
  );
  await db.execute(
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_pembayaran_perlu_dicek_bayar ON pembayaran_perlu_dicek (tabel, pembayaran_id)`
  );
}

/**
 * Banjar melekat pada pembayaran Dudukan (jejak tidak ikut berpindah saat krama pindah banjar).
 * Data lama: banjar petugas; jika petugas "semua banjar" (Ketua/Sekretaris/Bendahara) atau kosong,
 * pakai banjar krama saat ini.
 */
async function banjarPadaPembayaranDudukan(db: MigrationDb): Promise<void> {
  await ensureColumn(db, "dudukan_pembayaran", "banjar_id", "TEXT");
  await db.execute(`
    UPDATE dudukan_pembayaran SET banjar_id = COALESCE(
      (SELECT t.banjar_id FROM tim_kasukretan t
        WHERE t.id = dudukan_pembayaran.petugas_id
          AND t.banjar_id IS NOT NULL
          AND LOWER(TRIM(t.jabatan)) NOT IN ('ketua', 'sekretaris', 'bendahara')
          AND LOWER(TRIM(t.jabatan)) NOT LIKE 'ketua %'
          AND LOWER(TRIM(t.jabatan)) NOT LIKE 'sekretaris %'
          AND LOWER(TRIM(t.jabatan)) NOT LIKE 'bendahara %'),
      (SELECT k.banjar_id FROM krama k WHERE k.id = dudukan_pembayaran.krama_id)
    )
    WHERE banjar_id IS NULL`);
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_dudukan_pembayaran_banjar ON dudukan_pembayaran (banjar_id)`
  );
}

/** Sama seperti 0009, untuk pembayaran Paturunan. */
async function banjarPadaPembayaranPaturunan(db: MigrationDb): Promise<void> {
  await ensureColumn(db, "paturunan_pembayaran", "banjar_id", "TEXT");
  await db.execute(`
    UPDATE paturunan_pembayaran SET banjar_id = COALESCE(
      (SELECT t.banjar_id FROM tim_kasukretan t
        WHERE t.id = paturunan_pembayaran.petugas_id
          AND t.banjar_id IS NOT NULL
          AND LOWER(TRIM(t.jabatan)) NOT IN ('ketua', 'sekretaris', 'bendahara')
          AND LOWER(TRIM(t.jabatan)) NOT LIKE 'ketua %'
          AND LOWER(TRIM(t.jabatan)) NOT LIKE 'sekretaris %'
          AND LOWER(TRIM(t.jabatan)) NOT LIKE 'bendahara %'),
      (SELECT k.banjar_id FROM krama k WHERE k.id = paturunan_pembayaran.krama_id)
    )
    WHERE banjar_id IS NULL`);
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_paturunan_pembayaran_banjar ON paturunan_pembayaran (banjar_id)`
  );
}

/** Urutan tetap. Tambahkan migrasi baru HANYA di akhir. */
export const MIGRATIONS: readonly Migration[] = [
  { id: "0001-cloud-baseline", up: cloudBaseline },
  { id: "0002-paritas-skema-desktop", up: paritasSkemaDesktop },
  { id: "0003-indeks-tanggal-dashboard", up: indeksTanggalDashboard },
  { id: "0004-pin-portal-diubah-sendiri", up: pinPortalDiubahSendiri },
  { id: "0005-portal-unduh-salinan", up: portalUnduhSalinan },
  { id: "0006-pengumuman", up: pengumumanPortal },
  { id: "0007-keringanan-dudukan-bayar-sekaligus", up: keringananDudukanSekaligus },
  { id: "0008-pembayaran-perlu-dicek", up: pembayaranPerluDicek },
  { id: "0009-banjar-pada-pembayaran-dudukan", up: banjarPadaPembayaranDudukan },
  { id: "0010-banjar-pada-pembayaran-paturunan", up: banjarPadaPembayaranPaturunan },
];

const CREATE_TRACKING_SQL = `CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
)`;

async function appliedIds(db: MigrationDb): Promise<Set<string>> {
  try {
    const rows = await db.select(`SELECT id FROM schema_migrations`);
    return new Set(rows.map((r) => String(r.id)));
  } catch (err) {
    if (!/no such table/i.test(String((err as Error)?.message ?? err))) throw err;
    await db.execute(CREATE_TRACKING_SQL);
    return new Set();
  }
}

/** Jalankan migrasi yang belum tercatat. Mengembalikan id migrasi yang baru dijalankan. */
export async function runMigrations(db: MigrationDb, migrations: readonly Migration[] = MIGRATIONS): Promise<string[]> {
  const done = await appliedIds(db);
  const ran: string[] = [];
  for (const m of migrations) {
    if (done.has(m.id)) continue;
    await m.up(db);
    await db.execute(`INSERT OR IGNORE INTO schema_migrations (id) VALUES (?)`, [m.id]);
    ran.push(m.id);
  }
  return ran;
}
