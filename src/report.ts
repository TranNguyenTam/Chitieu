import type { ChiTieuDB } from './db';
import { monthRange, shiftMonth } from './dates';
import type { Transaction } from './types';

export interface CategoryShare { categoryId: number; amount: number; pct: number }

export function byCategory(list: Transaction[]): CategoryShare[] {
  const m = new Map<number, number>();
  let total = 0;
  for (const t of list) {
    if (t.kind !== 'chi') continue;
    m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amount);
    total += t.amount;
  }
  return [...m]
    .map(([categoryId, amount]) => ({ categoryId, amount, pct: Math.round((amount * 100) / total) }))
    .sort((a, b) => b.amount - a.amount);
}

function sumByDay(list: Transaction[], ym: string, kind: 'chi' | 'thu'): number[] {
  const days = Number(monthRange(ym).to.slice(8));
  const out = new Array<number>(days).fill(0);
  for (const t of list) if (t.kind === kind) out[Number(t.date.slice(8)) - 1] += t.amount;
  return out;
}

/** Tổng chi từng ngày; chỉ số 0 là ngày 1. */
export const byDay = (list: Transaction[], ym: string): number[] => sumByDay(list, ym, 'chi');
export const byDayThu = (list: Transaction[], ym: string): number[] => sumByDay(list, ym, 'thu');

/** Lưới lịch tháng, tuần bắt đầu từ thứ hai; null là ô trống đầu/cuối. */
export function calendarCells(ym: string): (number | null)[] {
  const [y, m] = ym.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const days = Number(monthRange(ym).to.slice(8));
  const cells: (number | null)[] = [...new Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return cells;
}

export interface DayStats { elapsed: number; avg: number | null; max: { day: number; amount: number } | null }

/** Số liệu theo ngày; `today` dạng YYYY-MM-DD. Tháng đã qua tính cả tháng, tháng tương lai không có số liệu. */
export function dayStats(chiByDay: number[], ym: string, today: string): DayStats {
  const nowYm = today.slice(0, 7);
  const elapsed = ym === nowYm ? Number(today.slice(8)) : ym < nowYm ? chiByDay.length : 0;
  // Khoản chi ghi cho ngày chưa tới không tính vào trung bình hay ngày chi nhiều nhất.
  const past = chiByDay.slice(0, elapsed);
  const total = past.reduce((a, b) => a + b, 0);
  let max: DayStats['max'] = null;
  past.forEach((amount, i) => { if (amount > 0 && (!max || amount > max.amount)) max = { day: i + 1, amount }; });
  return { elapsed, avg: elapsed > 0 ? Math.round(total / elapsed) : null, max };
}

export type Allowance = { kind: 'ok'; perDay: number; daysLeft: number } | { kind: 'over'; over: number };

/** Ngân sách tổng còn lại chia đều cho các ngày còn lại của tháng hiện tại (tính cả hôm nay). */
export function perDayAllowance(limit: number | undefined, spent: number, ym: string, today: string): Allowance | null {
  if (limit === undefined || ym !== today.slice(0, 7)) return null;
  const daysLeft = Number(monthRange(ym).to.slice(8)) - Number(today.slice(8)) + 1;
  if (spent >= limit) return { kind: 'over', over: spent - limit };
  return { kind: 'ok', perDay: Math.floor((limit - spent) / daysLeft), daysLeft };
}

export interface MonthTotal { ym: string; thu: number; chi: number }

/** `n` tháng liên tiếp kết thúc ở `endYm`, một lần truy vấn. */
export async function totalsByMonth(db: ChiTieuDB, endYm: string, n: number): Promise<MonthTotal[]> {
  const months = Array.from({ length: n }, (_, i) => shiftMonth(endYm, i - (n - 1)));
  const out = new Map(months.map((ym) => [ym, { ym, thu: 0, chi: 0 }]));
  const rows = await db.transactions
    .where('date').between(monthRange(months[0]).from, monthRange(endYm).to, true, true).toArray();
  for (const t of rows) {
    const e = out.get(t.date.slice(0, 7));
    if (e) e[t.kind] += t.amount;
  }
  return months.map((ym) => out.get(ym)!);
}

export function compareChi(cur: number, prev: number): { diff: number; pct: number | null } {
  return { diff: cur - prev, pct: prev === 0 ? null : Math.round(((cur - prev) * 100) / prev) };
}
