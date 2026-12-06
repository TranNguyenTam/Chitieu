# ChiTieu

Ứng dụng quản lý chi tiêu cá nhân (PWA). Dữ liệu chỉ lưu trong trình duyệt của thiết bị (IndexedDB), không có máy chủ.

## Chức năng
- Nhập thu/chi, danh mục, ghi chú, ngày; sửa/xóa; lịch sử theo tháng
- Ô số tiền nhận phép tính (+ − × ÷), ví dụ `45.000 + 30.000`, kết quả hiện ngay
- Lịch tháng: ô từng ngày đậm nhạt theo mức chi, bấm ngày để xem chi tiết hoặc thêm giao dịch; chi trung bình, ngày chi nhiều nhất, số có thể chi mỗi ngày
- Ngân sách tổng và theo danh mục, cảnh báo ở 80% và 100%
- Báo cáo: biểu đồ tròn theo danh mục, cột theo ngày, 6 tháng gần nhất, so sánh tháng trước
- Quản lý danh mục (thêm, đổi tên, ẩn/hiện)
- Sao lưu/khôi phục bằng file JSON

## Phát triển
```
npm install
npm run dev      # http://localhost:5173
npm test         # vitest
npm run build    # ra thư mục dist
```

## Đưa lên Vercel
1. Tạo repo trên GitHub, đẩy mã nguồn lên.
2. Trên vercel.com: Add New → Project → chọn repo.
3. Framework Preset: **Vite** (tự nhận). Build Command `npm run build`, Output Directory `dist`. Không cần biến môi trường.
4. Sau khi deploy, mở địa chỉ `https://...vercel.app` bằng Chrome trên Android, bấm menu ⋮ → **Cài đặt ứng dụng** (hoặc "Thêm vào màn hình chính").

## Lưu ý dữ liệu
Dữ liệu nằm trên từng thiết bị/trình duyệt, không đồng bộ giữa các máy. Xóa dữ liệu trình duyệt hoặc gỡ ứng dụng sẽ mất dữ liệu: hãy dùng **Cài đặt → Xuất file sao lưu** định kỳ.
