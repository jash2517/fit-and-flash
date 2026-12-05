const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(rupees: number): string {
  return inrFormatter.format(Math.round(rupees));
}

export function formatPaiseAsINR(paise: number): string {
  return inrFormatter.format(Math.round(paise / 100));
}
