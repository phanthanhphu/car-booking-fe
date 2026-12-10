// Match the approved directory only; do not accept arbitrary free-text names or addresses.
export const APPROVER_NOT_FOUND = 'This person is not currently on the approver list. Please contact Admin for assistance.';
export const APPROVER_NOT_FOUND_VI = 'Người này hiện tại chưa có trong danh sách phê duyệt. Vui lòng liên hệ Admin để được hỗ trợ.';
const emailKey = value => String(value ?? '').trim().toLowerCase();
const searchKey = value => emailKey(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g,'d').replace(/\s+/g,' ');
export function findApprovedManager(options,email){
  const key=emailKey(email);
  return key ? options.find(x=>emailKey(x.email)===key)||null : null;
}
export function filterApprovedManagers(options,query){
  const words=searchKey(query).split(' ').filter(Boolean);
  return options.filter(x=>{const text=searchKey([x.fullName,x.email,x.department,x.company].filter(Boolean).join(' '));return words.every(word=>text.includes(word));});
}
