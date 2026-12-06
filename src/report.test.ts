import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChiTieuDB, seedCategories } from './db';
import { addTransaction, listByMonth } from './repo';
import { byCategory, byDay, compareChi, totalsByMonth } from './report';

let db: ChiTieuDB;
let an: number, dl: number, luong: number;
beforeEach(async () => {
  db = new ChiTieuDB(`r-${Math.random()}`);
  await seedCategories(db);
  const cats = await db.categories.toArray();
  an = cats.find((c) => c.name === 'Ăn uống')!.id!;
  dl = cats.find((c) => c.name === 'Đi lại')!.id!;
  luong = cats.find((c) => c.name === 'Lương')!.id!;
});
const chi = (categoryId: number, amount: number, date: string) =>
  addTransaction(db, { kind: 'chi', amount, categoryId, note: '', date });
const thu = (amount: number, date: string) =>
  addTransaction(db, { kind: 'thu', amount, categoryId: luong, note: '', date });

describe('byCategory', () => {
  it('chỉ tính chi, gộp theo danh mục, lớn nhất trước, kèm phần trăm', async () => {
    await chi(an, 300000, '2026-12-01');
    await chi(an, 100000, '2026-12-02');
    await chi(dl, 100000, '2026-12-03');
    await thu(9000000, '2026-12-01');
    const r = byCategory(await listByMonth(db, '2026-12'));
    expect(r).toEqual([
      { categoryId: an, amount: 400000, pct: 80 },
      { categoryId: dl, amount: 100000, pct: 20 },
    ]);
  });
  it('rỗng khi không có chi', () => {
    expect(byCategory([])).toEqual([]);
  });
});

describe('byDay', () => {
  it('mảng đủ số ngày của tháng, cộng chi đúng ngày', async () => {
    await chi(an, 10000, '2026-02-01');
    await chi(dl, 5000, '2026-02-01');
    await chi(an, 7000, '2026-02-28');
    await thu(1, '2026-02-01');
    const d = byDay(await listByMonth(db, '2026-02'), '2026-02');
    expect(d).toHaveLength(28);
    expect(d[0]).toBe(15000);
    expect(d[27]).toBe(7000);
    expect(d[1]).toBe(0);
    expect(byDay([], '2028-02')).toHaveLength(29);
  });
});

describe('totalsByMonth', () => {
  it('n tháng liên tiếp kết thúc ở tháng chỉ định, tháng trống = 0, qua ranh giới năm', async () => {
    await chi(an, 100, '2026-12-31');
    await thu(500, '2026-12-01');
    await chi(an, 40, '2026-10-15');
    await chi(an, 999, '2026-08-31'); // ngoài cửa sổ
    const r = await totalsByMonth(db, '2027-01', 4);
    expect(r.map((x) => x.ym)).toEqual(['2026-10', '2026-11', '2026-12', '2027-01']);
    expect(r[0]).toEqual({ ym: '2026-10', thu: 0, chi: 40 });
    expect(r[1]).toEqual({ ym: '2026-11', thu: 0, chi: 0 });
    expect(r[2]).toEqual({ ym: '2026-12', thu: 500, chi: 100 });
  });
});

describe('compareChi', () => {
  it('chênh lệch và phần trăm nguyên; không so sánh được khi tháng trước = 0', () => {
    expect(compareChi(1200, 1000)).toEqual({ diff: 200, pct: 20 });
    expect(compareChi(500, 1000)).toEqual({ diff: -500, pct: -50 });
    expect(compareChi(500, 0)).toEqual({ diff: 500, pct: null });
  });
});
