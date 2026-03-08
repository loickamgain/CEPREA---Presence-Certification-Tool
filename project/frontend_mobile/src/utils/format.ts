export function formatDate(value?: string | null): string {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value.split("T")[0] ?? value;
  }
  return date.toLocaleDateString("fr-BE");
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value.replace("T", " ");
  }
  return date.toLocaleString("fr-BE");
}

export function formatNumber(value?: number | string | null): string {
  if (value === null || value === undefined) return "--";
  const n = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(n)) return String(value);
  return n.toLocaleString("fr-BE");
}

export function formatTimeRange(start?: string | null, end?: string | null): string {
  const safeStart = start ?? "--";
  const safeEnd = end ?? "--";
  return `${safeStart} - ${safeEnd}`;
}
