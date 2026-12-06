import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChiTieuDB, seedCategories } from './db';

let db: ChiTieuDB;
beforeEach(async () => {
  db = new ChiTieuDB(`test-${Math.random()}`);
  await db.open();
});

describe('seedCategories', () => {
  it('thêm danh mục mẫu cho cả chi và thu', async () => {
    await seedCategories(db);
    const chi = await db.categories.where('kind').equals('chi').count();
    const thu = await db.categories.where('kind').equals('thu').count();
    expect(chi).toBe(12);
    expect(thu).toBe(5);
  });
  it('chạy lại không tạo trùng', async () => {
    await seedCategories(db);
    await seedCategories(db);
    expect(await db.categories.count()).toBe(17);
  });
  it('không thêm lại khi người dùng đã xóa hết danh mục thu', async () => {
    await seedCategories(db);
    await db.categories.where('kind').equals('thu').delete();
    await seedCategories(db);
    expect(await db.categories.where('kind').equals('thu').count()).toBe(0);
  });
});

describe('transactions', () => {
  it('lưu và đọc giao dịch theo tháng', async () => {
    await seedCategories(db);
    const cat = (await db.categories.where('kind').equals('chi').first())!;
    await db.transactions.bulkAdd([
      { kind: 'chi', amount: 50000, categoryId: cat.id!, note: 'ăn trưa', date: '2026-12-05', createdAt: 1 },
      { kind: 'chi', amount: 20000, categoryId: cat.id!, note: '', date: '2026-11-30', createdAt: 2 },
    ]);
    const thang12 = await db.transactions.where('date').between('2026-12-01', '2026-12-31', true, true).toArray();
    expect(thang12).toHaveLength(1);
    expect(thang12[0].amount).toBe(50000);
  });
});
