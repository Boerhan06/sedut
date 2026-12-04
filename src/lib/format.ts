export function formatRupiah(amount?: number | null): string {
  if (amount == null || Number.isNaN(amount)) return "—";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortRupiah(amount?: number | null): string {
  if (amount == null || Number.isNaN(amount)) return "—";
  if (amount >= 1_000_000_000) {
    const val = amount / 1_000_000_000;
    return `Rp ${val.toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
  }
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `Rp ${val.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  }
  return formatRupiah(amount);
}

export function stripHtml(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/<sup>2<\/sup>/gi, "²")
    .replace(/<sup>3<\/sup>/gi, "³")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatDateTimeId(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(d) + " WIB";
}

export function formatRelativeCountdown(iso?: string | null): {
  label: string;
  urgent: boolean;
  expired: boolean;
} {
  if (!iso) return { label: "Jadwal di situs", urgent: false, expired: false };
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) {
    return { label: iso, urgent: false, expired: false };
  }
  const diffMs = target - Date.now();
  if (diffMs <= 0) {
    return { label: "Berakhir", urgent: false, expired: true };
  }
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days >= 1) {
    return {
      label: `${days} hari lagi`,
      urgent: days <= 2,
      expired: false,
    };
  }
  if (hours >= 1) {
    return {
      label: `${hours} jam lagi`,
      urgent: true,
      expired: false,
    };
  }
  const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
  return { label: `${mins} menit lagi`, urgent: true, expired: false };
}
