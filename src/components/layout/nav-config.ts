import type { ComponentType } from "react";
import {
  LayoutDashboard,
  Users,
  Coins,
  UserCircle,
  HandCoins,
  Wallet,
  BarChart3,
  Building2,
  Settings,
  Database,
  ScanLine,
  ClipboardList,
  Megaphone,
} from "lucide-react";
import { canAccessPath, normalizeStaffRole, type StaffRole } from "../../lib/auth-roles";

export type NavItem = {
  to: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  label: string;
  end?: boolean;
  /** Item hanya tampil bila saklar fitur desa aktif (lihat `NavFitur`). */
  fitur?: "pengumuman";
};

/** Saklar fitur desa yang memengaruhi menu. */
export type NavFitur = { pengumumanAktif?: boolean };

export type NavGroup = {
  id: string;
  label?: string;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "home",
    items: [{ to: "/", icon: LayoutDashboard, label: "Dashboard", end: true }],
  },
  {
    id: "krama",
    label: "Krama",
    items: [
      { to: "/krama-mipil", icon: Users, label: "Pipil" },
      { to: "/krama-pemasih", icon: UserCircle, label: "Pemasih" },
    ],
  },
  {
    id: "iuran",
    label: "Iuran",
    items: [
      { to: "/pengumpulan", icon: ScanLine, label: "Pengumpulan", end: true },
      { to: "/pengumpulan/rekap", icon: ClipboardList, label: "Rekap & Riwayat" },
      { to: "/paturunan", icon: Coins, label: "Paturunan" },
      { to: "/dudukan", icon: HandCoins, label: "Dudukan" },
    ],
  },
  {
    id: "ops",
    label: "Operasional",
    items: [
      { to: "/keuangan", icon: Wallet, label: "Keuangan" },
      { to: "/lembaga-badan", icon: Building2, label: "Lembaga" },
      { to: "/pengumuman", icon: Megaphone, label: "Pengumuman", fitur: "pengumuman" },
      { to: "/laporan", icon: BarChart3, label: "Laporan" },
    ],
  },
  {
    id: "sistem",
    label: "Sistem",
    items: [
      { to: "/master", icon: Database, label: "Master" },
      { to: "/pengaturan", icon: Settings, label: "Pengaturan" },
    ],
  },
];

/**
 * Shortcut bawah HP per peran (maks. 4 + tombol Menu) — menu yang paling sering
 * dipakai peran itu; sisanya lewat tombol Menu. Path yang tidak boleh dibuka
 * peran tersebut tetap disaring `canAccessPath`.
 */
const PHONE_DOCK_BY_ROLE: Record<StaffRole, string[]> = {
  admin: ["/", "/krama-mipil", "/paturunan", "/keuangan"],
  operator: ["/", "/krama-mipil", "/krama-pemasih", "/laporan"],
  keuangan: ["/", "/paturunan", "/dudukan", "/keuangan"],
  prajuru: ["/laporan"],
  petugas: ["/pengumpulan", "/pengumpulan/rekap"],
};

/** Label pendek untuk dock (lebar tiap tombol ±75px di HP). */
const PHONE_DOCK_LABEL: Record<string, string> = {
  "/pengumpulan/rekap": "Rekap",
};

export function phoneDockItems(peran: string | undefined): NavItem[] {
  const role = normalizeStaffRole(peran);
  if (!role) return [];
  const flat = NAV_GROUPS.flatMap((g) => g.items);
  return PHONE_DOCK_BY_ROLE[role]
    .filter((path) => canAccessPath(peran, path))
    .map((path) => flat.find((i) => i.to === path))
    .filter((i): i is NavItem => Boolean(i))
    .map((i) => (PHONE_DOCK_LABEL[i.to] ? { ...i, label: PHONE_DOCK_LABEL[i.to] } : i));
}

export function navGroupsForPeran(peran: string | undefined, fitur: NavFitur = {}): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter(
      (item) =>
        canAccessPath(peran, item.to) && (item.fitur !== "pengumuman" || !!fitur.pengumumanAktif)
    ),
  })).filter((g) => g.items.length > 0);
}

export function findNavLabel(pathname: string): string | undefined {
  return NAV_GROUPS.flatMap((g) => g.items).find((i) =>
    i.end ? pathname === i.to : pathname === i.to || pathname.startsWith(`${i.to}/`)
  )?.label;
}
