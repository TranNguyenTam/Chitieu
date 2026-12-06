import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChiTieuDB, seedCategories } from './db';
import { addTransaction, deleteTransaction, listByMonth, summarize, updateTransaction } from './repo';

let db: ChiTieuDB;
let chiId: number;
let thuId: number;
beforeEach(async () => {
  db = new ChiTieuDB(`t-${Math.random()}`);
  await seedCategories(db);
  chiId = (await db.categories.where('kind').equals('chi').first())!.id!;
  thuId = (await db.categories.where('kind').equals('thu').first())!.id!;
});
const base = () => ({ kind: 'chi' as const, amount: 50000, categoryId: chiId, note: 'ăn trưa', date: '2026-12-05' });

describe('addTransaction', () => {
  it('lưu giao dịch hợp lệ', async () => {
    const id = await addTransaction(db, base());
    expect((await db.transactions.get(id))!.amount).toBe(50000);
  });
  it.each([
    ['số tiền 0', { amount: 0 }],
    ['số tiền âm', { amount: -1 }],
    ['số tiền lẻ', { amount: 10.5 }],
    ['ngày sai định dạng', { date: '5/12/2026' }],
    ['ngày không tồn tại', { date: '2026-02-30' }],
    ['danh mục không tồn tại', { categoryId: 9999 }],
    ['danh mục thu gán cho khoản chi', { categoryId: -1 }],
  ])('từ chối %s', async (_n, patch) => {
    const p = { ...base(), ...patch };
    if (_n.startsWith('danh mục thu')) p.categoryId = thuId;
    await expect(addTransaction(db, p)).rejects.toThrow();
  });
});

describe('update / delete / list', () => {
  it('sửa và xóa', async () => {
    const id = await addTransaction(db, base());
    await updateTransaction(db, id, { ...base(), amount: 70000 });
    expect((await db.transactions.get(id))!.amount).toBe(70000);
    await deleteTransaction(db, id);
    expect(await db.transactions.count()).toBe(0);
  });
  it('sửa với dữ liệu sai thì giữ nguyên bản ghi cũ', async () => {
    const id = await addTransaction(db, base());
    await expect(updateTransaction(db, id, { ...base(), amount: 0 })).rejects.toThrow();
    expect((await db.transactions.get(id))!.amount).toBe(50000);
  });
  it('listByMonth: đúng tháng, mới nhất trước, gồm ngày đầu và cuối tháng', async () => {
    await addTransaction(db, { ...base(), date: '2026-11-30' });
    await addTransaction(db, { ...base(), date: '2026-12-01' });
    await addTransaction(db, { ...base(), date: '2026-12-31' });
    await addTransaction(db, { ...base(), date: '2027-01-01' });
    const l = await listByMonth(db, '2026-12');
    expect(l.map((t) => t.date)).toEqual(['2026-12-31', '2026-12-01']);
  });
  it('summarize', async () => {
    await addTransaction(db, base());
    await addTransaction(db, { kind: 'thu', amount: 1000000, categoryId: thuId, note: '', date: '2026-12-02' });
    expect(summarize(await listByMonth(db, '2026-12'))).toEqual({ thu: 1000000, chi: 50000, conLai: 950000 });
  });
});
