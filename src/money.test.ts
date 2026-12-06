import { describe, expect, it } from 'vitest';
import { formatVND, parseVND } from './money';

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
