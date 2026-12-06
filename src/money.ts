/** Tiền luôn là số nguyên đồng, không dùng số thực. */

export function formatVND(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const digits = String(Math.abs(Math.trunc(amount)));
  return `${sign}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ₫`;
}

/** Đọc số tiền người dùng gõ. Trả về null nếu không hợp lệ hoặc <= 0. */
export function parseVND(input: string): number | null {
  const cleaned = input.replace(/[\s.,₫đĐ]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isSafeInteger(n) || n <= 0) return null;
  return n;
}

const OPERATORS = '+-×÷';
export const hasOperator = (input: string): boolean => /[+\-×÷*/]/.test(input);

/**
 * Tính phép tính người dùng gõ ở ô số tiền: + − × ÷, số nguyên, nhân chia trước.
 * Không dùng eval. Trả về số đồng đã làm tròn, hoặc null nếu chưa xong/sai/không dương.
 */
export function evalAmount(input: string): number | null {
  const s = input.replace(/[\s₫đĐ]/g, '').replace(/\*/g, '×').replace(/\//g, '÷');
  if (!s || !/^[\d.,+\-×÷]+$/.test(s)) return null;
  const parts = s.split(/([+\-×÷])/); // số, dấu, số, ...; dấu thừa/thiếu sinh ra chuỗi rỗng
  const nums: number[] = [];
  const ops: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) { ops.push(parts[i]); continue; }
    const digits = parts[i].replace(/[.,]/g, '');
    if (!/^\d+$/.test(digits)) return null;
    nums.push(Number(digits));
  }
  const terms = [nums[0]];
  const adds: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const b = nums[i + 1];
    if (ops[i] === '×') terms[terms.length - 1] *= b;
    else if (ops[i] === '÷') { if (b === 0) return null; terms[terms.length - 1] /= b; }
    else { adds.push(ops[i]); terms.push(b); }
  }
  let total = terms[0];
  adds.forEach((op, i) => { total = op === '+' ? total + terms[i + 1] : total - terms[i + 1]; });
  const result = Math.round(total);
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}

const groupThousands = (digits: string) =>
  digits.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Định dạng lại chuỗi đang gõ: chấm ngăn nghìn từng số, khoảng trắng quanh dấu, bỏ ký tự lạ. */
export function formatExpr(input: string): string {
  const out: string[] = [];
  let num = '';
  const flush = () => { if (num) { out.push(groupThousands(num)); num = ''; } };
  for (const ch of input) {
    if (ch >= '0' && ch <= '9') { num += ch; continue; }
    if (!'+-×÷*/'.includes(ch)) continue;
    const op = ch === '*' ? '×' : ch === '/' ? '÷' : ch;
    if (num) { flush(); out.push(op); }
    else if (out.length && OPERATORS.includes(out[out.length - 1])) out[out.length - 1] = op;
    // dấu ở đầu dòng: bỏ qua
  }
  flush();
  return out.join(' ');
}

/** Số tiền gọn cho ô hẹp (lịch): 950, 45k, 45,5k, 1,5tr. */
export function formatCompact(n: number): string {
  const a = Math.abs(Math.trunc(n));
  const f = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
  if (a >= 999500) return `${f(a / 1e6)}tr`;
  if (a >= 1000) return `${f(a / 1e3)}k`;
  return String(a);
}
