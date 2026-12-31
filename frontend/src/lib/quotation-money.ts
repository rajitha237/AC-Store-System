export function decimalUnits(value: string, decimals: number, max: number): number | null {
  if (!new RegExp("^\\d+(?:\\.\\d{1," + decimals + "})?$").test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  const units = Number(whole) * 10 ** decimals + Number(fraction.padEnd(decimals, "0"));
  return Number.isSafeInteger(units) && units <= max ? units : null;
}

export function quoteLineCents(quantityText: string, priceText: string): number | null {
  const quantity = decimalUnits(quantityText, 3, 1_000_000);
  const price = decimalUnits(priceText, 2, 1_000_000_000);
  return quantity !== null && quantity > 0 && price !== null
    ? Math.round(quantity * price / 1000)
    : null;
}
