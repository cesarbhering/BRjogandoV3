// Tournament helpers shared by the match modals.

// PandaScore writes the prize pool as "<amount> <currency name>", e.g. "300,000 United States Dollar".
export const CURRENCIES = {
  "united states dollar": "USD",
  euro: "EUR",
  "brazilian real": "BRL",
  "south korean won": "KRW",
  "korean won": "KRW",
  "chinese yuan": "CNY",
  "japanese yen": "JPY",
  "russian ruble": "RUB",
  "british pound": "GBP",
  "pound sterling": "GBP",
  "australian dollar": "AUD",
  "canadian dollar": "CAD",
  "polish zloty": "PLN",
  "swedish krona": "SEK",
  "turkish lira": "TRY",
  "indian rupee": "INR",
};

export function formatPrize(value, locale) {
  const match = String(value || "").match(/^([\d.,\s]+)\s+(.+)$/);
  if (!match) return value || null;
  const amount = Number(match[1].replace(/[^\d]/g, ""));
  const currency = CURRENCIES[match[2].trim().toLowerCase()];
  if (!amount) return null;
  if (!currency) return `${amount.toLocaleString(locale)} ${match[2]}`;
  return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

