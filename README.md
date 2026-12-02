# Youngone Car Booking System — Frontend

Frontend React 18 + MUI + Vite, chuyển đổi từ source Meeting Room Booking đã cung cấp.

## Các màn hình

- `/login` — Đăng nhập Domain hoặc System Account, nền/biểu tượng xe.
- `/dashboard` — Tổng quan yêu cầu theo quyền đang đăng nhập.
- `/new-car-request` — Gửi yêu cầu, bắt buộc nhập email người quản lý.
- `/my-car-bookings` — Yêu cầu của tôi, hủy trước khi chuyến bắt đầu, chấp nhận/từ chối giờ thay thế, lịch sử.
- `/manager-approvals` — Manager xử lý yêu cầu gửi đến đúng email tài khoản của mình.
- `/car-assignments` — Admin phân xe/tài xế, Pending, không thể bố trí, Start Trip, End Trip.
- `/car-calendar` — Lịch chuyến đã phân công.
- `/vehicles`, `/drivers` — Danh sách xe/tài xế (Admin).
- `/car-reports` — Danh sách yêu cầu, lọc trạng thái, xuất CSV (Admin).
- `/email-management` — Quản lý SMTP, sender, mail queue, retry, test email (Admin).
- `/users` — Quản lý người dùng và vai trò (Admin).

## Chạy FE trên Windows

Cài Node.js 20+ rồi chạy:

```powershell
npm ci
npm run dev -- --host 0.0.0.0
```

Mặc định IP server `10.232.100.69`, FE port `3005`, BE port `8085`. Nếu cần đổi, xem `.env`, `.env.example` và `src/config/network.js`. Vite chỉ đọc các giá trị này lúc **build**. Hướng dẫn Docker: `../README_DOCKER.md`.

Build production:

```powershell
npm run build
```

## Quyền

- `USER`: tạo yêu cầu và theo dõi yêu cầu của mình.
- `ROOM_MANAGER`: **quyền Manager/Approver được tái sử dụng từ source cũ**. Người này chỉ duyệt yêu cầu có `managerEmail` trùng email đăng nhập của họ.
- `ADMIN`: điều phối xe và tài xế, quản lý dữ liệu, mail, user, xem toàn bộ chuyến.
- `VIEWER`: chỉ đọc, không thể tạo yêu cầu mới.

## Ghi chú

- Email từ phần mềm có nút mở đường dẫn vào ứng dụng; **Manager phải đăng nhập để duyệt**.
- Email thực tế chỉ gửi khi Admin cấu hình và bật SMTP ở Email Management; kiểm tra `Mail Delivery History` để xác nhận trạng thái **SENT**.
- Các file màn hình phòng họp cũ không còn nằm trong navigation/routes đang dùng. Backend tắt các controller room booking qua profile.
- Lịch yêu cầu ở giao diện có nút Refresh, đồng thời tải lại định kỳ 30 giây. Backend luôn kiểm tra xung đột lúc phân công.
