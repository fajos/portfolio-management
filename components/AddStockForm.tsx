'use client';

import { useState, useEffect, useRef } from 'react';
import { AddStockInput } from '../lib/types';
import { POPULAR_STOCKS, StockCatalogItem } from '../lib/popularStocks';
import { SUPPORTED_CURRENCIES, formatMoney, getCurrencySymbol } from '../lib/currencies';
import {
  FiSearch,
  FiChevronDown,
  FiLoader,
  FiCheckCircle,
  FiAlertCircle,
  FiPlus,
} from 'react-icons/fi';

interface AddStockFormProps {
  onAdd: (stock: AddStockInput) => void;
  defaultCurrency: string;
}

interface SearchResultItem extends StockCatalogItem {
  price?: number;
  liveSupported?: boolean;
}

interface MarketCounts {
  ALL: number;
  NGX: number;
  US: number;
  UK: number;
  Global: number;
}

const MARKET_FILTERS: Array<'ALL' | 'NGX' | 'US' | 'UK' | 'Global'> = [
  'ALL',
  'NGX',
  'US',
  'UK',
  'Global',
];

export default function AddStockForm({ onAdd, defaultCurrency }: AddStockFormProps) {
  const [query, setQuery] = useState('');
  const [symbol, setSymbol] = useState('');
  const [stockName, setStockName] = useState('');
  const [exchange, setExchange] = useState('');
  const [stockCurrency, setStockCurrency] = useState(defaultCurrency || 'USD');
  const [shares, setShares] = useState('');
  const [price, setPrice] = useState('');
  const [buyTarget, setBuyTarget] = useState('');
  const [sellTarget, setSellTarget] = useState('');
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [liveStatus, setLiveStatus] = useState<'idle' | 'checking' | 'supported' | 'manual'>('idle');

  const [isOpen, setIsOpen] = useState(false);
  const [marketFilter, setMarketFilter] = useState<'ALL' | 'NGX' | 'US' | 'UK' | 'Global'>('ALL');
  const [results, setResults] = useState<SearchResultItem[]>(
    POPULAR_STOCKS.map((s) => ({ ...s, liveSupported: true }))
  );
  const [counts, setCounts] = useState<MarketCounts | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load full live directory & handle search queries
  useEffect(() => {
    const controller = new AbortController();
    const trimmed = query.trim();
    const delay = trimmed ? 250 : 0;

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const params = new URLSearchParams();
        if (trimmed) params.set('q', trimmed);
        params.set('market', marketFilter);

        const res = await fetch(`/api/stocks/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.results)) {
            setResults(data.results);
          }
          if (data.counts) {
            setCounts(data.counts);
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.error('Stock search failed:', err);
        }
      } finally {
        setIsSearching(false);
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, marketFilter]);

  const handleSelectStock = async (item: SearchResultItem) => {
    setSymbol(item.symbol);
    setQuery(`${item.symbol} — ${item.name}`);
    setStockName(item.name);
    setExchange(item.exchange);
    setStockCurrency(item.currency);
    setIsOpen(false);

    if (item.price && item.price > 0) {
      setLivePrice(item.price);
      setPrice(item.price.toFixed(2));
      setLiveStatus('supported');
    } else {
      setLivePrice(null);
      setLiveStatus('checking');
    }

    // Always verify authoritative live quote from /api/stocks
    try {
      const res = await fetch(`/api/stocks?symbols=${encodeURIComponent(item.symbol)}`);
      if (res.ok) {
        const data = await res.json();
        const quote = data.prices?.[0];
        if (quote && quote.price > 0) {
          setLivePrice(quote.price);
          setPrice(quote.price.toFixed(2));
          if (quote.currency) setStockCurrency(quote.currency);
          if (quote.name) setStockName(quote.name);
          if (quote.exchange) setExchange(quote.exchange);
          setLiveStatus('supported');
        } else if (!item.price) {
          setLiveStatus('manual');
        }
      }
    } catch (err) {
      console.error('Quote lookup failed:', err);
      if (!item.price) setLiveStatus('manual');
    }
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setSymbol(val.trim().toUpperCase());
    setStockName('');
    setExchange('');
    setLivePrice(null);
    setLiveStatus('idle');
    setIsOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = parseFloat(shares);
    const p = parseFloat(price);
    const finalSymbol = (symbol || query).split('—')[0].trim().toUpperCase();

    if (finalSymbol && !isNaN(s) && !isNaN(p) && s > 0 && p > 0) {
      const bt = parseFloat(buyTarget);
      const st = parseFloat(sellTarget);
      onAdd({
        symbol: finalSymbol,
        name: stockName || undefined,
        exchange: exchange || undefined,
        currency: stockCurrency,
        shares: s,
        purchasePrice: p,
        currentPrice: livePrice && livePrice > 0 ? livePrice : p,
        liveSupported: liveStatus === 'supported',
        buyTargetPrice: !isNaN(bt) && bt > 0 ? bt : null,
        sellTargetPrice: !isNaN(st) && st > 0 ? st : null,
      });
      setQuery('');
      setSymbol('');
      setStockName('');
      setExchange('');
      setShares('');
      setPrice('');
      setBuyTarget('');
      setSellTarget('');
      setLivePrice(null);
      setLiveStatus('idle');
    }
  };

  const nativeSymbol = getCurrencySymbol(stockCurrency);

  return (
    <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200/80">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <FiPlus size={16} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Add Position</h2>
            <p className="text-xs text-slate-500">
              Browse all live-tracked NGX, US, UK &amp; global stocks — every listed ticker updates automatically.
            </p>
          </div>
        </div>
        {counts && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 self-start sm:self-auto">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {counts.NGX} NGX · {counts.US}+ US · {counts.UK} UK Live
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
        {/* Searchable Stock Picker */}
        <div className="md:col-span-5 relative" ref={dropdownRef}>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1 uppercase tracking-wide">
            Select Live Stock
          </label>
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input
              type="text"
              value={query}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => handleQueryChange(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-slate-900 bg-slate-50/50 focus:bg-white transition-colors"
              placeholder="Search all NGX, US, UK stocks..."
              required
            />
            <button
              type="button"
              onClick={() => setIsOpen((prev) => !prev)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              aria-label="Toggle stock list"
            >
              {isSearching ? (
                <FiLoader className="animate-spin" size={14} />
              ) : (
                <FiChevronDown size={15} />
              )}
            </button>
          </div>

          {isOpen && (
            <div className="absolute z-30 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-2xl max-h-96 overflow-hidden flex flex-col">
              {/* Market filter tabs */}
              <div className="flex items-center gap-1 p-2 border-b border-slate-100 bg-slate-50 overflow-x-auto">
                {MARKET_FILTERS.map((m) => {
                  const count = counts?.[m];
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMarketFilter(m)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                        marketFilter === m
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      {m === 'ALL' ? 'All' : m}
                      {typeof count === 'number' ? ` (${count})` : ''}
                    </button>
                  );
                })}
              </div>

              <div className="px-3 py-1.5 bg-emerald-50/60 border-b border-emerald-100 text-[11px] text-emerald-800 flex items-center justify-between">
                <span>Showing {results.length} live-supported stocks</span>
                <span className="font-semibold">Auto-updates every 30s</span>
              </div>

              <div className="overflow-y-auto divide-y divide-slate-100">
                {results.length === 0 ? (
                  <div className="p-5 text-xs text-slate-500 text-center">
                    {isSearching ? (
                      <span className="inline-flex items-center gap-2">
                        <FiLoader className="animate-spin" /> Loading live directory...
                      </span>
                    ) : (
                      'No matching live-tracked stock found. Submitting a custom ticker will use manual pricing.'
                    )}
                  </div>
                ) : (
                  results.map((item) => (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => handleSelectStock(item)}
                      className="w-full text-left px-3 py-2.5 hover:bg-blue-50/70 flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-slate-900">{item.symbol}</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {item.exchange}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Live
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">{item.name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        {typeof item.price === 'number' && item.price > 0 && (
                          <div className="text-xs font-bold text-slate-800">
                            {formatMoney(item.price, item.currency)}
                          </div>
                        )}
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                          {item.currency}
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Native Currency */}
        <div className="md:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-500 mb-1 uppercase tracking-wide">
            Currency
          </label>
          <select
            value={stockCurrency}
            onChange={(e) => setStockCurrency(e.target.value)}
            className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-slate-900 bg-slate-50/50 focus:bg-white h-[38px]"
          >
            {SUPPORTED_CURRENCIES.map((curr) => (
              <option key={curr.code} value={curr.code}>
                {curr.code} ({curr.symbol})
              </option>
            ))}
          </select>
        </div>

        {/* Shares */}
        <div className="md:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-500 mb-1 uppercase tracking-wide">
            Shares
          </label>
          <input
            type="number"
            value={shares}
            onChange={(e) => setShares(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-slate-900 bg-slate-50/50 focus:bg-white"
            placeholder="0"
            step="any"
            min="0"
            required
          />
        </div>

        {/* Buy Price */}
        <div className="md:col-span-3">
          <label className="block text-[11px] font-semibold text-slate-500 mb-1 uppercase tracking-wide">
            Buy Price ({nativeSymbol})
          </label>
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-slate-900 bg-slate-50/50 focus:bg-white"
            placeholder="0.00"
            step="any"
            min="0"
            required
          />
        </div>

        {/* Optional Buy / Sell Target Prices */}
        <div className="md:col-span-6">
          <label className="block text-[11px] font-semibold text-emerald-700 mb-1 uppercase tracking-wide">
            Buy More Target ≤ ({nativeSymbol}) <span className="text-slate-400 font-normal normal-case">(Optional alert)</span>
          </label>
          <input
            type="number"
            value={buyTarget}
            onChange={(e) => setBuyTarget(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 text-slate-900 bg-emerald-50/30 focus:bg-white"
            placeholder="Alert when price drops to..."
            step="any"
            min="0"
          />
        </div>

        <div className="md:col-span-6">
          <label className="block text-[11px] font-semibold text-amber-700 mb-1 uppercase tracking-wide">
            Sell Target ≥ ({nativeSymbol}) <span className="text-slate-400 font-normal normal-case">(Optional alert)</span>
          </label>
          <input
            type="number"
            value={sellTarget}
            onChange={(e) => setSellTarget(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-900 bg-amber-50/30 focus:bg-white"
            placeholder="Alert when price rises to..."
            step="any"
            min="0"
          />
        </div>

        {/* Bottom Status + Submit */}
        <div className="md:col-span-12 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <div className="text-xs">
            {liveStatus === 'checking' && (
              <span className="inline-flex items-center gap-1.5 text-blue-600 font-medium">
                <FiLoader className="animate-spin" size={13} />
                Checking live feed for {symbol}...
              </span>
            )}
            {liveStatus === 'supported' && livePrice !== null && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                <FiCheckCircle size={14} />
                Live auto-updates active · Current price: {formatMoney(livePrice, stockCurrency)}
              </span>
            )}
            {liveStatus === 'manual' && (
              <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                <FiAlertCircle size={14} />
                Not found in live feed — will stay at your manual price.
              </span>
            )}
          </div>

          <button
            type="submit"
            className="w-full sm:w-auto px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Add to Portfolio
          </button>
        </div>
      </form>
    </div>
  );
}
