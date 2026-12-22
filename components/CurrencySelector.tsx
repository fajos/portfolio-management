'use client';

import { SUPPORTED_CURRENCIES } from '../lib/currencies';

interface CurrencySelectorProps {
  currentCurrency: string;
  onUpdate: (currency: string) => void;
}

export default function CurrencySelector({
  currentCurrency,
  onUpdate,
}: CurrencySelectorProps) {
  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
      <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
        Display Currency
      </h2>
      <select
        value={currentCurrency}
        onChange={(e) => onUpdate(e.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
      >
        {SUPPORTED_CURRENCIES.map((curr) => (
          <option key={curr.code} value={curr.code}>
            {curr.code} ({curr.symbol}) — {curr.name}
          </option>
        ))}
      </select>
      <p className="mt-2 text-xs text-gray-400">
        All multi-currency stocks (NGN, USD, GBP, etc.) and cash wallets are totaled in{' '}
        {currentCurrency}.
      </p>
    </div>
  );
}
