import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { cn } from "../../lib/utils";

/**
 * Tombol buka/tutup filter tambahan di HP. Kotak "Cari" tetap tampil; filter
 * lain disembunyikan agar daftar data langsung terlihat. Di laptop tidak dipakai
 * (semua filter selalu tampil).
 */
export function PhoneFilterToggle({
  open,
  activeCount,
  onToggle,
}: {
  open: boolean;
  activeCount: number;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={cn(
        "flex h-11 w-full items-center gap-2 rounded-md border px-3 text-sm font-medium",
        activeCount > 0
          ? "border-copper-400 bg-copper-100 text-copper-900"
          : "border-copper-200 bg-copper-50 text-copper-800"
      )}
    >
      <SlidersHorizontal size={18} strokeWidth={2} aria-hidden />
      <span className="flex-1 text-left">
        {open ? "Sembunyikan filter" : "Atur filter"}
        {activeCount > 0 ? ` (${activeCount} aktif)` : ""}
      </span>
      <ChevronDown
        size={18}
        strokeWidth={2}
        aria-hidden
        className={cn("transition-transform", open && "rotate-180")}
      />
    </button>
  );
}
