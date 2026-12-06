import type { ChiTieuDB } from './db';
import { isValidDate } from './dates';
import type { Budget, Category, Transaction } from './types';

export const BACKUP_VERSION = 1;
export interface Backup {
  app: 'chitieu';
  version: number;
  exportedAt: string;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
}

export async function exportData(db: ChiTieuDB): Promise<Backup> {
  const [categories, transactions, budgets] = await Promise.all([
    db.categories.toArray(), db.transactions.toArray(), db.budgets.toArray(),
  ]);
  await db.meta.put({ key: 'lastBackup', value: Date.now() });
  return { app: 'chitieu', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), categories, transactions, budgets };
}

const bad = (msg: string): never => { throw new Error(`File sao lưu không hợp lệ: ${msg}`); };
const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n);
const isKind = (k: unknown) => k === 'chi' || k === 'thu';

/** Kiểm tra toàn bộ trước khi đụng tới dữ liệu hiện có. */
export function parseBackup(text: string): Backup {
  let o: any;
  try { o = JSON.parse(text); } catch { return bad('không phải JSON'); }
  if (!o || o.app !== 'chitieu') bad('không phải file của ChiTieu');
  if (o.version !== BACKUP_VERSION) bad(`phiên bản ${o.version} không được hỗ trợ`);
  if (!Array.isArray(o.categories) || !Array.isArray(o.transactions) || !Array.isArray(o.budgets)) bad('thiếu dữ liệu');

  const kindOf = new Map<number, string>();
  for (const c of o.categories) {
    if (!isInt(c?.id) || c.id <= 0 || typeof c.name !== 'string' || !c.name.trim() || !isKind(c.kind) || !isInt(c.order)) bad('danh mục sai định dạng');
    if (kindOf.has(c.id)) bad('trùng mã danh mục');
    kindOf.set(c.id, c.kind);
  }
  const txIds = new Set<number>();
  for (const t of o.transactions) {
    if (!isInt(t?.id) || t.id <= 0 || txIds.has(t.id)) bad('mã giao dịch sai hoặc trùng');
    txIds.add(t.id);
    if (!isKind(t.kind) || !isInt(t.amount) || t.amount <= 0) bad('giao dịch có số tiền hoặc loại sai');
    if (typeof t.date !== 'string' || !isValidDate(t.date)) bad('giao dịch có ngày sai');
    if (typeof t.note !== 'string' || !isInt(t.createdAt)) bad('giao dịch sai định dạng');
    if (kindOf.get(t.categoryId) !== t.kind) bad('giao dịch trỏ tới danh mục không có hoặc sai loại');
  }
  const bIds = new Set<number>();
  for (const b of o.budgets) {
    if (!isInt(b?.categoryId) || !isInt(b.limit) || b.limit <= 0 || bIds.has(b.categoryId)) bad('ngân sách sai định dạng');
    bIds.add(b.categoryId);
    if (b.categoryId !== 0 && kindOf.get(b.categoryId) !== 'chi') bad('ngân sách trỏ tới danh mục không có');
  }
  return o as Backup;
}

/** Thay thế toàn bộ dữ liệu trong một giao dịch: hoặc xong hết, hoặc giữ nguyên bản cũ. */
export async function importData(db: ChiTieuDB, b: Backup): Promise<void> {
  await db.transaction('rw', db.categories, db.transactions, db.budgets, db.meta, async () => {
    await Promise.all([db.categories.clear(), db.transactions.clear(), db.budgets.clear()]);
    await db.categories.bulkAdd(b.categories);
    await db.transactions.bulkAdd(b.transactions);
    await db.budgets.bulkAdd(b.budgets);
    await db.meta.put({ key: 'seeded', value: true });
  });
}

export async function lastBackupAt(db: ChiTieuDB): Promise<number | null> {
  const m = await db.meta.get('lastBackup');
  return typeof m?.value === 'number' ? m.value : null;
}
