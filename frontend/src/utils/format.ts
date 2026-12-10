const vndFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

/** Format an amount as Vietnamese dong, e.g. 65000 -> "65.000 ₫". */
export const formatVnd = (amount: number | null | undefined): string =>
  vndFormatter.format(Number.isFinite(amount) ? (amount as number) : 0);
