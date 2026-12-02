# Car Booking — Checklist kiểm thử giao diện và nghiệm thu

## 1. Đóng vai người sử dụng

| Mã | Vai trò | Ca kiểm tra | Kỳ vọng | Kết quả hiện tại |
|---|---|---|---|---|
| U01 | Requester | Login Domain/System | Đăng nhập được và đến Dashboard | Cần kiểm thử với BE |
| U02 | Requester | Tạo request, điền Manager Email | Manager nhận được yêu cầu đúng người | Có UI/API; cần thử gửi thật |
| U03 | Requester | Xem My Requests, tìm kiếm, lọc | Đúng trạng thái, đọc được chi tiết/lịch sử | Đã rà mã; cần browser test |
| U04 | Requester | Chấp nhận/từ chối lịch Admin đề xuất | Cập nhật trạng thái và gửi thông báo | Có UI/API; cần kiểm thử tích hợp |
| U05 | Manager | Duyệt đúng email | Chỉ có request gửi email của Manager | Có UI/API; cần kiểm thử phân quyền |
| U06 | Manager | Reject có lý do | Không Reject nếu chưa nhập lý do | Đã rà mã; cần browser test |
| U07 | Admin | Phân xe và tài xế | Không thể chọn resource đang bận cùng giờ | Có kiểm tra UI/BE; cần thử hai lịch trùng |
| U08 | Admin | Pending và gửi đề xuất | Có thời hạn + lý do; hai giờ đề xuất hợp lệ | Đã rà mã; cần browser test |
| U09 | Admin | End Trip | Hoàn tất và giải phóng xe | Có UI/API; cần kiểm thử MongoDB |
| U10 | Admin | SMTP sender / Test Email | Test mail gửi tới hộp thư thật | Có UI/API; cần kiểm thử SMTP |

## 2. Đóng vai UI/UX Designer

- [x] Dùng lại theme/layout/sidebar/header cũ.
- [x] Đồng bộ page header, card, form, status chip và nút hành động.
- [x] Bảng request gọn và có hộp thoại chi tiết.
- [x] Responsive bảng cho mobile bằng thẻ và phân trang.
- [x] Dashboard có KPI và hành động theo vai trò.
- [x] Lịch có điều hướng tuần và danh sách từng ngày.
- [x] Login nền ô tô và icon Car Booking.

## 3. Đóng vai Tester — kiểm tra nguồn đã chạy

- [x] Parser đọc thành công 46/46 file JS/JSX.
- [x] 42/42 kiểm tra nguồn tĩnh đạt (bao gồm routes, permission, trang và config).
- [x] Không còn module Booking Room thừa trong chuỗi import FE đang dùng.
- [x] TableContainer giới hạn tràn ngang và Main có minWidth=0.
- [ ] Browser render kiểm tra ở 320, 390, 768, 1024, 1366, 1920px (**chưa chạy**, môi trường thiếu npm packages).
- [ ] Kiểm tra tất cả form nhập liệu, modal, overflow, trạng thái rỗng, loading trên browser.
- [ ] Kiểm tra `npm run build` và Docker container khởi động trên server thật.

## 4. Đóng vai người nghiệm thu

**Chưa nên nghiệm thu hoàn tất chỉ dựa trên kiểm tra tĩnh.** Sau khi triển khai bản FE này cùng Backend Gradle, thực hiện U01–U10, xác nhận email gửi thật, dữ liệu MongoDB, quyền Requester/Manager/Admin và màn hình trên nhiều độ phân giải. Chỉ ký nghiệm thu khi tất cả các mục còn trống đạt.

Cấu hình triển khai: FE `10.232.100.69:3005` (Docker), BE `10.232.100.69:8085` (Gradle), MongoDB `car_booking`.
