/** Màu danh mục: tránh lục/đỏ thuần vì hai màu đó dành riêng cho thu/chi. */
export const PALETTE = ['#3B6FD4', '#7B5BD6', '#C0508C', '#D9822B', '#B5933A', '#4C9A8F',
  '#6E8B3D', '#2B8CA8', '#9A6B4F', '#5C6B8A', '#C0654E', '#7F8F99'];

/** Màu ổn định theo mã danh mục, dùng chung cho danh sách và biểu đồ. */
export const catColor = (id: number): string => PALETTE[Math.abs(id) % PALETTE.length];
