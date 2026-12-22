'use client';

import { useState, useMemo } from 'react';
import { Portfolio } from '../lib/types';
import { formatMoney, getCurrencySymbol } from '../lib/currencies';
import { FiTarget, FiX, FiCheck, FiUsers } from 'react-icons/fi';

interface GlobalTargetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  portfolios: Portfolio[];
  onApplyGlobalTargets: (
    symbol: string,
    buyTargetPrice: number | null,
    sellTargetPrice: number | null,
    rearm?: boolean
  ) => Promise<{ updatedCount: number; error?: string }>;
}

interface AggregatedStock {
  symbol: string;
  name?: string;
  currency: string;
  currentPrice: number;
  holders: string[];
  commonBuyTarget: number | null;
  commonSellTarget: number | null;
  hasMixedTargets: boolean;
}

export default function GlobalTargetsModal({
  isOpen,
  onClose,
  portfolios,
  onApplyGlobalTargets,
}: GlobalTargetsModalProps) {
  const [drafts, setDrafts] = useState<Record<string, { buy: string; sell: string }>>({});
  const [savingSymbol, setSavingSymbol] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<Record<string, string>>({});

  const stocks = useMemo<AggregatedStock[]>(() => {
    const map = new Map<
      string,
      {
        symbol: string;
        name?: string;
        currency: string;
        currentPrice: number;
        holders: string[];
        buyTargets: Set<number | null>;
        sellTargets: Set<number | null>;
      }
    >();

    for (const p of portfolios) {
      for (const s of p.stocks) {
        const sym = s.symbol.toUpperCase();
        if (!map.has(sym)) {
          map.set(sym, {
            symbol: sym,
            name: s.name,
            currency: s.currency || 'USD',
            currentPrice: s.currentPrice,
            holders: [],
            buyTargets: new Set(),
            sellTargets: new Set(),
          });
        }
        const entry = map.get(sym)!;
        entry.holders.push(p.clientName);
        if (!entry.name && s.name) entry.name = s.name;
        if (s.currentPrice > 0) entry.currentPrice = s.currentPrice;
        entry.buyTargets.add(s.buyTargetPrice ?? null);
        entry.sellTargets.add(s.sellTargetPrice ?? null);
      }
    }

    return Array.from(map.values())
      .map((entry) => ({
        symbol: entry.symbol,
        name: entry.name,
        currency: entry.currency,
        currentPrice: entry.currentPrice,
        holders: entry.holders,
        commonBuyTarget:
          entry.buyTargets.size === 1 ? Array.from(entry.buyTargets)[0] : null,
        commonSellTarget:
          entry.sellTargets.size === 1 ? Array.from(entry.sellTargets)[0] : null,
        hasMixedTargets: entry.buyTargets.size > 1 || entry.sellTargets.size > 1,
      }))
      .sort((a, b) => b.holders.length - a.holders.length || a.symbol.localeCompare(b.symbol));
  }, [portfolios]);

  if (!isOpen) return null;

  const getDraft = (item: AggregatedStock) => {
    if (drafts[item.symbol]) return drafts[item.symbol];
    return {
      buy: item.commonBuyTarget ? String(item.commonBuyTarget) : '',
      sell: item.commonSellTarget ? String(item.commonSellTarget) : '',
    };
  };

  const setDraftField = (item: AggregatedStock, field: 'buy' | 'sell', value: string) => {
    const current = getDraft(item);
    setDrafts((prev) => ({
      ...prev,
      [item.symbol]: { ...current, [field]: value },
    }));
  };

  const handleApply = async (item: AggregatedStock) => {
    const d = getDraft(item);
    const bt = d.buy.trim() === '' ? null : parseFloat(d.buy);
    const st = d.sell.trim() === '' ? null : parseFloat(d.sell);

    setSavingSymbol(item.symbol);
    try {
      const res = await onApplyGlobalTargets(
        item.symbol,
        bt !== null && !isNaN(bt) && bt > 0 ? bt : null,
        st !== null && !isNaN(st) && st > 0 ? st : null,
        true
      );
      if (!res.error) {
        setSavedNotice((prev) => ({
          ...prev,
          [item.symbol]: `Applied to ${res.updatedCount} client${res.updatedCount === 1 ? '' : 's'}`,
        }));
        setTimeout(() => {
          setSavedNotice((prev) => {
            const copy = { ...prev };
            delete copy[item.symbol];
            return copy;
          });
        }, 2500);
      }
    } finally {
      setSavingSymbol(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[85vh] flex flex-col">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
              <FiTarget size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold">All-Client Stock Targets</h2>
              <p className="text-[11px] text-slate-300">
                Set Buy/Sell target prices once and apply across every managed client holding that stock
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg"
            aria-label="Close"
          >
            <FiX size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {stocks.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No stocks held across your managed portfolios yet.
            </div>
          ) : (
            <div className="space-y-3">
              {stocks.map((item) => {
                const draft = getDraft(item);
                const sym = getCurrencySymbol(item.currency);
                const notice = savedNotice[item.symbol];

                return (
                  <div
                    key={item.symbol}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-sm text-slate-900">
                          {item.symbol}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                          {item.currency}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                          <FiUsers size={11} />
                          {item.holders.length} client{item.holders.length === 1 ? '' : 's'}
                        </span>
                        {item.hasMixedTargets && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                            Custom per-client targets
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                        <span>
                          Live:{' '}
                          <strong className="text-slate-800">
                            {formatMoney(item.currentPrice, item.currency)}
                          </strong>
                        </span>
                        <span>·</span>
                        <span className="truncate max-w-xs" title={item.holders.join(', ')}>
                          {item.holders.join(', ')}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div>
                        <label className="block text-[10px] font-bold text-emerald-700 uppercase">
                          Buy ≤ ({sym})
                        </label>
                        <input
                          type="number"
                          value={draft.buy}
                          onChange={(e) => setDraftField(item, 'buy', e.target.value)}
                          placeholder={item.hasMixedTargets ? 'Mixed' : 'None'}
                          step="any"
                          min="0"
                          className="w-24 px-2 py-1.5 text-xs border border-emerald-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-amber-700 uppercase">
                          Sell ≥ ({sym})
                        </label>
                        <input
                          type="number"
                          value={draft.sell}
                          onChange={(e) => setDraftField(item, 'sell', e.target.value)}
                          placeholder={item.hasMixedTargets ? 'Mixed' : 'None'}
                          step="any"
                          min="0"
                          className="w-24 px-2 py-1.5 text-xs border border-amber-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                        />
                      </div>
                      <div className="self-end">
                        <button
                          type="button"
                          disabled={savingSymbol === item.symbol}
                          onClick={() => handleApply(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-lg transition-colors h-[30px]"
                        >
                          {notice ? (
                            <>
                              <FiCheck size={13} className="text-emerald-400" /> {notice}
                            </>
                          ) : savingSymbol === item.symbol ? (
                            'Saving...'
                          ) : (
                            `Apply to All (${item.holders.length})`
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>You can still override targets for any individual client from their holdings table.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 rounded-lg"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
