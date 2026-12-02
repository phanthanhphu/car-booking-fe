// Same address validation as CarBookingService; authorization remains server-side.
export function isCompanyManagerEmail(value) {
  const email = String(value ?? '').trim().toLowerCase();
  const at = email.indexOf('@');
  return at > 0 && at <= 64 && email.length <= 254 && /^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*@youngonevn\.com$/.test(email);
}
