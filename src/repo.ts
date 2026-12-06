import type { ChiTieuDB } from './db';
import { isValidDate, monthRange } from './dates';
import type { Transaction } from './types';

export type TxInput = Omit<Transaction, 'id' | 'createdAt'>;

async function validate(db: ChiTieuDB, t: TxInput): Promise<void> {
  if (!Number.isSafeInteger(t.amount) || t.amount <= 0) throw new Error('Số tiền phải là số nguyên dương');
  if (!isValidDate(t.date)) throw new Error('Ngày không hợp lệ');
  const cat = await db.categories.get(t.categoryId);
  if (!cat) throw new Error('Danh mục không tồn tại');
  if (cat.kind !== t.kind) throw new Error('Danh mục không khớp loại thu/chi');
}

export async function addTransaction(db: ChiTieuDB, t: TxInput, now = Date.now()): Promise<number> {
  await validate(db, t);
  return db.transactions.add({ ...t, note: t.note.trim(), createdAt: now });
}

export async function updateTransaction(db: ChiTieuDB, id: number, t: TxInput): Promise<void> {
  await validate(db, t);
  const n = await db.transactions.update(id, { ...t, note: t.note.trim() });
  if (n === 0) throw new Error('Không tìm thấy giao dịch');
}

export function deleteTransaction(db: ChiTieuDB, id: number): Promise<void> {
  return db.transactions.delete(id);
}

export async function listByMonth(db: ChiTieuDB, ym: string): Promise<Transaction[]> {
  const { from, to } = monthRange(ym);
  const rows = await db.transactions.where('date').between(from, to, true, true).toArray();
  return rows.sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
}

export function summarize(list: Transaction[]): { thu: number; chi: number; conLai: number } {
  let thu = 0, chi = 0;
  for (const t of list) t.kind === 'thu' ? (thu += t.amount) : (chi += t.amount);
  return { thu, chi, conLai: thu - chi };
}
