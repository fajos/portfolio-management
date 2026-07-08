'use client';

interface CurrencySelectorProps {
  currentCurrency: string;
  onUpdate: (currency: string) => void;
}

const currencies = [
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
  { code: 'JPY', symbol: '¥' },
  { code: 'CAD', symbol: 'CA$' },
  { code: 'AUD', symbol: 'AU$' },
  { code: 'CHF', symbol: 'Fr.' },
  { code: 'NGN', symbol: '₦' },
];

export default function CurrencySelector({ currentCurrency, onUpdate }: CurrencySelectorProps) {
  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100 mt-4">
      <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">Base Currency</h2>
      <select
        value={currentCurrency}
        onChange={(e) => onUpdate(e.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
      >
        {currencies.map((curr) => (
          <option key={curr.code} value={curr.code}>
            {curr.code} ({curr.symbol})
          </option>
        ))}
      </select>
      <p className="mt-2 text-xs text-gray-400">All USD stocks will be converted to {currentCurrency}.</p>
    </div>
  );
}
