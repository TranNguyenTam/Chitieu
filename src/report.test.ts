import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChiTieuDB, seedCategories } from './db';
import { addTransaction, listByMonth } from './repo';
import { byCategory, byDay, byDayThu, calendarCells, compareChi, dayStats, perDayAllowance, totalsByMonth } from './report';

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

describe('byDayThu', () => {
  it('cộng thu từng ngày, bỏ qua chi', async () => {
    await thu(500000, '2026-12-02');
    await thu(100000, '2026-12-02');
    await chi(an, 7000, '2026-12-02');
    const d = byDayThu(await listByMonth(db, '2026-12'), '2026-12');
    expect(d).toHaveLength(31);
    expect(d[1]).toBe(600000);
    expect(d[0]).toBe(0);
  });
});

describe('calendarCells', () => {
  it('tuần bắt đầu từ thứ hai, đệm ô trống đầu và cuối', () => {
    // 01/12/2026 là thứ ba → 1 ô trống đầu; 31 ngày → 32 ô → đệm thành 35
    const c = calendarCells('2026-12');
    expect(c).toHaveLength(35);
    expect(c[0]).toBeNull();
    expect(c[1]).toBe(1);
    expect(c[31]).toBe(31);
    expect(c[32]).toBeNull();
  });
  it('tháng bắt đầu đúng thứ hai và đủ 4 tuần thì không đệm thêm', () => {
    const c = calendarCells('2027-02'); // 01/02/2027 là thứ hai, 28 ngày
    expect(c).toHaveLength(28);
    expect(c[0]).toBe(1);
    expect(c[27]).toBe(28);
  });
  it('tháng bắt đầu chủ nhật thì có 6 ô trống đầu', () => {
    const c = calendarCells('2026-11'); // 01/11/2026 là chủ nhật
    expect(c.slice(0, 7)).toEqual([null, null, null, null, null, null, 1]);
  });
});

describe('dayStats', () => {
  const days = (n: number, set: Record<number, number>) => Array.from({ length: n }, (_, i) => set[i + 1] ?? 0);
  it('tháng hiện tại: trung bình theo số ngày đã qua, kể cả ngày không chi', () => {
    const r = dayStats(days(31, { 2: 1500000, 5: 750000 }), '2026-12', '2026-12-06');
    expect(r.elapsed).toBe(6);
    expect(r.avg).toBe(375000);
    expect(r.max).toEqual({ day: 2, amount: 1500000 });
  });
  it('khoản chi ghi cho ngày chưa tới không làm lệch trung bình và ngày nhiều nhất', () => {
    const r = dayStats(days(31, { 2: 600000, 20: 9000000 }), '2026-12', '2026-12-06');
    expect(r.avg).toBe(100000);
    expect(r.max).toEqual({ day: 2, amount: 600000 });
  });
  it('tháng đã qua: chia cho cả tháng', () => {
    const r = dayStats(days(30, { 10: 300000 }), '2026-11', '2026-12-06');
    expect(r.elapsed).toBe(30);
    expect(r.avg).toBe(10000);
  });
  it('tháng tương lai hoặc không có chi: không có số liệu', () => {
    expect(dayStats(days(31, {}), '2027-01', '2026-12-06')).toEqual({ elapsed: 0, avg: null, max: null });
    expect(dayStats(days(31, {}), '2026-12', '2026-12-06').max).toBeNull();
  });
});

describe('perDayAllowance', () => {
  it('chia phần ngân sách còn lại cho số ngày còn lại (tính cả hôm nay)', () => {
    // 06/12: còn 26 ngày (6→31). Còn 2.600.000 → 100.000 mỗi ngày
    expect(perDayAllowance(4000000, 1400000, '2026-12', '2026-12-06')).toEqual({ kind: 'ok', perDay: 100000, daysLeft: 26 });
  });
  it('làm tròn xuống', () => {
    expect(perDayAllowance(1000, 0, '2026-12', '2026-12-06')).toEqual({ kind: 'ok', perDay: 38, daysLeft: 26 });
  });
  it('hết hoặc vượt ngân sách', () => {
    expect(perDayAllowance(1000000, 1200000, '2026-12', '2026-12-06')).toEqual({ kind: 'over', over: 200000 });
    expect(perDayAllowance(1000000, 1000000, '2026-12', '2026-12-06')).toEqual({ kind: 'over', over: 0 });
  });
  it('chỉ áp dụng cho tháng hiện tại và khi có ngân sách tổng', () => {
    expect(perDayAllowance(undefined, 0, '2026-12', '2026-12-06')).toBeNull();
    expect(perDayAllowance(1000000, 0, '2026-11', '2026-12-06')).toBeNull();
    expect(perDayAllowance(1000000, 0, '2027-01', '2026-12-06')).toBeNull();
  });
});
