'use client';

import { useState } from 'react';
import { Stock, ExchangeRates } from '../lib/types';
import { convertCurrency, formatMoney, getCurrencySymbol } from '../lib/currencies';
import {
  FiTrash2,
  FiTrendingUp,
  FiTrendingDown,
  FiLayers,
  FiTarget,
  FiBell,
  FiCheck,
  FiX,
} from 'react-icons/fi';

interface StockListProps {
  stocks: Stock[];
  onRemove: (symbol: string) => void;
  onUpdateTargets?: (
    symbol: string,
    buyTargetPrice: number | null,
    sellTargetPrice: number | null,
    rearm?: boolean
  ) => Promise<void> | void;
  onUpdateGlobalTargets?: (
    symbol: string,
    buyTargetPrice: number | null,
    sellTargetPrice: number | null,
    rearm?: boolean
  ) => Promise<{ updatedCount: number; error?: string }>;
  holderCountBySymbol?: Record<string, number>;
  displayCurrency: string;
  rates: ExchangeRates;
  readOnly?: boolean;
}

export default function StockList({
  stocks,
  onRemove,
  onUpdateTargets,
  onUpdateGlobalTargets,
  holderCountBySymbol = {},
  displayCurrency,
  rates,
  readOnly = false,
}: StockListProps) {
  const [editingSymbol, setEditingSymbol] = useState<string | null>(null);
  const [buyInput, setBuyInput] = useState('');
  const [sellInput, setSellInput] = useState('');
  const [applyToAll, setApplyToAll] = useState(false);
  const [saving, setSaving] = useState(false);

  const openEditor = (stock: Stock) => {
    setEditingSymbol(stock.symbol);
    setBuyInput(stock.buyTargetPrice ? String(stock.buyTargetPrice) : '');
    setSellInput(stock.sellTargetPrice ? String(stock.sellTargetPrice) : '');
    setApplyToAll(false);
  };

  const handleSaveTargets = async (symbol: string, rearm = false) => {
    setSaving(true);
    try {
      const bt = buyInput.trim() === '' ? null : parseFloat(buyInput);
      const st = sellInput.trim() === '' ? null : parseFloat(sellInput);
      const cleanBuy = bt !== null && !isNaN(bt) && bt > 0 ? bt : null;
      const cleanSell = st !== null && !isNaN(st) && st > 0 ? st : null;

      if (applyToAll && onUpdateGlobalTargets) {
        await onUpdateGlobalTargets(symbol, cleanBuy, cleanSell, rearm);
      } else if (onUpdateTargets) {
        await onUpdateTargets(symbol, cleanBuy, cleanSell, rearm);
      }
      setEditingSymbol(null);
    } finally {
      setSaving(false);
    }
  };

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
              Native prices &amp; Buy/Sell alert targets · totals normalized to {displayCurrency}
            </p>
          </div>
        </div>
      </div>

      {stocks.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm text-slate-400">
            {readOnly
              ? 'No stock holdings in this portfolio yet.'
              : 'No holdings yet. Select any live NGX, US, or UK stock above to add a position.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50/80 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Stock
                </th>
                <th className="px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Shares
                </th>
                <th className="px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Avg / Live
                </th>
                <th className="px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Buy / Sell Targets
                </th>
                <th className="px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  P/L
                </th>
                <th className="px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Value ({displayCurrency})
                </th>
                {!readOnly && <th className="px-3 py-3"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stocks.map((stock) => {
                const stockCurr = stock.currency || 'USD';
                const nativeSym = getCurrencySymbol(stockCurr);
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

                const buyHit =
                  Boolean(stock.buyTargetPrice) &&
                  (stock.currentPrice <= (stock.buyTargetPrice || 0) || Boolean(stock.buyAlertSentAt));
                const sellHit =
                  Boolean(stock.sellTargetPrice) &&
                  (stock.currentPrice >= (stock.sellTargetPrice || 0) || Boolean(stock.sellAlertSentAt));
                const isEditing = editingSymbol === stock.symbol;

                return (
                  <tr key={stock.symbol} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3.5">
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
                        <div className="text-xs text-slate-400 truncate max-w-[170px] mt-0.5">
                          {stock.name}
                          {stock.exchange ? ` · ${stock.exchange}` : ''}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3.5 text-sm text-slate-700 font-medium">
                      {stock.shares.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                    </td>

                    <td className="px-3 py-3.5">
                      <div className="text-sm text-slate-900 font-semibold">
                        {formatMoney(stock.currentPrice, stockCurr)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Avg: {formatMoney(stock.purchasePrice, stockCurr)}
                      </div>
                      {typeof stock.changePercent === 'number' && (
                        <div
                          className={`text-[10px] font-medium ${
                            stock.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-500'
                          }`}
                        >
                          {stock.changePercent >= 0 ? '+' : ''}
                          {stock.changePercent.toFixed(2)}% today
                        </div>
                      )}
                    </td>

                    {/* Buy / Sell Targets */}
                    <td className="px-3 py-3.5 min-w-[175px]">
                      {isEditing && !readOnly ? (
                        <div className="space-y-1.5 bg-slate-50 p-2 rounded-lg border border-slate-200">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-emerald-700 w-9">Buy≤</span>
                            <input
                              type="number"
                              value={buyInput}
                              onChange={(e) => setBuyInput(e.target.value)}
                              placeholder={nativeSym}
                              step="any"
                              min="0"
                              className="w-24 px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-900"
                            />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-amber-700 w-9">Sell≥</span>
                            <input
                              type="number"
                              value={sellInput}
                              onChange={(e) => setSellInput(e.target.value)}
                              placeholder={nativeSym}
                              step="any"
                              min="0"
                              className="w-24 px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-900"
                            />
                          </div>
                          {onUpdateGlobalTargets &&
                            (holderCountBySymbol[stock.symbol.toUpperCase()] || 1) > 1 && (
                              <label className="flex items-center gap-1.5 pt-0.5 text-[10px] font-semibold text-blue-700 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={applyToAll}
                                  onChange={(e) => setApplyToAll(e.target.checked)}
                                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                <span>
                                  All {holderCountBySymbol[stock.symbol.toUpperCase()]} clients
                                  holding {stock.symbol}
                                </span>
                              </label>
                            )}
                          <div className="flex items-center gap-1 pt-0.5">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleSaveTargets(stock.symbol, true)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold bg-slate-900 text-white rounded hover:bg-slate-800"
                            >
                              <FiCheck size={11} />{' '}
                              {applyToAll ? 'Save for All' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSymbol(null)}
                              className="p-1 text-slate-400 hover:text-slate-600"
                            >
                              <FiX size={12} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {stock.buyTargetPrice ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                                  buyHit
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                                }`}
                              >
                                {buyHit ? 'BUY HIT · ' : 'Buy ≤ '}
                                {formatMoney(stock.buyTargetPrice, stockCurr)}
                              </span>
                              {stock.buyAlertSentAt && (
                                <span
                                  title={`Email sent ${new Date(stock.buyAlertSentAt).toLocaleString()}`}
                                  className="text-emerald-600"
                                >
                                  <FiBell size={11} />
                                </span>
                              )}
                            </div>
                          ) : null}

                          {stock.sellTargetPrice ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                                  sellHit
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                                }`}
                              >
                                {sellHit ? 'SELL HIT · ' : 'Sell ≥ '}
                                {formatMoney(stock.sellTargetPrice, stockCurr)}
                              </span>
                              {stock.sellAlertSentAt && (
                                <span
                                  title={`Email sent ${new Date(stock.sellAlertSentAt).toLocaleString()}`}
                                  className="text-amber-600"
                                >
                                  <FiBell size={11} />
                                </span>
                              )}
                            </div>
                          ) : null}

                          {!stock.buyTargetPrice && !stock.sellTargetPrice && (
                            <span className="text-xs text-slate-400">No targets set</span>
                          )}

                          {!readOnly && onUpdateTargets && (
                            <button
                              type="button"
                              onClick={() => openEditor(stock)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 pt-0.5"
                            >
                              <FiTarget size={11} />
                              {stock.buyTargetPrice || stock.sellTargetPrice
                                ? 'Edit / Re-arm'
                                : 'Set Targets'}
                            </button>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3.5">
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

                    <td className="px-3 py-3.5">
                      <div className="text-sm font-bold text-slate-900">
                        {formatMoney(marketValueDisplay, displayCurrency)}
                      </div>
                      {isCrossCurrency && (
                        <div className="text-xs text-slate-400">
                          {formatMoney(nativeMarketValue, stockCurr)}
                        </div>
                      )}
                    </td>

                    {!readOnly && (
                      <td className="px-3 py-3.5 text-right">
                        <button
                          onClick={() => onRemove(stock.symbol)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                          title="Remove Position"
                        >
                          <FiTrash2 size={16} />
                        </button>
                      </td>
                    )}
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
