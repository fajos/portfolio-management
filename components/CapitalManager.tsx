'use client';

import { useState, useEffect } from 'react';

interface CapitalManagerProps {
  currentCapitalUSD: number;
  onUpdateUSD: (amount: number) => void;
  currency: string;
  rate: number;
}

export default function CapitalManager({ currentCapitalUSD, onUpdateUSD, currency, rate }: CapitalManagerProps) {
  // We manage the local currency value in the input state
  const [value, setValue] = useState((currentCapitalUSD * rate).toFixed(2));

  // Update input when external capital or rate changes
  useEffect(() => {
    setValue((currentCapitalUSD * rate).toFixed(2));
  }, [currentCapitalUSD, rate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountLocal = parseFloat(value);
    if (!isNaN(amountLocal) && amountLocal >= 0) {
      // Convert local input back to USD for the store
      onUpdateUSD(amountLocal / rate);
    }
  };

  const currencySymbols: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    CAD: 'CA$',
    AUD: 'AU$',
    CHF: 'Fr.',
    NGN: '₦',
  };
  const activeSymbol = currencySymbols[currency] || currency;

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
      <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">Initial Capital ({currency})</h2>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="number"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="flex-1 px-3 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
          placeholder={`Enter amount in ${currency}`}
          step="0.01"
        />
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          Update
        </button>
      </form>
      <p className="mt-2 text-xs text-gray-400">
        Current: {activeSymbol}{(currentCapitalUSD * rate).toLocaleString(undefined, { minimumFractionDigits: 2 })}
      </p>
    </div>
  );
}
