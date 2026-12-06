import { cn } from "../../lib/utils";

function Blok({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-copper-100/80", className)} />;
}

/** Kerangka kartu agar halaman tidak melompat saat data masuk. */
export function DashboardSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Memuat ringkasan">
      <div className="grid gap-3 sm:grid-cols-3">
        <Blok className="h-[5.5rem]" />
        <Blok className="h-[5.5rem]" />
        <Blok className="h-[5.5rem]" />
      </div>
      <Blok className="h-40" />
      <div className="grid gap-3 lg:grid-cols-2">
        <Blok className="h-48" />
        <Blok className="h-48" />
      </div>
    </div>
  );
}
