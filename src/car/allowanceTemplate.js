// BC cong tac phi(1).xlsx: keep row 3 English labels when present;
// use the appropriate part of row 2 for mixed labels. A and B remain hidden.
const columns = [
  ['STT','No.',9,7],
  ['Kết','Key',14,6],
  ['KIỂM TRA','CHECK',16,7],
  ['Quy đổi','Driver mapping',17,6],
  ['XUẤT PHÁT','Start',20,8],
  ['KẾT THÚC','End',20,8],
  ['TÀI XẾ','Driver',22,6],
  ['BIỂN SỐ XE','LICENSE PLATE',17,7],
  ['HÀNH TRÌNH','Itinerary',26,6],
  ['KHÁCH/HÀNG HOÁ','Items',28,6],
  ['CHI TIẾT','Detail',24,6],
  ['GHI CHÚ','Remark',23,6],
  ['SỐ NGÀY','DAY',14,9],
  ['KHU VỰC','ZONE',14,7],
  ['SỐ KHỐI 6 GIỜ','BLOCK',17,9],
  ['ĐƠN GIÁ / KHỐI 6 GIỜ','Unit amount/ block',19,10],
  ['PHỤ CẤP ĂN','Business allowance',19,10],
  ['Rửa xe, vá vỏ, khác...','Washing car,\ntire patch, others',23,10],
  ['Phòng ở','Accommodation',20,10],
  ['phí gửi xe','Parking\nfee',16,10],
  ['vé','BOT, others',15,10],
  ['Tiền Xăng dầu đổ ngoài','Fuel',22,10],
  ['số Lít','Other',13,11],
  ['TỈNH','Province',17,6],
  ['TỔNG CỘNG','TOTAL',18,10]
];
export default {
  headers:[0,1].map(index=>columns.map(c=>c[index])),
  widths:columns.map(c=>c[2]),
  body:columns.map(c=>c[3]),
  footer:columns.map((c,i)=>i===22?13:c[3]===10?12:3)
};
