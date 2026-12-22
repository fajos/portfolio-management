'use client';

import { Stock, ExchangeRates } from '../lib/types';
import { convertCurrency, formatMoney } from '../lib/currencies';
import { FiTrash2, FiTrendingUp, FiTrendingDown, FiLayers } from 'react-icons/fi';

interface StockListProps {
  stocks: Stock[];
  onRemove: (symbol: string) => void;
  displayCurrency: string;
  rates: ExchangeRates;
  readOnly?: boolean;
}

export default function StockList({
  stocks,
  onRemove,
  displayCurrency,
  rates,
  readOnly = false,
}: StockListProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <FiLayers size={15} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Portfolio Holdings ({stocks.length})
            </h2>
            <p className="text-xs text-slate-500">
              Prices shown in native currency · totals normalized to {displayCurrency}
            </p>
          </div>
        </div>
      </div>

      {stocks.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm text-slate-400">
            No holdings yet. Select any live NGX, US, or UK stock above to add a position.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50/80 border-b border-slate-100">
              <tr>
                <th className="px-5 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Stock
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Shares
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Avg Buy
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Live Price
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  P/L
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Value ({displayCurrency})
                </th>
                <th className="px-3 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stocks.map((stock) => {
                const stockCurr = stock.currency || 'USD';
                const nativeMarketValue = stock.shares * stock.currentPrice;
                const nativeCost = stock.shares * stock.purchasePrice;
                const nativePL = nativeMarketValue - nativeCost;
                const plPercent = nativeCost > 0 ? (nativePL / nativeCost) * 100 : 0;
                const isProfit = plPercent >= 0;

                const marketValueDisplay = convertCurrency(
                  nativeMarketValue,
                  stockCurr,
                  displayCurrency,
                  rates
                );
                const plDisplay = convertCurrency(nativePL, stockCurr, displayCurrency, rates);
                const isCrossCurrency =
                  stockCurr.toUpperCase() !== displayCurrency.toUpperCase();

                return (
                  <tr key={stock.symbol} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm text-slate-900">{stock.symbol}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                          {stockCurr}
                        </span>
                        {stock.liveSupported === false ? (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">
                            Manual
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Live
                          </span>
                        )}
                      </div>
                      {(stock.name || stock.exchange) && (
                        <div className="text-xs text-slate-400 truncate max-w-[190px] mt-0.5">
                          {stock.name}
                          {stock.exchange ? ` · ${stock.exchange}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-slate-700 font-medium">
                      {stock.shares.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-slate-600">
                      {formatMoney(stock.purchasePrice, stockCurr)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-sm text-slate-900 font-semibold">
                        {formatMoney(stock.currentPrice, stockCurr)}
                      </div>
                      {typeof stock.changePercent === 'number' && (
                        <div
                          className={`text-[11px] font-medium ${
                            stock.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-500'
                          }`}
                        >
                          {stock.changePercent >= 0 ? '+' : ''}
                          {stock.changePercent.toFixed(2)}% today
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div
                        className={`flex items-center gap-1 text-sm font-semibold ${
                          isProfit ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {isProfit ? <FiTrendingUp size={14} /> : <FiTrendingDown size={14} />}
                        {plPercent >= 0 ? '+' : ''}
                        {plPercent.toFixed(2)}%
                      </div>
                      <div
                        className={`text-xs ${
                          isProfit ? 'text-emerald-600/80' : 'text-rose-500/80'
                        }`}
                      >
                        {plDisplay >= 0 ? '+' : ''}
                        {formatMoney(plDisplay, displayCurrency)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-sm font-bold text-slate-900">
                        {formatMoney(marketValueDisplay, displayCurrency)}
                      </div>
                      {isCrossCurrency && (
                        <div className="text-xs text-slate-400">
                          {formatMoney(nativeMarketValue, stockCurr)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      {!readOnly && (
                        <button
                          onClick={() => onRemove(stock.symbol)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                          title="Remove Position"
                        >
                          <FiTrash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
