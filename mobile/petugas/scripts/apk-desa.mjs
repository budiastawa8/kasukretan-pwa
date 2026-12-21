/**
 * APK petugas per desa: URL server & nama desa tertanam, petugas langsung ke layar login.
 *
 *   npm run apk:desa -- --id contoh              # satu desa dari desa.json
 *   npm run apk:desa -- --semua                  # semua desa di desa.json
 *   npm run apk:desa -- --id x --nama "Desa X" --url https://x.vercel.app   # tanpa desa.json
 *   tambahkan --release untuk APK rilis (butuh android/keystore.properties)
 *
 * Hasil: mobile/petugas/dist-apk/kasukretan-petugas-<id>-<versi>.apk
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const androidDir = join(root, "android");
const gradlew = join(androidDir, process.platform === "win32" ? "gradlew.bat" : "gradlew");
const args = process.argv.slice(2);
const opt = (k) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const release = args.includes("--release");

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

function daftarTarget() {
  const url = opt("url");
  if (url) {
    const id = opt("id");
    if (!id) fail("--url butuh --id.");
    return [{ id, nama: opt("nama") || id, url }];
  }
  const file = join(root, "desa.json");
  if (!existsSync(file)) fail("desa.json tidak ada.");
  const semua = JSON.parse(readFileSync(file, "utf8")).desa ?? [];
  if (args.includes("--semua")) return semua;
  const id = opt("id");
  const d = semua.find((x) => x.id === id);
  if (!d) fail(`Desa "${id ?? ""}" tidak ada di desa.json. Pakai --id <id>, --semua, atau --url.`);
  return [d];
}

function validasi(d) {
  if (!/^[a-z][a-z0-9]{1,30}$/.test(d.id)) fail(`id "${d.id}" harus huruf kecil/angka (2-31 karakter, diawali huruf).`);
  if (!/^https:\/\/[\w.-]+(:\d+)?\/?$/.test(d.url)) fail(`url "${d.url}" harus https://host (tanpa path).`);
  if (!d.nama || /["\\$`]/.test(d.nama)) fail(`nama desa "${d.nama}" kosong atau berisi karakter terlarang.`);
}

if (!existsSync(gradlew)) fail("Folder android belum ada. Jalankan: npm install && npx cap add android");
if (release && !existsSync(join(androidDir, "keystore.properties"))) {
  fail("android/keystore.properties belum ada; APK rilis tidak bisa ditandatangani (docs/PETUGAS-APK.md).");
}

const gradleSrc = readFileSync(join(androidDir, "app", "build.gradle"), "utf8");
const versi = gradleSrc.match(/versionName\s+"([^"]+)"/)?.[1] ?? "x";
const outDir = join(root, "dist-apk");
mkdirSync(outDir, { recursive: true });

for (const d of daftarTarget()) {
  validasi(d);
  const url = d.url.replace(/\/$/, "");
  const label = `Petugas ${d.nama}`;
  console.log(`\n=== ${d.nama} (${d.id}) → ${url} ===`);

  const sync = spawnSync("npx", ["cap", "sync", "android"], {
    cwd: root,
    stdio: "inherit",
    shell: true,
    env: { ...process.env, PETUGAS_SERVER_URL: url },
  });
  if (sync.status !== 0) process.exit(sync.status ?? 1);

  const build = spawnSync(
    gradlew,
    [
      release ? "assembleRelease" : "assembleDebug",
      `-PappId=id.kasukretan.petugas.${d.id}`,
      `"-PappName=${label}"`,
    ],
    { cwd: androidDir, stdio: "inherit", shell: true }
  );
  if (build.status !== 0) process.exit(build.status ?? 1);

  const tipe = release ? "release" : "debug";
  const src = join(androidDir, "app", "build", "outputs", "apk", tipe, `app-${tipe}.apk`);
  const dest = join(outDir, `kasukretan-petugas-${d.id}-${versi}${release ? "" : "-debug"}.apk`);
  copyFileSync(src, dest);
  console.log(`APK siap: ${dest}`);
}

// Kembalikan konfigurasi ke mode serbaguna (tanpa URL tertanam).
spawnSync("npx", ["cap", "sync", "android"], { cwd: root, stdio: "ignore", shell: true });
