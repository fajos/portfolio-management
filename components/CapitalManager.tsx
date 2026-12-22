'use client';

import { useState } from 'react';
import { ExchangeRates } from '../lib/types';
import {
  SUPPORTED_CURRENCIES,
  convertCurrency,
  formatMoney,
  getCurrencySymbol,
} from '../lib/currencies';
import { FiTrash2, FiCreditCard } from 'react-icons/fi';

interface CapitalManagerProps {
  capitalByCurrency: Record<string, number>;
  onUpdateCurrencyCapital: (currency: string, amount: number) => void;
  onRemoveCurrencyCapital: (currency: string) => void;
  displayCurrency: string;
  rates: ExchangeRates;
  readOnly?: boolean;
}

export default function CapitalManager({
  capitalByCurrency,
  onUpdateCurrencyCapital,
  onRemoveCurrencyCapital,
  displayCurrency,
  rates,
  readOnly = false,
}: CapitalManagerProps) {
  const [selectedCurrency, setSelectedCurrency] = useState(displayCurrency || 'USD');
  const [amountInput, setAmountInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(amountInput);
    if (!isNaN(amount) && amount >= 0) {
      onUpdateCurrencyCapital(selectedCurrency, amount);
      setAmountInput('');
    }
  };

  const entries = Object.entries(capitalByCurrency).filter(([, val]) => val > 0);
  const totalInDisplay = entries.reduce(
    (sum, [curr, val]) => sum + convertCurrency(val, curr, displayCurrency, rates),
    0
  );

  return (
    <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200/80">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
          <FiCreditCard size={15} />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Cash Wallets</h2>
          <p className="text-xs text-slate-500">Track client capital in NGN, USD, GBP &amp; more</p>
        </div>
      </div>

      {/* Existing cash wallets */}
      {entries.length > 0 ? (
        <div className="space-y-2 mb-4">
          {entries.map(([curr, val]) => {
            const converted = convertCurrency(val, curr, displayCurrency, rates);
            const showConverted = curr.toUpperCase() !== displayCurrency.toUpperCase();
            return (
              <div
                key={curr}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-100"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                      {curr}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {formatMoney(val, curr)}
                    </span>
                  </div>
                  {showConverted && (
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      ≈ {formatMoney(converted, displayCurrency)}
                    </div>
                  )}
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => onRemoveCurrencyCapital(curr)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 rounded-md hover:bg-rose-50 transition-colors"
                    title={`Remove ${curr} cash wallet`}
                  >
                    <FiTrash2 size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-3 mb-4 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-400 text-center">
          No cash wallets yet. Add NGN, USD, or any currency below.
        </div>
      )}

      {/* Add / Set wallet balance (Manager only) */}
      {!readOnly && (
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="flex gap-2">
            <select
              value={selectedCurrency}
              onChange={(e) => {
                const nextCurr = e.target.value;
                setSelectedCurrency(nextCurr);
                const existing = capitalByCurrency[nextCurr];
                setAmountInput(existing ? String(existing) : '');
              }}
              className="px-2.5 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-sm text-slate-900 bg-slate-50/50 focus:bg-white"
            >
              {SUPPORTED_CURRENCIES.map((curr) => (
                <option key={curr.code} value={curr.code}>
                  {curr.code} ({curr.symbol})
                </option>
              ))}
            </select>
            <input
              type="number"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="flex-1 min-w-0 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-sm text-slate-900 bg-slate-50/50 focus:bg-white"
              placeholder={`Amount (${getCurrencySymbol(selectedCurrency)})`}
              step="any"
              min="0"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors"
          >
            Set {selectedCurrency} Cash Balance
          </button>
        </form>
      )}

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
        <span className="text-slate-500 font-medium">Total Cash ({displayCurrency})</span>
        <span className="font-bold text-slate-900 text-sm">
          {formatMoney(totalInDisplay, displayCurrency)}
        </span>
      </div>
    </div>
  );
}
