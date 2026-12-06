/**
 * Panel backup lokal: halaman web di komputer ini (http://127.0.0.1:4310) untuk
 * mengatur dan menjalankan backup database desa tanpa mengedit berkas.
 *
 *   npm run panel-backup        (atau klik dua kali "Panel Backup.bat")
 *
 * Memakai scripts/backup-lokal.ts dan scripts/backup-lokal.local.json. Hanya bisa diakses
 * dari komputer ini; token database tidak pernah dikirim ke browser.
 */
import { spawn, execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { slugDesa } from "./lib/backup-crypto.js";

const PORT = Number(process.env.PANEL_PORT ?? 4310);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG = join(ROOT, "scripts", "backup-lokal.local.json");
const TASK = "Kasukretan Backup Harian";
const TSX_CLI = join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");

type DesaEntry = { desa: string; env?: string; url?: string; token?: string };
type Config = { folder: string; desa: DesaEntry[]; satuBerkas?: boolean };

const bacaTeks = (p: string) => readFileSync(p, "utf8").replace(/^\uFEFF/, "");

function bacaConfig(): Config {
  if (!existsSync(CONFIG)) return { folder: "E:\\Backup Kasukretan", desa: [], satuBerkas: true };
  return JSON.parse(bacaTeks(CONFIG)) as Config;
}

/** Bentuk aman untuk browser: tanpa token. */
function configAman(c: Config) {
  return {
    folder: c.folder,
    satuBerkas: !!c.satuBerkas,
    desa: c.desa.map((d) => ({
      desa: d.desa,
      sumber: d.env ? "env" : "url",
      env: d.env ?? "",
      url: d.url ?? "",
      adaToken: !!d.token,
    })),
  };
}

function simpanConfig(body: any): void {
  const lama = bacaConfig();
  const folder = String(body?.folder ?? "").trim();
  if (!folder) throw new Error("Folder tujuan wajib diisi.");
  if (!Array.isArray(body?.desa) || body.desa.length === 0) throw new Error("Tambahkan minimal satu desa.");
  const nama = new Set<string>();
  const desa: DesaEntry[] = body.desa.map((d: any) => {
    const n = slugDesa(String(d.desa ?? ""));
    if (!n) throw new Error("Nama desa wajib diisi.");
    if (nama.has(n)) throw new Error(`Nama desa ganda: ${n}`);
    nama.add(n);
    if (d.sumber === "env") {
      const env = String(d.env ?? "").trim();
      if (!env) throw new Error(`${n}: isi nama berkas .env`);
      return { desa: n, env };
    }
    const url = String(d.url ?? "").trim();
    if (!url) throw new Error(`${n}: URL database wajib diisi`);
    // Token kosong = pertahankan token lama desa ini.
    const token = String(d.token ?? "").trim() || lama.desa.find((x) => x.desa === n)?.token;
    if (!token) throw new Error(`${n}: token database wajib diisi`);
    return { desa: n, url, token };
  });
  mkdirSync(dirname(CONFIG), { recursive: true });
  writeFileSync(CONFIG, JSON.stringify({ folder, satuBerkas: !!body.satuBerkas, desa }, null, 2) + "\n");
}

// ---------- menjalankan backup ----------
let proses: { mulai: number; keluaran: string } | null = null;
let hasilTerakhir: { selesai: number; kode: number | null } | null = null;

function jalankanBackup(): boolean {
  if (proses) return false;
  const p = spawn(process.execPath, [TSX_CLI, "scripts/backup-lokal.ts"], { cwd: ROOT, windowsHide: true });
  proses = { mulai: Date.now(), keluaran: "" };
  const tambah = (b: Buffer) => {
    if (proses) proses.keluaran = (proses.keluaran + b.toString("utf8")).slice(-8000);
  };
  p.stdout.on("data", tambah);
  p.stderr.on("data", tambah);
  p.on("close", (kode) => {
    hasilTerakhir = { selesai: Date.now(), kode };
    proses = null;
  });
  return true;
}

// ---------- status dari backup.log ----------
function statusLog(folder: string) {
  const path = join(folder, "backup.log");
  if (!existsSync(path)) return { ada: false, baris: [] as string[], terakhir: "", perDesa: {} as Record<string, string> };
  const baris = bacaTeks(path).split(/\r?\n/).filter(Boolean);
  const perDesa: Record<string, string> = {};
  for (const b of baris) {
    const m = b.match(/^\[(.+?)\] (OK|GAGAL)\s+([^:]+):/);
    if (m) perDesa[m[3]] = `${m[2]} · ${m[1]}`;
  }
  const selesai = [...baris].reverse().find((b) => /SELESAI/.test(b)) ?? "";
  return { ada: true, baris: baris.slice(-40), terakhir: selesai, perDesa };
}

function ukuranBerkas(c: Config) {
  const out: Record<string, string> = {};
  for (const d of c.desa) {
    const p = c.satuBerkas ? join(c.folder, d.desa, `${d.desa}.db`) : "";
    if (p && existsSync(p)) out[d.desa] = `${(statSync(p).size / 1024 / 1024).toFixed(1)} MB`;
  }
  return out;
}

// ---------- jadwal (Windows Task Scheduler) ----------
function ps(script: string): Promise<{ kode: number; keluar: string }> {
  return new Promise((res) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script],
      { windowsHide: true },
      (err, stdout, stderr) =>
        res({ kode: err ? ((err as any).code ?? 1) : 0, keluar: (stdout + stderr).trim() })
    );
  });
}

async function statusJadwal(): Promise<{ aktif: boolean; jam: string }> {
  const r = await ps(
    `$t = Get-ScheduledTask -TaskName '${TASK}' -ErrorAction SilentlyContinue; if ($t) { $t.Triggers[0].StartBoundary }`
  );
  const m = r.keluar.match(/T(\d{2}:\d{2})/);
  return m ? { aktif: true, jam: m[1] } : { aktif: false, jam: "00:30" };
}

async function aturJadwal(aktif: boolean, jam: string): Promise<void> {
  if (!aktif) {
    await ps(`Unregister-ScheduledTask -TaskName '${TASK}' -Confirm:$false -ErrorAction SilentlyContinue`);
    return;
  }
  if (!/^\d{2}:\d{2}$/.test(jam)) throw new Error("Jam tidak valid.");
  const q = (s: string) => s.replace(/'/g, "''");
  const log = join(readConfigFolder(), "task-output.log");
  const arg = `-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '${q(ROOT)}'; & '${q(process.execPath)}' '${q(TSX_CLI)}' scripts/backup-lokal.ts *> '${q(log)}'"`;
  const r = await ps(
    `$a = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '${arg.replace(/'/g, "''")}' -WorkingDirectory '${q(ROOT)}';` +
      `$tr = New-ScheduledTaskTrigger -Daily -At '${jam}';` +
      `$s = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries;` +
      `Register-ScheduledTask -TaskName '${TASK}' -Action $a -Trigger $tr -Settings $s -Force | Out-Null`
  );
  if (r.kode !== 0) throw new Error(`Gagal memasang jadwal: ${r.keluar.slice(0, 200)}`);
}

function readConfigFolder(): string {
  return bacaConfig().folder;
}

// ---------- HTTP ----------
function kirim(res: ServerResponse, kode: number, data: unknown, tipe = "application/json; charset=utf-8") {
  res.writeHead(kode, { "Content-Type": tipe, "Cache-Control": "no-store" });
  res.end(typeof data === "string" ? data : JSON.stringify(data));
}

function bacaBody(req: IncomingMessage): Promise<any> {
  return new Promise((ok, gagal) => {
    let s = "";
    req.on("data", (c) => {
      s += c;
      if (s.length > 1e6) req.destroy();
    });
    req.on("end", () => {
      try {
        ok(s ? JSON.parse(s) : {});
      } catch {
        gagal(new Error("Data tidak valid."));
      }
    });
  });
}

const server = createServer(async (req, res) => {
  try {
    // Hanya dari komputer ini (cegah DNS rebinding & permintaan lintas situs).
    const host = req.headers.host ?? "";
    if (host !== `127.0.0.1:${PORT}` && host !== `localhost:${PORT}`) return kirim(res, 403, { error: "Ditolak." });
    if (req.method === "POST") {
      const o = req.headers.origin;
      if (o && o !== `http://${host}`) return kirim(res, 403, { error: "Ditolak." });
    }
    const path = (req.url ?? "/").split("?")[0];

    if (req.method === "GET" && path === "/") return kirim(res, 200, HALAMAN, "text/html; charset=utf-8");

    if (req.method === "GET" && path === "/api/status") {
      const c = bacaConfig();
      return kirim(res, 200, {
        config: configAman(c),
        log: statusLog(c.folder),
        ukuran: ukuranBerkas(c),
        jadwal: await statusJadwal(),
        berjalan: proses ? { detik: Math.round((Date.now() - proses.mulai) / 1000), keluaran: proses.keluaran } : null,
        hasil: hasilTerakhir,
        sudahDiatur: existsSync(CONFIG),
      });
    }
    if (req.method === "POST" && path === "/api/simpan") {
      simpanConfig(await bacaBody(req));
      return kirim(res, 200, { ok: true });
    }
    if (req.method === "POST" && path === "/api/jalankan") {
      if (!existsSync(CONFIG)) throw new Error("Simpan pengaturan dulu.");
      return kirim(res, 200, { ok: jalankanBackup() });
    }
    if (req.method === "POST" && path === "/api/jadwal") {
      const b = await bacaBody(req);
      await aturJadwal(!!b.aktif, String(b.jam ?? "00:30"));
      return kirim(res, 200, { ok: true });
    }
    if (req.method === "POST" && path === "/api/buka-folder") {
      const f = bacaConfig().folder;
      mkdirSync(f, { recursive: true });
      spawn("explorer.exe", [f], { detached: true, stdio: "ignore" }).unref();
      return kirim(res, 200, { ok: true });
    }
    kirim(res, 404, { error: "Tidak ditemukan." });
  } catch (err) {
    kirim(res, 400, { error: err instanceof Error ? err.message : "Terjadi kesalahan." });
  }
});

server.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code === "EADDRINUSE") {
    console.log(`Panel sudah terbuka di http://127.0.0.1:${PORT}`);
    spawn("cmd", ["/c", "start", "", `http://127.0.0.1:${PORT}`], { detached: true, stdio: "ignore" }).unref();
    process.exit(0);
  }
  throw e;
});
server.listen(PORT, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${PORT}`;
  console.log(`Panel Backup Kasukretan: ${url}\nTutup jendela ini untuk menghentikan panel.`);
  if (!process.argv.includes("--tanpa-browser"))
    spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
});

// ---------- halaman ----------
const HALAMAN = /* html */ `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Panel Backup Kasukretan</title>
<style>
:root{--c:#9a5b34;--bg:#faf6f1;--b:#e3d6c8}
*{box-sizing:border-box}body{font:15px system-ui,sans-serif;margin:0;background:var(--bg);color:#2b2118}
main{max-width:860px;margin:0 auto;padding:20px}h1{font-size:22px;margin:0 0 4px}
.card{background:#fff;border:1px solid var(--b);border-radius:12px;padding:16px;margin:14px 0}
h2{font-size:16px;margin:0 0 10px}button{font:inherit;border:1px solid var(--c);background:#fff;color:var(--c);padding:8px 14px;border-radius:8px;cursor:pointer}
button.p{background:var(--c);color:#fff}button:disabled{opacity:.5;cursor:wait}
input,select{font:inherit;padding:7px 9px;border:1px solid var(--b);border-radius:8px;width:100%}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.row>*{flex:1 1 140px}.row>button{flex:0 0 auto}
table{width:100%;border-collapse:collapse}td,th{padding:6px 4px;text-align:left;border-bottom:1px solid var(--b);vertical-align:top}
.ok{color:#1c7a3b;font-weight:600}.bad{color:#b3261e;font-weight:600}.muted{color:#7a6a5b;font-size:13px}
pre{background:#2b2118;color:#f3e9dd;padding:10px;border-radius:8px;max-height:220px;overflow:auto;font-size:12.5px;white-space:pre-wrap}
#pesan{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:#2b2118;color:#fff;padding:10px 16px;border-radius:8px;display:none}
label.k{display:flex;gap:8px;align-items:center}label.k input{width:auto}
</style></head><body><main>
<h1>Panel Backup Kasukretan</h1>
<div class="muted">Cadangan database semua desa ke komputer ini. Biarkan jendela hitam tetap terbuka selama panel dipakai.</div>

<div class="card"><h2>Status</h2><div id="status">Memuat…</div>
<div class="row" style="margin-top:12px"><button class="p" id="jalan">Backup sekarang</button><button id="folder">Buka folder backup</button></div>
<pre id="live" style="display:none"></pre></div>

<div class="card"><h2>Jadwal otomatis harian</h2>
<div class="row"><label class="k"><input type="checkbox" id="jAktif"> Jalankan otomatis tiap hari pukul</label><input type="time" id="jJam" value="00:30"><button id="jSimpan">Terapkan</button></div>
<div class="muted" style="margin-top:6px">Jika komputer mati pada jamnya, backup jalan begitu komputer dinyalakan.</div></div>

<div class="card"><h2>Pengaturan</h2>
<div class="row"><div><div class="muted">Folder tujuan</div><input id="folderIn" placeholder="E:\\Backup Kasukretan"></div></div>
<label class="k" style="margin:10px 0"><input type="checkbox" id="satu"> Hemat ruang: satu berkas per desa, ditimpa tiap hari (tanpa riwayat)</label>
<h2 style="margin-top:14px">Daftar desa</h2><table id="tbl"></table>
<div class="row" style="margin-top:10px"><button id="tambah">+ Tambah desa</button><button class="p" id="simpan">Simpan pengaturan</button></div></div>

<div class="card"><h2>Catatan terakhir</h2><pre id="log">-</pre></div>
</main><div id="pesan"></div>
<script>
const $=id=>document.getElementById(id);let desa=[],pernahIsi=false;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function pesan(t){const p=$('pesan');p.textContent=t;p.style.display='block';setTimeout(()=>p.style.display='none',3500)}
async function api(u,b){const r=await fetch(u,b?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}:{});const j=await r.json();if(!r.ok)throw new Error(j.error||'Gagal');return j}
function gambarDesa(){$('tbl').innerHTML='<tr><th>Nama desa</th><th>Sumber koneksi</th><th>Data koneksi</th><th></th></tr>'+desa.map((d,i)=>
'<tr><td><input data-i="'+i+'" data-f="desa" value="'+esc(d.desa)+'" placeholder="mis. baluk"></td>'+
'<td><select data-i="'+i+'" data-f="sumber"><option value="url"'+(d.sumber=='url'?' selected':'')+'>URL + token</option><option value="env"'+(d.sumber=='env'?' selected':'')+'>Berkas .env</option></select></td><td>'+
(d.sumber=='env'?'<input data-i="'+i+'" data-f="env" value="'+esc(d.env)+'" placeholder=".env.turso">':
'<input data-i="'+i+'" data-f="url" value="'+esc(d.url)+'" placeholder="libsql://….turso.io" style="margin-bottom:4px"><input type="password" data-i="'+i+'" data-f="token" placeholder="'+(d.adaToken?'(token tersimpan — kosongkan bila tak diubah)':'token database')+'" autocomplete="off">')+
'</td><td><button data-hapus="'+i+'">Hapus</button></td></tr>').join('')}
$('tbl').addEventListener('input',e=>{const t=e.target;if(t.dataset.i!=null)desa[t.dataset.i][t.dataset.f]=t.value});
$('tbl').addEventListener('change',e=>{if(e.target.dataset.f=='sumber')gambarDesa()});
$('tbl').addEventListener('click',e=>{const h=e.target.dataset.hapus;if(h!=null){desa.splice(h,1);gambarDesa()}});
$('tambah').onclick=()=>{desa.push({desa:'',sumber:'url',env:'',url:'',token:'',adaToken:false});gambarDesa()};
$('simpan').onclick=async()=>{try{await api('/api/simpan',{folder:$('folderIn').value,satuBerkas:$('satu').checked,desa});pesan('Pengaturan tersimpan');pernahIsi=false;muat()}catch(e){pesan(e.message)}};
$('jalan').onclick=async()=>{try{await api('/api/jalankan',{});muat()}catch(e){pesan(e.message)}};
$('folder').onclick=()=>api('/api/buka-folder',{}).catch(e=>pesan(e.message));
$('jSimpan').onclick=async()=>{try{await api('/api/jadwal',{aktif:$('jAktif').checked,jam:$('jJam').value});pesan($('jAktif').checked?'Jadwal dipasang':'Jadwal dimatikan');muat()}catch(e){pesan(e.message)}};
async function muat(){try{const s=await api('/api/status');
if(!pernahIsi){pernahIsi=true;$('folderIn').value=s.config.folder;$('satu').checked=s.config.satuBerkas;desa=s.config.desa.map(d=>({...d,token:''}));gambarDesa();$('jAktif').checked=s.jadwal.aktif;$('jJam').value=s.jadwal.jam}
const b=s.berjalan;$('jalan').disabled=!!b;$('jalan').textContent=b?'Sedang berjalan… '+b.detik+' dtk':'Backup sekarang';
$('live').style.display=b?'block':'none';if(b)$('live').textContent=b.keluaran||'Memulai…';
let h='';if(!s.sudahDiatur)h='<span class="bad">Belum diatur.</span> Isi pengaturan di bawah lalu klik Simpan.';
else{const t=s.log.terakhir;h=t?(/tanpa kesalahan/.test(t)?'<span class="ok">Terakhir berhasil</span>':'<span class="bad">Ada desa gagal</span>')+'<div class="muted">'+esc(t)+'</div>':'Belum pernah berjalan.';
h+='<table>'+s.config.desa.map(d=>{const x=s.log.perDesa[d.desa]||'belum pernah';return '<tr><td>'+esc(d.desa)+'</td><td class="'+(x.startsWith('OK')?'ok':x.startsWith('GAGAL')?'bad':'')+'">'+esc(x)+'</td><td>'+(s.ukuran[d.desa]||'')+'</td></tr>'}).join('')+'</table>'}
$('status').innerHTML=h;$('log').textContent=s.log.baris.length?s.log.baris.join('\\n'):'-'}catch(e){$('status').textContent='Panel terputus: '+e.message}}
muat();setInterval(muat,3000);
</script></body></html>`;
