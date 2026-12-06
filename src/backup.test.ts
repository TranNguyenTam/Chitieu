import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChiTieuDB, seedCategories } from './db';
import { addTransaction } from './repo';
import { setBudget } from './budget';
import { exportData, importData, parseBackup } from './backup';

let db: ChiTieuDB;
let an: number;
beforeEach(async () => {
  db = new ChiTieuDB(`bk-${Math.random()}`);
  await seedCategories(db);
  an = (await db.categories.filter((c) => c.name === 'Ăn uống').first())!.id!;
  await addTransaction(db, { kind: 'chi', amount: 50000, categoryId: an, note: 'phở', date: '2026-12-05' });
  await setBudget(db, an, 1000000);
});

describe('exportData / importData', () => {
  it('xuất rồi nhập vào CSDL trống cho ra dữ liệu giống hệt', async () => {
    const json = JSON.stringify(await exportData(db));
    const db2 = new ChiTieuDB(`bk2-${Math.random()}`);
    await importData(db2, parseBackup(json));
    expect(await db2.categories.count()).toBe(17);
    expect((await db2.transactions.toArray())[0]).toMatchObject({ amount: 50000, note: 'phở', categoryId: an });
    expect((await db2.budgets.get(an))!.limit).toBe(1000000);
  });
  it('nhập thay thế toàn bộ dữ liệu cũ và không seed lại danh mục', async () => {
    const backup = parseBackup(JSON.stringify(await exportData(db)));
    await addTransaction(db, { kind: 'chi', amount: 1, categoryId: an, note: 'thừa', date: '2026-12-06' });
    await importData(db, backup);
    expect(await db.transactions.count()).toBe(1);
    await seedCategories(db);
    expect(await db.categories.count()).toBe(17);
  });
});

describe('parseBackup từ chối dữ liệu hỏng', () => {
  const good = async () => JSON.parse(JSON.stringify(await exportData(db)));
  it('không phải JSON hoặc không phải file ChiTieu', () => {
    expect(() => parseBackup('xin chào')).toThrow();
    expect(() => parseBackup('{"app":"khac"}')).toThrow();
  });
  it('phiên bản lạ', async () => {
    const b = await good(); b.version = 99;
    expect(() => parseBackup(JSON.stringify(b))).toThrow(/phiên bản/i);
  });
  it('giao dịch trỏ tới danh mục không có', async () => {
    const b = await good(); b.transactions[0].categoryId = 9999;
    expect(() => parseBackup(JSON.stringify(b))).toThrow();
  });
  it('số tiền không hợp lệ, ngày sai, loại sai danh mục', async () => {
    for (const mut of [
      (b: any) => { b.transactions[0].amount = -5; },
      (b: any) => { b.transactions[0].amount = 1.5; },
      (b: any) => { b.transactions[0].date = '2026-13-40'; },
      (b: any) => { b.transactions[0].kind = 'thu'; },
      (b: any) => { b.budgets[0].limit = 0; },
      (b: any) => { b.categories[1].id = b.categories[0].id; },
    ]) {
      const b = await good(); mut(b);
      expect(() => parseBackup(JSON.stringify(b))).toThrow();
    }
  });
  it('file hỏng thì dữ liệu hiện tại không bị đụng tới', async () => {
    const b = await good(); b.transactions[0].amount = -5;
    expect(() => parseBackup(JSON.stringify(b))).toThrow();
    expect(await db.transactions.count()).toBe(1);
  });
});
