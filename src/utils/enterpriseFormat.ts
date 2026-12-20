/**
 * Enterprise formatting, CSV export (formula-injection safe), and avatar utilities.
 */

export function formatDateTime(
  value: string | number | Date | null | undefined,
  options?: { locale?: 'bn' | 'en'; timeZone?: string; includeSeconds?: boolean },
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const localeTag = options?.locale === 'bn' ? 'bn-BD' : 'en-GB';
  const tz = options?.timeZone ?? 'Asia/Dhaka';

  try {
    const formatted = new Intl.DateTimeFormat(localeTag, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: options?.includeSeconds ? '2-digit' : undefined,
      hour12: false,
      timeZone: tz,
    }).format(date);
    return tz === 'UTC' ? `${formatted} UTC` : `${formatted} BST`;
  } catch {
    return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  }
}

export function formatCurrency(
  amount: number,
  options?: { currency?: 'BDT' | 'USD'; locale?: 'bn' | 'en'; maximumFractionDigits?: number },
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const currency = options?.currency ?? 'BDT';
  const localeTag = options?.locale === 'bn' ? 'bn-BD' : 'en-BD';

  try {
    return new Intl.NumberFormat(localeTag, {
      style: 'currency',
      currency,
      maximumFractionDigits: options?.maximumFractionDigits ?? 2,
    }).format(safeAmount);
  } catch {
    return currency === 'BDT'
      ? `৳${safeAmount.toFixed(2)}`
      : `$${safeAmount.toFixed(2)}`;
  }
}

export function getInitials(name: string | null | undefined, fallback = 'GS'): string {
  if (!name) return fallback;
  const cleaned = name.trim();
  if (!cleaned) return fallback;
  const parts = cleaned.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function escapeCsvCell(raw: unknown): string {
  let str = raw === null || raw === undefined ? '' : String(raw);
  // Neutralize CSV formula injection (CWE-1236) for spreadsheet viewers
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>,
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  // Add UTF-8 BOM so Bengali text renders cleanly in Excel
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
