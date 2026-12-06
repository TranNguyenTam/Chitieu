import { describe, expect, it } from 'vitest';
import { formatDateVN, monthRange, shiftMonth, todayLocal, weekdayVN } from './dates';

describe('dates', () => {
  it('todayLocal dùng ngày địa phương, không lệch múi giờ', () => {
    expect(todayLocal(new Date(2026, 11, 6, 23, 59))).toBe('2026-12-06');
    expect(todayLocal(new Date(2026, 0, 1, 0, 1))).toBe('2026-01-01');
  });
  it('monthRange xử lý tháng 2 và năm nhuận', () => {
    expect(monthRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });
  it('shiftMonth qua ranh giới năm', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
  it('formatDateVN', () => {
    expect(formatDateVN('2026-12-05')).toBe('05/12/2026');
  });
  it('weekdayVN', () => {
    expect(weekdayVN('2026-12-06')).toBe('Chủ nhật');
    expect(weekdayVN('2026-12-07')).toBe('Thứ hai');
    expect(weekdayVN('2028-02-29')).toBe('Thứ ba');
  });
});
