// Keep recipient writes independent of SMTP status, outbox and other settings.
export function readRecipientList(data) {
  const rows = Array.isArray(data) ? data : data?.recipients;
  if (!Array.isArray(rows) || rows.some(r => !r || typeof r.email !== 'string' || typeof r.enabled !== 'boolean')) {
    throw new Error('Recipient list returned by the server is invalid.');
  }
  return rows;
}
const canonical = rows => JSON.stringify(rows.map(r => ({
  email: r.email.trim().toLowerCase(), name: (r.name || '').trim(), enabled: r.enabled
})).sort((a,b) => a.email.localeCompare(b.email)));
export async function persistRecipientList(api, path, rows) {
  await api.put(path, { recipients: rows });
  try {
    const saved = readRecipientList((await api.get(path)).data);
    if (canonical(saved) !== canonical(rows)) throw new Error('Recipient list mismatch');
    return saved;
  } catch {
    throw new Error('Unable to verify the saved recipient list. Try saving again, or discard changes and refresh.');
  }
}
