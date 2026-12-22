import { ExchangeRates } from './types';

export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'AU$', name: 'Australian Dollar' },
  { code: 'CHF', symbol: 'Fr.', name: 'Swiss Franc' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand' },
  { code: 'GHS', symbol: '₵', name: 'Ghanaian Cedi' },
  { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling' },
];

export const CURRENCY_SYMBOLS: Record<string, string> = Object.fromEntries(
  SUPPORTED_CURRENCIES.map((c) => [c.code, c.symbol])
);

export const DEFAULT_EXCHANGE_RATES: ExchangeRates = {
  USD: 1,
  NGN: 1550,
  GBP: 0.79,
  EUR: 0.92,
  CAD: 1.38,
  AUD: 1.54,
  CHF: 0.88,
  JPY: 150,
  ZAR: 18.2,
  GHS: 15.5,
  KES: 129,
};

export function getCurrencySymbol(code: string): string {
  return CURRENCY_SYMBOLS[code?.toUpperCase()] || `${code?.toUpperCase() || ''} `;
}

/**
 * Converts an amount from one currency to another using USD-based exchange rates.
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: ExchangeRates
): number {
  const from = (fromCurrency || 'USD').toUpperCase();
  const to = (toCurrency || 'USD').toUpperCase();
  if (from === to) return amount;

  const fromRate = rates[from] || DEFAULT_EXCHANGE_RATES[from] || 1;
  const toRate = rates[to] || DEFAULT_EXCHANGE_RATES[to] || 1;

  const amountInUSD = amount / fromRate;
  return amountInUSD * toRate;
}

export function formatMoney(
  amount: number,
  currency: string,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
): string {
  const symbol = getCurrencySymbol(currency);
  const absFormatted = Math.abs(amount).toLocaleString(undefined, {
    minimumFractionDigits: options?.minimumFractionDigits ?? 2,
    maximumFractionDigits: options?.maximumFractionDigits ?? 2,
  });
  return amount < 0 ? `-${symbol}${absFormatted}` : `${symbol}${absFormatted}`;
}

/**
 * Normalizes subunit currencies returned by Yahoo Finance (e.g. GBp -> GBP, ZAc -> ZAR).
 */
export function normalizeQuoteCurrency(
  price: number,
  rawCurrency?: string
): { price: number; currency: string } {
  if (!rawCurrency) return { price, currency: 'USD' };
  if (rawCurrency === 'GBp' || rawCurrency === 'GBX') {
    return { price: price / 100, currency: 'GBP' };
  }
  if (rawCurrency === 'ZAc') {
    return { price: price / 100, currency: 'ZAR' };
  }
  return { price, currency: rawCurrency.toUpperCase() };
}
