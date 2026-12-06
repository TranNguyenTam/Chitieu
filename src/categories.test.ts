import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChiTieuDB, seedCategories } from './db';
import { addCategory, renameCategory, setHidden } from './categories';

let db: ChiTieuDB;
beforeEach(async () => {
  db = new ChiTieuDB(`c-${Math.random()}`);
  await seedCategories(db);
});

describe('addCategory', () => {
  it('thêm vào cuối danh sách của đúng loại', async () => {
    const before = Math.max(...(await db.categories.where('kind').equals('chi').toArray()).map((x) => x.order));
    const id = await addCategory(db, '  Thú cưng ', 'chi');
    expect(await db.categories.get(id)).toMatchObject({ name: 'Thú cưng', kind: 'chi', order: before + 1 });
  });
  it('từ chối tên rỗng, quá dài, trùng (không phân biệt hoa thường, kể cả danh mục đã ẩn)', async () => {
    await expect(addCategory(db, '   ', 'chi')).rejects.toThrow();
    await expect(addCategory(db, 'x'.repeat(31), 'chi')).rejects.toThrow();
    await expect(addCategory(db, 'ăn uống', 'chi')).rejects.toThrow();
    const id = (await db.categories.filter((c) => c.name === 'Giải trí').first())!.id!;
    await setHidden(db, id, true);
    await expect(addCategory(db, 'GIẢI TRÍ', 'chi')).rejects.toThrow();
  });
  it('cho phép cùng tên ở loại khác', async () => {
    await expect(addCategory(db, 'Khác', 'thu')).rejects.toThrow(); // đã có sẵn "Khác" loại thu
    await expect(addCategory(db, 'Lương', 'chi')).resolves.toBeTypeOf('number');
  });
});

describe('renameCategory / setHidden', () => {
  it('đổi tên, giữ nguyên id nên giao dịch cũ vẫn liên kết', async () => {
    const id = (await db.categories.filter((c) => c.name === 'Đi lại').first())!.id!;
    await renameCategory(db, id, 'Xe cộ');
    expect((await db.categories.get(id))!.name).toBe('Xe cộ');
  });
  it('đổi tên trùng danh mục khác thì từ chối; đổi lại chính tên cũ thì được', async () => {
    const id = (await db.categories.filter((c) => c.name === 'Đi lại').first())!.id!;
    await expect(renameCategory(db, id, 'Ăn uống')).rejects.toThrow();
    await expect(renameCategory(db, id, 'đi lại')).resolves.toBeUndefined();
  });
  it('ẩn và hiện lại', async () => {
    const id = (await db.categories.filter((c) => c.name === 'Đi lại').first())!.id!;
    await setHidden(db, id, true);
    expect((await db.categories.get(id))!.hidden).toBe(true);
    await setHidden(db, id, false);
    expect((await db.categories.get(id))!.hidden).toBeFalsy();
  });
});
