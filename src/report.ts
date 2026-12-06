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

/** Tổng chi từng ngày; chỉ số 0 là ngày 1. */
export function byDay(list: Transaction[], ym: string): number[] {
  const days = Number(monthRange(ym).to.slice(8));
  const out = new Array<number>(days).fill(0);
  for (const t of list) if (t.kind === 'chi') out[Number(t.date.slice(8)) - 1] += t.amount;
  return out;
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
