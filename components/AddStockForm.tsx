'use client';

import { useState } from 'react';

interface AddStockFormProps {
  onAdd: (symbol: string, shares: number, price: number) => void;
  currency: string;
  rate: number;
}

export default function AddStockForm({ onAdd, currency, rate }: AddStockFormProps) {
  const [symbol, setSymbol] = useState('');
  const [shares, setShares] = useState('');
  const [price, setPrice] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = parseFloat(shares);
    const pLocal = parseFloat(price);

    if (symbol && !isNaN(s) && !isNaN(pLocal) && s > 0 && pLocal > 0) {
      // Convert local price input (e.g. Naira) back to USD for internal storage
      const pUSD = pLocal / rate;
      onAdd(symbol.toUpperCase(), s, pUSD);
      setSymbol('');
      setShares('');
      setPrice('');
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
    <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 mb-6">
      <h2 className="text-lg font-bold text-gray-800 mb-4">Add New Position</h2>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1 uppercase">Ticker</label>
          <input
            type="text"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
            placeholder="e.g. AAPL"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1 uppercase">Shares</label>
          <input
            type="number"
            value={shares}
            onChange={(e) => setShares(e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
            placeholder="0.00"
            step="any"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1 uppercase">Buy Price ({activeSymbol})</label>
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
            placeholder="0.00"
            step="0.01"
            required
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            className="w-full px-4 py-2 bg-green-600 text-white font-semibold rounded-md hover:bg-green-700 transition-colors h-[42px]"
          >
            Add Stock
          </button>
        </div>
      </form>
    </div>
  );
}
