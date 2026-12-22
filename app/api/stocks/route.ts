import { NextResponse } from 'next/server';
import YahooFinance from 'yahoo-finance2';
import {
  DEFAULT_EXCHANGE_RATES,
  SUPPORTED_CURRENCIES,
  normalizeQuoteCurrency,
} from '@/lib/currencies';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

interface CachedQuote {
  symbol: string;
  price: number;
  currency: string;
  name?: string;
  exchange?: string;
  changePercent?: number;
  fetchedAt: number;
}

const QUOTE_CACHE_TTL_MS = 30_000;
const quoteCache = new Map<string, CachedQuote>();

function isNgxSymbol(symbol: string): boolean {
  const upper = symbol.toUpperCase();
  return upper.endsWith('.LG') || upper.startsWith('NSENG:');
}

function toNgxTicker(symbol: string): string {
  const upper = symbol.toUpperCase();
  if (upper.startsWith('NSENG:')) return upper;
  return `NSENG:${upper.replace(/\.LG$/, '')}`;
}

async function fetchNgxQuotes(symbols: string[]): Promise<CachedQuote[]> {
  const results: CachedQuote[] = [];
  const toFetch: { original: string; tvTicker: string }[] = [];

  for (const sym of symbols) {
    const upper = sym.toUpperCase();
    const cached = quoteCache.get(upper);
    if (cached && Date.now() - cached.fetchedAt < QUOTE_CACHE_TTL_MS) {
      results.push(cached);
    } else {
      toFetch.push({ original: upper, tvTicker: toNgxTicker(upper) });
    }
  }

  if (toFetch.length === 0) return results;

  try {
    const res = await fetch('https://scanner.tradingview.com/nigeria/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symbols: { tickers: toFetch.map((t) => t.tvTicker) },
        columns: ['name', 'description', 'close', 'change', 'currency'],
      }),
    });

    if (!res.ok) throw new Error(`NGX scanner HTTP ${res.status}`);
    const data = await res.json();

    const byTvTicker = new Map<string, any>();
    for (const row of data?.data || []) {
      if (row?.s && Array.isArray(row?.d)) {
        byTvTicker.set(String(row.s).toUpperCase(), row.d);
      }
    }

    for (const item of toFetch) {
      const cols = byTvTicker.get(item.tvTicker);
      if (!cols) continue;
      const [, description, close, change, currency] = cols;
      if (typeof close !== 'number' || !Number.isFinite(close) || close <= 0) continue;

      const quote: CachedQuote = {
        symbol: item.original,
        price: close,
        currency: (currency || 'NGN').toUpperCase(),
        name: description || item.original,
        exchange: 'NGX',
        changePercent: typeof change === 'number' ? change : undefined,
        fetchedAt: Date.now(),
      };
      quoteCache.set(item.original, quote);
      results.push(quote);
    }
  } catch (err) {
    console.error('NGX scanner quote error:', err);
  }

  return results;
}

async function fetchYahooQuote(symbol: string): Promise<CachedQuote | null> {
  const upper = symbol.trim().toUpperCase();
  if (!upper) return null;

  const cached = quoteCache.get(upper);
  if (cached && Date.now() - cached.fetchedAt < QUOTE_CACHE_TTL_MS) {
    return cached;
  }

  try {
    const q = await yahooFinance.quote(upper);
    const rawPrice =
      q?.regularMarketPrice ??
      q?.postMarketPrice ??
      q?.preMarketPrice ??
      q?.regularMarketPreviousClose;

    if (typeof rawPrice !== 'number' || !Number.isFinite(rawPrice) || rawPrice <= 0) {
      return null;
    }

    const normalized = normalizeQuoteCurrency(rawPrice, q?.currency);
    const result: CachedQuote = {
      symbol: upper,
      price: normalized.price,
      currency: normalized.currency,
      name: q?.shortName || q?.longName || upper,
      exchange: q?.fullExchangeName || q?.exchange || undefined,
      changePercent:
        typeof q?.regularMarketChangePercent === 'number'
          ? q.regularMarketChangePercent
          : undefined,
      fetchedAt: Date.now(),
    };

    quoteCache.set(upper, result);
    return result;
  } catch (err) {
    console.error(`Yahoo Finance quote error for ${upper}:`, err);
    return null;
  }
}

async function fetchExchangeRates(): Promise<Record<string, number>> {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`FX API HTTP ${res.status}`);
    const data = await res.json();

    if (data?.result === 'success' && data?.rates) {
      const filtered: Record<string, number> = { USD: 1 };
      for (const curr of SUPPORTED_CURRENCIES) {
        const rate = data.rates[curr.code];
        if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
          filtered[curr.code] = rate;
        } else if (DEFAULT_EXCHANGE_RATES[curr.code]) {
          filtered[curr.code] = DEFAULT_EXCHANGE_RATES[curr.code];
        }
      }
      return filtered;
    }
  } catch (err) {
    console.error('Error fetching FX rates:', err);
  }
  return { ...DEFAULT_EXCHANGE_RATES };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawSymbols = searchParams.get('symbols') || '';
  const symbols = rawSymbols
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const fetchRates = searchParams.get('rates') === 'true';

  const ngxSymbols = symbols.filter(isNgxSymbol);
  const yahooSymbols = symbols.filter((s) => !isNgxSymbol(s));

  try {
    const [ngxQuotes, yahooQuotes, rates] = await Promise.all([
      ngxSymbols.length > 0 ? fetchNgxQuotes(ngxSymbols) : Promise.resolve([]),
      yahooSymbols.length > 0
        ? Promise.all(yahooSymbols.map((sym) => fetchYahooQuote(sym)))
        : Promise.resolve([]),
      fetchRates ? fetchExchangeRates() : Promise.resolve(undefined),
    ]);

    const prices = [
      ...ngxQuotes,
      ...yahooQuotes.filter((q): q is CachedQuote => q !== null),
    ].map(({ symbol, price, currency, name, exchange, changePercent }) => ({
      symbol,
      price,
      currency,
      name,
      exchange,
      changePercent,
    }));

    return NextResponse.json({
      prices,
      ...(rates ? { rates } : {}),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Batch stock fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch market data' }, { status: 500 });
  }
}
