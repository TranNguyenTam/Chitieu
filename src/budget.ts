import type { ChiTieuDB } from './db';
import { listByMonth } from './repo';

export type Level = 'ok' | 'warn' | 'over';
export interface BudgetStatus { categoryId: number; limit: number; spent: number; level: Level }

const RANK: Record<Level, number> = { ok: 0, warn: 1, over: 2 };

/** Số nguyên: spent/limit >= 80% ⇔ spent*5 >= limit*4. */
export function levelOf(spent: number, limit: number): Level {
  if (spent >= limit) return 'over';
  if (spent * 5 >= limit * 4) return 'warn';
  return 'ok';
}

/** categoryId = 0 là ngân sách tổng cho mọi khoản chi. */
export async function setBudget(db: ChiTieuDB, categoryId: number, limit: number): Promise<void> {
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error('Hạn mức phải là số nguyên dương');
  if (categoryId !== 0) {
    const cat = await db.categories.get(categoryId);
    if (!cat || cat.kind !== 'chi') throw new Error('Chỉ đặt ngân sách cho danh mục chi');
  }
  await db.budgets.put({ categoryId, limit });
}

export function removeBudget(db: ChiTieuDB, categoryId: number): Promise<void> {
  return db.budgets.delete(categoryId);
}

export async function budgetStatuses(db: ChiTieuDB, ym: string): Promise<BudgetStatus[]> {
  const [budgets, txs] = await Promise.all([db.budgets.toArray(), listByMonth(db, ym)]);
  const spentBy = new Map<number, number>();
  let total = 0;
  for (const t of txs) {
    if (t.kind !== 'chi') continue;
    total += t.amount;
    spentBy.set(t.categoryId, (spentBy.get(t.categoryId) ?? 0) + t.amount);
  }
  return budgets
    .map((b) => {
      const spent = b.categoryId === 0 ? total : spentBy.get(b.categoryId) ?? 0;
      return { categoryId: b.categoryId, limit: b.limit, spent, level: levelOf(spent, b.limit) };
    })
    .sort((a, b) => a.categoryId - b.categoryId);
}

/** Thông điệp cho những hạn mức vừa chuyển sang mức cao hơn. */
export function newAlerts(before: BudgetStatus[], after: BudgetStatus[], name: (id: number) => string): string[] {
  const out: string[] = [];
  for (const a of after) {
    const prev = before.find((b) => b.categoryId === a.categoryId)?.level ?? 'ok';
    if (RANK[a.level] <= RANK[prev]) continue;
    out.push(a.level === 'over'
      ? `${name(a.categoryId)}: đã vượt hạn mức`
      : `${name(a.categoryId)}: đã dùng ${Math.floor((a.spent * 100) / a.limit)}% hạn mức`);
  }
  return out;
}
