import { describe, expect, it } from 'vitest';
import { evalAmount, formatCompact, formatExpr, formatVND, hasOperator, parseVND } from './money';

describe('formatVND', () => {
  it('nhóm hàng nghìn bằng dấu chấm', () => {
    expect(formatVND(1234567)).toBe('1.234.567 ₫');
    expect(formatVND(0)).toBe('0 ₫');
    expect(formatVND(999)).toBe('999 ₫');
  });
  it('số âm giữ dấu trừ', () => {
    expect(formatVND(-50000)).toBe('-50.000 ₫');
  });
});

describe('parseVND', () => {
  it('đọc số nguyên có hoặc không có dấu chấm/phẩy/khoảng trắng', () => {
    expect(parseVND('50000')).toBe(50000);
    expect(parseVND('1.234.567')).toBe(1234567);
    expect(parseVND('1,234,567')).toBe(1234567);
    expect(parseVND(' 25 000 ₫ ')).toBe(25000);
  });
  it('từ chối chuỗi rỗng, chữ, số âm và số 0', () => {
    expect(parseVND('')).toBeNull();
    expect(parseVND('abc')).toBeNull();
    expect(parseVND('-5000')).toBeNull();
    expect(parseVND('0')).toBeNull();
  });
  it('từ chối số vượt giới hạn an toàn', () => {
    expect(parseVND('99999999999999999999')).toBeNull();
  });
});

describe('evalAmount', () => {
  it('cộng nhiều khoản, chấp nhận dấu chấm ngăn nghìn và khoảng trắng', () => {
    expect(evalAmount('45.000 + 30.000')).toBe(75000);
    expect(evalAmount('45000+30000+5000')).toBe(80000);
    expect(evalAmount(' 50.000 - 20.000 ')).toBe(30000);
  });
  it('nhân chia trước, cộng trừ sau', () => {
    expect(evalAmount('10000 + 5000 × 2')).toBe(20000);
    expect(evalAmount('10000+5000*2')).toBe(20000);
    expect(evalAmount('300.000 ÷ 3')).toBe(100000);
    expect(evalAmount('300000/3 + 1000')).toBe(101000);
  });
  it('làm tròn đến đồng', () => {
    expect(evalAmount('100000 ÷ 3')).toBe(33333);
    expect(evalAmount('100000 ÷ 6')).toBe(16667);
  });
  it('một số thường vẫn hoạt động như trước', () => {
    expect(evalAmount('1.234.567')).toBe(1234567);
    expect(evalAmount('25 000 ₫')).toBe(25000);
  });
  it('từ chối phép tính chưa xong hoặc sai', () => {
    for (const bad of ['', '45000 +', '+5000', '5000 + + 1', '5000 abc', 'abc', '0', '5000 ÷ 0', '(1+2)', '1.5 + 2,5x']) {
      expect(evalAmount(bad), bad).toBeNull();
    }
  });
  it('từ chối kết quả không dương hoặc quá lớn', () => {
    expect(evalAmount('20000 - 50000')).toBeNull();
    expect(evalAmount('20000 - 20000')).toBeNull();
    expect(evalAmount('99999999999 × 99999999999')).toBeNull();
  });
});

describe('hasOperator', () => {
  it('nhận biết có phép tính', () => {
    expect(hasOperator('45.000')).toBe(false);
    expect(hasOperator('45.000 + 1')).toBe(true);
    expect(hasOperator('45000*2')).toBe(true);
  });
});

describe('formatExpr (định dạng khi đang gõ)', () => {
  it('chấm ngăn nghìn từng số, khoảng trắng quanh dấu', () => {
    expect(formatExpr('45000+30000')).toBe('45.000 + 30.000');
    expect(formatExpr('1234567')).toBe('1.234.567');
    expect(formatExpr('')).toBe('');
  });
  it('đang gõ dở vẫn giữ dấu cuối', () => {
    expect(formatExpr('45000+')).toBe('45.000 +');
  });
  it('dấu liên tiếp thì dấu sau thay dấu trước; dấu đầu dòng bị bỏ', () => {
    expect(formatExpr('45000+-')).toBe('45.000 -');
    expect(formatExpr('+5')).toBe('5');
    expect(formatExpr('*')).toBe('');
  });
  it('đổi * và / sang × ÷, bỏ ký tự lạ', () => {
    expect(formatExpr('2*3/4')).toBe('2 × 3 ÷ 4');
    expect(formatExpr('abc12x')).toBe('12');
  });
  it('gõ tiếp từ chuỗi đã định dạng không bị lệch', () => {
    expect(formatExpr('45.000 + 30.0000')).toBe('45.000 + 300.000');
  });
});

describe('formatCompact (số tiền gọn cho ô lịch)', () => {
  it('dưới nghìn giữ nguyên', () => {
    expect(formatCompact(950)).toBe('950');
  });
  it('nghìn dùng k, tối đa một chữ số thập phân, bỏ ,0', () => {
    expect(formatCompact(1000)).toBe('1k');
    expect(formatCompact(45000)).toBe('45k');
    expect(formatCompact(45500)).toBe('45,5k');
    expect(formatCompact(550000)).toBe('550k');
  });
  it('triệu dùng tr', () => {
    expect(formatCompact(1500000)).toBe('1,5tr');
    expect(formatCompact(20000000)).toBe('20tr');
    expect(formatCompact(1234567)).toBe('1,2tr');
  });
  it('sát ranh giới triệu không ra 1000k', () => {
    expect(formatCompact(999600)).toBe('1tr');
    expect(formatCompact(999400)).toBe('999,4k');
  });
});
