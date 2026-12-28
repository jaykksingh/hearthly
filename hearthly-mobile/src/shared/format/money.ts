/** Indian digit grouping: 1,25,000. Used as a fallback when Intl is missing. */
function groupIndian(intPart: string): string {
  if (intPart.length <= 3) {
    return intPart;
  }
  const last3 = intPart.slice(-3);
  const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/**
 * Money in INR with Indian grouping and no decimals unless paise exist:
 * 1250 -> "₹1,250", 125000 -> "₹1,25,000", 249.5 -> "₹249.50".
 * Equivalent to Intl.NumberFormat('en-IN', { style: 'currency', currency:
 * 'INR', maximumFractionDigits: 0 }) for whole rupees (DESIGN_SPEC 2.3).
 */
export function formatMoney(rupees: number): string {
  const negative = rupees < 0;
  const abs = Math.abs(rupees);
  const paise = Math.round(abs * 100);
  const hasPaise = paise % 100 !== 0;
  let body: string;
  try {
    body = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: hasPaise ? 2 : 0,
    }).format(paise / 100);
    // Some JS engines ignore the locale; verify the grouping.
    if (paise / 100 >= 100000 && !/\d,\d{2},\d{3}/.test(body)) {
      throw new Error('no en-IN grouping');
    }
  } catch {
    const [i, f] = (paise / 100).toFixed(hasPaise ? 2 : 0).split('.');
    body = f ? `${groupIndian(i)}.${f}` : groupIndian(i);
  }
  return `${negative ? '-' : ''}₹${body}`;
}

/** Money fields in API responses are integer paise. */
export const formatPaise = (paise: number): string => formatMoney(paise / 100);
