# Car Booking FE — Bản chỉnh giao diện theo layout Booking Room

## Mục tiêu
Giữ nền tảng giao diện cũ của Booking Room (DashboardLayout, PageHeader, MainCard, DataTable, StatTiles và MUI theme). Chỉ thay các trang nghiệp vụ sang Car Booking. FE vẫn gọi Backend tại `http://10.232.100.69:8085`, chạy bên ngoài qua `http://10.232.100.69:3005`.

## Những thay đổi đã thực hiện

1. **Khung trang:** Sidebar và Header cũ, sửa `minWidth: 0` và giới hạn tràn ngang nội dung.
2. **Bảng Car Request:** Gom cột thành lộ trình, lịch, xe/tài xế, trạng thái, thao tác; thêm Search, Status filter, Pagination, Details và History. Trên màn hình nhỏ hiện thẻ theo từng request.
3. **New Car Request:** Chia 3 phần (Requester/Manager, Schedule, Trip Details), kiểm tra ngày và số khách, hiển thị rõ bước duyệt.
4. **Dashboard:** Dùng lại StatTiles của Booking Room, bố cục dễ nhìn, quick actions theo vai trò.
5. **Manager Approvals:** Phân biệt rõ yêu cầu chờ duyệt và lịch sử; hộp thoại xác nhận trước Approve/Reject.
6. **Admin Assignments:** Phân chia awaiting/active/closed, phân công xe/tài xế có kiểm tra tài nguyên đang bận; xử lý Pending, Unable, Start và End Trip.
7. **Car Calendar:** Giao diện lịch tuần có Previous/Next/Today và danh sách chuyến của ngày đã chọn.
8. **Vehicle/Driver Management:** Dùng DataTable cũ với tìm kiếm, lọc trạng thái, chỉnh sửa, vô hiệu hóa hoặc xóa theo điều kiện BE.
9. **Email Management:** Chuẩn hóa trang cấu hình SMTP, danh sách sender, email đích, test mail, lịch sử outbox; bảng rộng được cuộn *bên trong* card.
10. **Dọn dẹp:** Loại bỏ 41 file JS/JSX kế thừa từ Booking Room không còn dùng. AppDataContext chỉ còn quản lý tài khoản và thông báo. Vai trò `ROOM_MANAGER` vẫn giữ mã kỹ thuật tương thích BE nhưng hiển thị thành `MANAGER`.

## Chạy local (nếu máy có Node.js/npm và truy cập được npm registry)

```powershell
cd "D:\Car Booking\carbooking_fe"
npm ci
npm run dev
```

## Build và chạy lại Docker FE trên server 10.232.100.69

Mở PowerShell tại thư mục `carbooking_fe`:

```powershell
docker build --no-cache --build-arg VITE_SERVER_IP=10.232.100.69 --build-arg VITE_FRONTEND_PORT=3005 --build-arg VITE_BACKEND_PORT=8085 --build-arg VITE_PROTOCOL=http -t youngone-carbooking-fe:ui-refined .
docker rm -f youngone-carbooking-fe
docker run -d --name youngone-carbooking-fe --restart unless-stopped -p 3005:80 youngone-carbooking-fe:ui-refined
```

Hoặc chạy script `docker-rebuild-fe.ps1` trong thư mục FE để build trước và thay container sau khi build thành công.

Sau đó mở `http://10.232.100.69:3005` và nhấn **Ctrl + F5** để tải giao diện mới.

## Tình trạng kiểm tra

- 42/42 kiểm tra nguồn tĩnh đạt, gồm tồn tại route, kết nối các component, bảo vệ quyền Viewer, tính đầy đủ của các màn hình Car Booking, điều kiện responsive và biến mạng.
- 46/46 file JS/JSX được phân tích cú pháp thành công, không có lỗi parser.
- Các import nội bộ đã được rà soát; giữ asset (nền login và logo) đúng đường dẫn.
- **Chưa thể chạy `npm ci` / `npm run build` đầy đủ tại môi trường bàn giao vì npm registry không truy cập được.** Không được coi là đã test hiển thị browser hoặc đã nghiệm thu tích hợp.
- Cần nghiệm thu thực tế với Backend Gradle (MongoDB database `car_booking`), SMTP thật và các tài khoản Requester/Manager/Admin trước khi sử dụng chính thức.

Đọc thêm `QA_UAT_CAR_BOOKING.md` để nghiệm thu đầy đủ.
