import type { ChiTieuDB } from './db';
import type { Kind } from './types';

const MAX_LEN = 30;
const same = (a: string, b: string) => a.localeCompare(b, 'vi', { sensitivity: 'accent' }) === 0
  || a.toLocaleLowerCase('vi') === b.toLocaleLowerCase('vi');

async function checkName(db: ChiTieuDB, name: string, kind: Kind, selfId?: number): Promise<string> {
  const n = name.trim();
  if (!n) throw new Error('Tên danh mục không được để trống');
  if (n.length > MAX_LEN) throw new Error(`Tên danh mục tối đa ${MAX_LEN} ký tự`);
  const all = await db.categories.where('kind').equals(kind).toArray(); // gồm cả danh mục đã ẩn
  if (all.some((c) => c.id !== selfId && same(c.name, n))) throw new Error('Đã có danh mục trùng tên');
  return n;
}

export async function addCategory(db: ChiTieuDB, name: string, kind: Kind): Promise<number> {
  const n = await checkName(db, name, kind);
  const all = await db.categories.where('kind').equals(kind).toArray();
  const order = all.reduce((m, c) => Math.max(m, c.order), -1) + 1;
  return db.categories.add({ name: n, kind, order });
}

export async function renameCategory(db: ChiTieuDB, id: number, name: string): Promise<void> {
  const c = await db.categories.get(id);
  if (!c) throw new Error('Không tìm thấy danh mục');
  await db.categories.update(id, { name: await checkName(db, name, c.kind, id) });
}

/** Không xóa hẳn: giao dịch cũ vẫn cần tên danh mục để hiển thị. */
export async function setHidden(db: ChiTieuDB, id: number, hidden: boolean): Promise<void> {
  if ((await db.categories.update(id, { hidden })) === 0) throw new Error('Không tìm thấy danh mục');
}
