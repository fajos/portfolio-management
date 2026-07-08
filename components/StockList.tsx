'use client';

import { Stock } from '../lib/types';
import { FiTrash2, FiTrendingUp, FiTrendingDown } from 'react-icons/fi';

interface StockListProps {
  stocks: Stock[];
  onRemove: (symbol: string) => void;
  currency: string;
  rate: number;
}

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

export default function StockList({ stocks, onRemove, currency, rate }: StockListProps) {
  const symbol = currencySymbols[currency] || currency;

  if (stocks.length === 0) {
    return (
      <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-100 text-center">
        <p className="text-gray-400 italic">No stocks in your portfolio yet. Add one above!</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Symbol</th>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Shares</th>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Avg Price ({currency})</th>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Current ({currency})</th>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">P/L %</th>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Value ({currency})</th>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {stocks.map((stock) => {
              const plPercent = ((stock.currentPrice - stock.purchasePrice) / stock.purchasePrice) * 100;
              const isProfit = plPercent >= 0;

              const avgPriceConverted = stock.purchasePrice * rate;
              const currentPriceConverted = stock.currentPrice * rate;
              const marketValueConverted = stock.shares * currentPriceConverted;

              return (
                <tr key={stock.symbol} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 font-bold text-gray-900">{stock.symbol}</td>
                  <td className="px-6 py-4 text-gray-600">{stock.shares}</td>
                  <td className="px-6 py-4 text-gray-600">
                    {symbol}{avgPriceConverted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-6 py-4 text-gray-900 font-medium">
                    {symbol}{currentPriceConverted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-6 py-4">
                    <div className={`flex items-center gap-1 font-semibold ${isProfit ? 'text-green-600' : 'text-red-600'}`}>
                      {isProfit ? <FiTrendingUp /> : <FiTrendingDown />}
                      {plPercent.toFixed(2)}%
                    </div>
                  </td>
                  <td className="px-6 py-4 font-bold text-gray-900">
                    {symbol}{marketValueConverted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => onRemove(stock.symbol)}
                      className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                      title="Remove Position"
                    >
                      <FiTrash2 size={18} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
