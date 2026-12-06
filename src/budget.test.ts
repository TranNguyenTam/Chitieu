import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChiTieuDB, seedCategories } from './db';
import { budgetStatuses, levelOf, newAlerts, removeBudget, setBudget } from './budget';
import { addTransaction } from './repo';

describe('levelOf', () => {
  it('ngưỡng 80% và 100%, tính bằng số nguyên', () => {
    expect(levelOf(0, 1000)).toBe('ok');
    expect(levelOf(799, 1000)).toBe('ok');
    expect(levelOf(800, 1000)).toBe('warn');
    expect(levelOf(999, 1000)).toBe('warn');
    expect(levelOf(1000, 1000)).toBe('over');
    expect(levelOf(5000, 1000)).toBe('over');
  });
});

let db: ChiTieuDB;
let an: number, dl: number, luong: number;
beforeEach(async () => {
  db = new ChiTieuDB(`b-${Math.random()}`);
  await seedCategories(db);
  const cats = await db.categories.toArray();
  an = cats.find((c) => c.name === 'Ăn uống')!.id!;
  dl = cats.find((c) => c.name === 'Đi lại')!.id!;
  luong = cats.find((c) => c.name === 'Lương')!.id!;
});
const chi = (categoryId: number, amount: number, date = '2026-12-05') =>
  addTransaction(db, { kind: 'chi', amount, categoryId, note: '', date });

describe('setBudget', () => {
  it('đặt, cập nhật (ghi đè) và xóa', async () => {
    await setBudget(db, an, 1000000);
    await setBudget(db, an, 2000000);
    expect(await db.budgets.count()).toBe(1);
    expect((await db.budgets.get(an))!.limit).toBe(2000000);
    await removeBudget(db, an);
    expect(await db.budgets.count()).toBe(0);
  });
  it('0 là ngân sách tổng', async () => {
    await setBudget(db, 0, 5000000);
    expect((await db.budgets.get(0))!.limit).toBe(5000000);
  });
  it.each([[0], [-5], [1.5]])('từ chối hạn mức %s', async (limit) => {
    await expect(setBudget(db, an, limit)).rejects.toThrow();
  });
  it('từ chối danh mục thu hoặc không tồn tại', async () => {
    await expect(setBudget(db, luong, 1000)).rejects.toThrow();
    await expect(setBudget(db, 9999, 1000)).rejects.toThrow();
  });
});

describe('budgetStatuses', () => {
  it('chỉ tính chi của đúng tháng và đúng danh mục; tổng tính mọi khoản chi', async () => {
    await setBudget(db, 0, 1000000);
    await setBudget(db, an, 500000);
    await chi(an, 400000);
    await chi(dl, 300000);
    await chi(an, 999999, '2026-11-30');
    await addTransaction(db, { kind: 'thu', amount: 9000000, categoryId: luong, note: '', date: '2026-12-01' });
    const s = await budgetStatuses(db, '2026-12');
    const tong = s.find((x) => x.categoryId === 0)!;
    const mon = s.find((x) => x.categoryId === an)!;
    expect(tong).toMatchObject({ spent: 700000, level: 'ok' });
    expect(mon).toMatchObject({ spent: 400000, level: 'warn' });
  });
});

describe('newAlerts', () => {
  const name = (id: number) => (id === 0 ? 'Tổng chi' : 'Ăn uống');
  it('chỉ báo khi vừa chạm ngưỡng mới', () => {
    const b = [{ categoryId: an, limit: 1000, spent: 700, level: 'ok' as const }];
    const a = [{ categoryId: an, limit: 1000, spent: 850, level: 'warn' as const }];
    expect(newAlerts(b, a, name)).toEqual(['Ăn uống: đã dùng 85% hạn mức']);
    expect(newAlerts(a, a, name)).toEqual([]);
    const o = [{ categoryId: an, limit: 1000, spent: 1200, level: 'over' as const }];
    expect(newAlerts(a, o, name)).toEqual(['Ăn uống: đã vượt hạn mức']);
  });
});
