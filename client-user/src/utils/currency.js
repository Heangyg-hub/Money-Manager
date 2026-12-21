export const KHR_PER_USD = 4000;

export function convertExpenseAmount({ amount, fromCurrency, toCurrency }) {
  let convertedAmount = Number(amount) || 0;
  if (fromCurrency === "KHR" && toCurrency === "USD") {
    convertedAmount /= KHR_PER_USD;
  } else if (fromCurrency === "USD" && toCurrency === "KHR") {
    convertedAmount *= KHR_PER_USD;
  }
  return { convertedAmount };
}
