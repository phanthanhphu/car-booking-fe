export function joinReasonText(reason,tr){
  switch(reason){
    case 'UNCHANGED':return tr('The approved route, vehicle, driver and times stay the same.','Giữ nguyên tuyến, xe, tài xế và giờ đã duyệt.');
    case 'ROUTE':return tr('The route or stop order changes.','Tuyến đường hoặc thứ tự điểm đón trả thay đổi.');
    case 'COST':return tr('Dispatch reported an additional cost.','Điều xe xác nhận có phát sinh chi phí.');
    case 'TIME':return tr('The departure or arrival time changes.','Giờ đi hoặc giờ đến thay đổi.');
    case 'STOPS':return tr('The stop schedule changes.','Giờ đón trả tại điểm dừng thay đổi.');
    case 'SPECIAL':return tr('A request needs its first dispatch approval.','Có yêu cầu đặc biệt hoặc do điều xe tạo cần duyệt lần đầu.');
    default:return tr('The existing plan has no verified approval.','Chưa có đủ thông tin xác nhận phương án đã được duyệt.');
  }
}

export const isJoinPlan=plan=>Boolean(plan?.submissionId?.startsWith('join-'));
export function decisionPath(plan){
  return isJoinPlan(plan)?'/car-bookings/join-proposals/'+encodeURIComponent(plan.submissionId)+'/decision':
    '/car-bookings/'+encodeURIComponent(plan.anchorId)+'/dispatch-decision';
}
