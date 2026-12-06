export type Kind = 'chi' | 'thu';

export interface Category {
  id?: number;
  name: string;
  kind: Kind;
  order: number;
  hidden?: boolean;
}

export interface Transaction {
  id?: number;
  kind: Kind;
  /** Số nguyên đồng, luôn dương; chiều thu/chi do `kind` quyết định. */
  amount: number;
  categoryId: number;
  note: string;
  /** Ngày địa phương dạng YYYY-MM-DD, so sánh chuỗi được. */
  date: string;
  createdAt: number;
}

/** Hạn mức chi mỗi tháng. categoryId = 0 là ngân sách tổng. */
export interface Budget {
  categoryId: number;
  limit: number;
}
