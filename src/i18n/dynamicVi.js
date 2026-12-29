const roleVi = (role) => {
  const r = String(role || '').trim();
  if (r === 'Admin') return 'Quản trị viên';
  if (r === 'Car Booking Manager') return 'Điều phối xe';
  if (r === 'Manager') return 'Quản lý';
  if (r === 'Dispatch Manager') return 'Quản lý điều xe';
  return r;
};

const fieldVi = (field) => {
  const map = {
    Name: 'Tên',
    'Full name': 'Họ và tên',
    Email: 'Email',
    Password: 'Mật khẩu',
    Username: 'Tên đăng nhập',
    'Plate number': 'Biển số xe',
    'Vehicle name': 'Tên xe',
    'Driver name': 'Tên tài xế',
    'License number': 'Số giấy phép lái xe',
    Phone: 'Số điện thoại',
    Address: 'Địa chỉ',
    Province: 'Tỉnh/Thành phố',
    Purpose: 'Mục đích chuyến đi',
    Reason: 'Lý do',
    Note: 'Ghi chú',
    Title: 'Tiêu đề',
    Subject: 'Tiêu đề email',
    Department: 'Phòng ban',
    'Pickup location': 'Điểm đón',
    Destination: 'Điểm đến',
    'Policy name': 'Tên kỳ cấu hình',
  };
  return map[field] || field;
};

const RULES = [
  // Seat capacity
  [
    /^Not enough seats\. This trip requires (\d+) seats, but the selected (?:vehicle|car) has only (\d+) seats\. Please select a larger (?:vehicle|car)\.$/,
    (m) => `Không đủ ghế. Chuyến cần ${m[1]} ghế, xe đã chọn chỉ có ${m[2]} ghế. Hãy chọn xe lớn hơn.`,
  ],
  // Notification titles (dynamic)
  [/^(.+?) approved your request$/, (m) => `${roleVi(m[1])} đã phê duyệt yêu cầu của bạn`],
  [/^Car request deleted by (.+)$/, (m) => `Yêu cầu đặt xe đã bị ${roleVi(m[1])} xóa`],
  [/^Car schedule updated by (.+)$/, (m) => `Lịch xe đã được ${roleVi(m[1])} cập nhật`],

  // Notification messages (CarBookingService)
  [
    /^(.+?) — (Admin|Manager|Car Booking Manager|Dispatch Manager) deleted this request\. Reason: (.+)$/,
    (m) => `${m[1]} — ${roleVi(m[2])} đã xóa yêu cầu này. Lý do: ${m[3]}`,
  ],
  [
    /^(Admin|Manager|Car Booking Manager|Dispatch Manager) deleted this request\. Reason: (.+)$/,
    (m) => `${roleVi(m[1])} đã xóa yêu cầu này. Lý do: ${m[2]}`,
  ],
  [/^(.+?) — The car request has been cancelled\.$/, (m) => `${m[1]} — Yêu cầu đặt xe đã bị hủy.`],
  [/^(.+?) — (.+)$/, (m) => {
    const body = translateDynamicVi(m[2]);
    return body ? `${m[1]} — ${body}` : null;
  }],
  [
    /^(.+?) submitted a request; assignment is locked until Manager or Admin approval\.$/,
    (m) => `${m[1]} đã gửi yêu cầu; việc xếp xe đang tạm khóa cho đến khi Quản lý hoặc Quản trị viên phê duyệt.`,
  ],
  [
    /^(.+?) submitted a request exempt from manager approval\.$/,
    (m) => `${m[1]} đã gửi yêu cầu được miễn duyệt quản lý.`,
  ],
  [
    /^(.+?) submitted a booking with unverified locations\. Verify the notes before dispatch\.$/,
    (m) => `${m[1]} đã gửi yêu cầu có địa điểm chưa xác minh. Vui lòng kiểm tra ghi chú trước khi điều xe.`,
  ],
  [/^(.+?) is awaiting car assignment\.$/, (m) => `${m[1]} đang chờ phân xe.`],
  [/^(.+?) is waiting for return transport\.$/, (m) => `${m[1]} đang chờ sắp xếp xe chiều về.`],
  [/^(.+?) arrived after the planned return time\.$/, (m) => `${m[1]} đã đến sau giờ về dự kiến.`],
  [/^(.+?) requested a car to (.+)$/, (m) => `${m[1]} đã yêu cầu đặt xe đi ${m[2]}`],
  [/^(.+?) requested a car\.$/, (m) => `${m[1]} đã yêu cầu đặt xe.`],
  [/^(.+?) updated a car request\.$/, (m) => `${m[1]} đã cập nhật yêu cầu đặt xe.`],
  [
    /^(.+?) updated a request ready for assignment\.$/,
    (m) => `${m[1]} đã cập nhật yêu cầu sẵn sàng phân xe.`,
  ],
  [
    /^(.+?) updated a request that requires approval\.$/,
    (m) => `${m[1]} đã cập nhật yêu cầu cần phê duyệt.`,
  ],
  [/^(.+?) has an updated approved request\.$/, (m) => `${m[1]} có yêu cầu đã duyệt vừa được cập nhật.`],
  [
    /^(.+?) \/ (.+?); Pickup: (.+?); Estimated arrival: (.+)$/,
    (m) => `${m[1]} / ${m[2]}; Giờ đón: ${m[3]}; Dự kiến đến: ${m[4]}`,
  ],
  [
    /^A user requested a new (pickup|destination) location\. Verify the address before adding it\.$/,
    (m) => `Người dùng đề xuất ${m[1] === 'pickup' ? 'điểm đón' : 'điểm đến'} mới. Hãy xác minh địa chỉ trước khi thêm.`,
  ],
  [
    /^You can now select (.+?) when booking a car\.$/,
    (m) => `Bạn hiện có thể chọn ${m[1]} khi đặt xe.`,
  ],
  [/^Reason: (.+)$/, (m) => `Lý do: ${m[1]}`],

  // Notification messages (UserService)
  [
    /^(.+?) signed in with Domain for the first time and was added automatically\.$/,
    (m) => `${m[1]} vừa đăng nhập lần đầu bằng tài khoản Domain và đã được tự động thêm vào hệ thống.`,
  ],
  [/^Your Car Booking account was created by (.+?)\.$/, (m) => `Tài khoản Car Booking của bạn đã được tạo bởi ${m[1]}.`],
  [/^Your account information was updated by (.+?)\.$/, (m) => `Thông tin tài khoản của bạn đã được cập nhật bởi ${m[1]}.`],
  [/^Your Car Booking account was enabled by (.+?)\.$/, (m) => `Tài khoản Car Booking của bạn đã được kích hoạt bởi ${m[1]}.`],
  [
    /^Your password was reset by (.+?)\. Sign in using the temporary password provided by Admin\.$/,
    (m) => `Mật khẩu của bạn đã được đặt lại bởi ${m[1]}. Hãy đăng nhập bằng mật khẩu tạm do Quản trị viên cung cấp.`,
  ],
  [/^(.+?) reset the password for (.+?)\.$/, (m) => `${m[1]} đã đặt lại mật khẩu cho ${m[2]}.`],
  [/^(.+?) created (.+?)\.$/, (m) => `${m[1]} đã tạo tài khoản ${m[2]}.`],
  [/^(.+?) updated (.+?)\.$/, (m) => `${m[1]} đã cập nhật ${m[2]}.`],
  [/^(.+?) deleted (.+?)\.$/, (m) => `${m[1]} đã xóa ${m[2]}.`],
  [/^(.+?) enabled (.+?)\.$/, (m) => `${m[1]} đã kích hoạt ${m[2]}.`],
  [/^(.+?) disabled (.+?)\.$/, (m) => `${m[1]} đã vô hiệu hóa ${m[2]}.`],

  // Backend dynamic error messages
  [/^Request failed \((\d+)\)$/, (m) => `Yêu cầu thất bại (mã lỗi ${m[1]}).`],
  [
    /^Driver (.+?) is on leave during the selected trip dates\.$/,
    (m) => `Tài xế ${m[1]} đang trong lịch nghỉ vào ngày chuyến đi đã chọn.`,
  ],
  [
    /^Effective period overlaps with existing policy: (.+)$/,
    (m) => `Khoảng thời gian hiệu lực bị trùng với kỳ cấu hình hiện có: ${m[1]}`,
  ],
  [/^Duplicate province: (.+)$/, (m) => `Tỉnh/Thành phố bị trùng: ${m[1]}`],
  [/^Duplicate admin recipient: (.+)$/, (m) => `Email người nhận quản trị bị trùng: ${m[1]}`],
  [
    /^An enabled login account with matching email is required: (.+)$/,
    (m) => `Cần có tài khoản đăng nhập đang hoạt động với email khớp: ${m[1]}`,
  ],
  [/^Employee is missing or resigned: (.+)$/, (m) => `Nhân viên không tồn tại hoặc đã nghỉ việc: ${m[1]}`],
  [/^Unsupported variable: (.+)$/, (m) => `Biến không được hỗ trợ: ${m[1]}`],
  [/^Remaining route needs manual review: (.+)$/, (m) => `Lộ trình còn lại cần kiểm tra thủ công: ${m[1]}`],
  [/^Cannot read Excel: (.+)$/, (m) => `Không thể đọc file Excel: ${m[1]}`],
  [/^(.+?) is required\.$/, (m) => `Vui lòng nhập ${fieldVi(m[1])}.`],
  [/^(.+?) is too long\.$/, (m) => `${fieldVi(m[1])} vượt quá độ dài cho phép.`],
  [
    /^Proposed time (accepted|declined)\.$/,
    (m) => (m[1] === 'accepted' ? 'Đã chấp nhận thời gian đề xuất.' : 'Đã từ chối thời gian đề xuất.'),
  ],
];

export function translateDynamicVi(text) {
  if (typeof text !== 'string' || !text) return null;
  for (const [pattern, formatter] of RULES) {
    const match = pattern.exec(text);
    if (match) {
      const result = formatter(match);
      if (result) return result;
    }
  }
  return null;
}
