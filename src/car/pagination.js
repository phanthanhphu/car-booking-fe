export const PAGE_SIZES = [5, 10, 20, 50];
export function paginate(rows, page, size) {
  const safeSize = Math.max(1, Math.floor(Number(size) || 10));
  const safePage = Math.max(0, Math.min(Math.floor(Number(page) || 0), Math.max(0, Math.ceil(rows.length / safeSize) - 1)));
  return { page: safePage, rows: rows.slice(safePage * safeSize, (safePage + 1) * safeSize), count: rows.length };
}
