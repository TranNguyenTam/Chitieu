/** Tiền luôn là số nguyên đồng, không dùng số thực. */

export function formatVND(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const digits = String(Math.abs(Math.trunc(amount)));
  return `${sign}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ₫`;
}

/** Đọc số tiền người dùng gõ. Trả về null nếu không hợp lệ hoặc <= 0. */
export function parseVND(input: string): number | null {
  const cleaned = input.replace(/[\s.,₫đĐ]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isSafeInteger(n) || n <= 0) return null;
  return n;
}
