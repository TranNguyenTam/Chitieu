import Dexie, { type Table } from 'dexie';
import type { Budget, Category, Kind, Transaction } from './types';

interface Meta { key: string; value: unknown }

export class ChiTieuDB extends Dexie {
  categories!: Table<Category, number>;
  transactions!: Table<Transaction, number>;
  meta!: Table<Meta, string>;
  budgets!: Table<Budget, number>;

  constructor(name = 'chitieu') {
    super(name);
    this.version(1).stores({
      categories: '++id, kind, order',
      transactions: '++id, date, kind, categoryId',
      meta: 'key',
    });
    this.version(2).stores({ budgets: 'categoryId' });
  }
}

const DEFAULTS: Record<Kind, string[]> = {
  chi: ['Ăn uống', 'Đi lại', 'Nhà ở', 'Điện nước', 'Internet - điện thoại', 'Mua sắm',
        'Sức khỏe', 'Giáo dục', 'Giải trí', 'Gia đình', 'Quà tặng - hiếu hỉ', 'Khác'],
  thu: ['Lương', 'Thưởng', 'Kinh doanh', 'Được tặng', 'Khác'],
};

/** Chỉ chạy một lần cho mỗi CSDL; người dùng xóa danh mục thì không tự thêm lại. */
export async function seedCategories(db: ChiTieuDB): Promise<void> {
  await db.transaction('rw', db.categories, db.meta, async () => {
    if (await db.meta.get('seeded')) return;
    for (const kind of ['chi', 'thu'] as Kind[]) {
      await db.categories.bulkAdd(DEFAULTS[kind].map((name, order) => ({ name, kind, order })));
    }
    await db.meta.put({ key: 'seeded', value: true });
  });
}

export const db = new ChiTieuDB();
