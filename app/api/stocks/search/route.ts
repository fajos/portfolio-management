import { NextResponse } from 'next/server';
import YahooFinance from 'yahoo-finance2';
import { POPULAR_STOCKS, StockCatalogItem } from '@/lib/popularStocks';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

export interface LiveStockSearchItem extends StockCatalogItem {
  price?: number;
  liveSupported: boolean;
}

interface MarketCache {
  items: LiveStockSearchItem[];
  totalCount: number;
  fetchedAt: number;
}

const CATALOG_TTL_MS = 1_800_000; // 30 minutes
const marketCache = new Map<string, MarketCache>();

async function fetchNgxDirectory(): Promise<MarketCache> {
  const cached = marketCache.get('NGX');
  if (cached && Date.now() - cached.fetchedAt < CATALOG_TTL_MS) return cached;

  try {
    const res = await fetch('https://scanner.tradingview.com/nigeria/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        columns: ['name', 'description', 'close', 'currency'],
        sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
        range: [0, 300],
      }),
    });
    if (!res.ok) throw new Error(`NGX scanner HTTP ${res.status}`);
    const data = await res.json();

    const items: LiveStockSearchItem[] = (data?.data || [])
      .filter((row: any) => Array.isArray(row?.d) && row.d[0])
      .map((row: any) => ({
        symbol: `${String(row.d[0]).toUpperCase()}.LG`,
        name: String(row.d[1] || row.d[0]),
        exchange: 'NGX',
        currency: String(row.d[3] || 'NGN').toUpperCase(),
        market: 'NGX' as const,
        price: typeof row.d[2] === 'number' && row.d[2] > 0 ? row.d[2] : undefined,
        liveSupported: true,
      }));

    const entry: MarketCache = {
      items,
      totalCount: data?.totalCount || items.length,
      fetchedAt: Date.now(),
    };
    marketCache.set('NGX', entry);
    return entry;
  } catch (err) {
    console.error('Failed to load NGX directory:', err);
    const fallback = POPULAR_STOCKS.filter((s) => s.market === 'NGX').map((s) => ({
      ...s,
      liveSupported: true,
    }));
    return { items: fallback, totalCount: fallback.length, fetchedAt: Date.now() };
  }
}

async function fetchUsDirectory(): Promise<MarketCache> {
  const cached = marketCache.get('US');
  if (cached && Date.now() - cached.fetchedAt < CATALOG_TTL_MS) return cached;

  try {
    const res = await fetch('https://scanner.tradingview.com/america/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filter: [
          { left: 'type', operation: 'in_range', right: ['stock', 'fund'] },
          { left: 'exchange', operation: 'in_range', right: ['NASDAQ', 'NYSE', 'AMEX'] },
        ],
        columns: ['name', 'description', 'close', 'currency', 'exchange'],
        sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
        range: [0, 250],
      }),
    });
    if (!res.ok) throw new Error(`US scanner HTTP ${res.status}`);
    const data = await res.json();

    const items: LiveStockSearchItem[] = (data?.data || [])
      .filter((row: any) => Array.isArray(row?.d) && row.d[0] && !String(row.d[0]).includes('/'))
      .map((row: any) => ({
        symbol: String(row.d[0]).toUpperCase().replace(/\./g, '-'),
        name: String(row.d[1] || row.d[0]),
        exchange: String(row.d[4] || 'US'),
        currency: String(row.d[3] || 'USD').toUpperCase(),
        market: 'US' as const,
        price: typeof row.d[2] === 'number' && row.d[2] > 0 ? row.d[2] : undefined,
        liveSupported: true,
      }));

    // Ensure popular US ETFs (SPY, VOO, QQQ) are always present
    const seen = new Set(items.map((i) => i.symbol));
    for (const pop of POPULAR_STOCKS.filter((s) => s.market === 'US')) {
      if (!seen.has(pop.symbol)) {
        items.push({ ...pop, liveSupported: true });
      }
    }

    const entry: MarketCache = {
      items,
      totalCount: data?.totalCount || items.length,
      fetchedAt: Date.now(),
    };
    marketCache.set('US', entry);
    return entry;
  } catch (err) {
    console.error('Failed to load US directory:', err);
    const fallback = POPULAR_STOCKS.filter((s) => s.market === 'US').map((s) => ({
      ...s,
      liveSupported: true,
    }));
    return { items: fallback, totalCount: fallback.length, fetchedAt: Date.now() };
  }
}

async function fetchUkDirectory(): Promise<MarketCache> {
  const cached = marketCache.get('UK');
  if (cached && Date.now() - cached.fetchedAt < CATALOG_TTL_MS) return cached;

  try {
    const res = await fetch('https://scanner.tradingview.com/uk/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filter: [
          { left: 'type', operation: 'in_range', right: ['stock', 'fund'] },
          { left: 'exchange', operation: 'equal', right: 'LSE' },
          { left: 'currency', operation: 'in_range', right: ['GBX', 'GBP'] },
        ],
        columns: ['name', 'description', 'close', 'currency'],
        sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
        range: [0, 150],
      }),
    });
    if (!res.ok) throw new Error(`UK scanner HTTP ${res.status}`);
    const data = await res.json();

    const items: LiveStockSearchItem[] = (data?.data || [])
      .filter((row: any) => Array.isArray(row?.d) && row.d[0])
      .map((row: any) => {
        const rawCurr = String(row.d[3] || 'GBP');
        const rawClose = typeof row.d[2] === 'number' && row.d[2] > 0 ? row.d[2] : undefined;
        const isPence = rawCurr === 'GBX' || rawCurr === 'GBp';
        const cleanTicker = String(row.d[0]).toUpperCase().replace(/\.$/, '');
        return {
          symbol: `${cleanTicker}.L`,
          name: String(row.d[1] || cleanTicker),
          exchange: 'LSE',
          currency: 'GBP',
          market: 'UK' as const,
          price: rawClose ? (isPence ? rawClose / 100 : rawClose) : undefined,
          liveSupported: true,
        };
      });

    const entry: MarketCache = {
      items,
      totalCount: data?.totalCount || items.length,
      fetchedAt: Date.now(),
    };
    marketCache.set('UK', entry);
    return entry;
  } catch (err) {
    console.error('Failed to load UK directory:', err);
    const fallback = POPULAR_STOCKS.filter((s) => s.market === 'UK').map((s) => ({
      ...s,
      liveSupported: true,
    }));
    return { items: fallback, totalCount: fallback.length, fetchedAt: Date.now() };
  }
}

function inferCurrencyFromSymbol(symbol: string, exchange?: string): string {
  const upper = symbol.toUpperCase();
  if (upper.endsWith('.LG')) return 'NGN';
  if (upper.endsWith('.L')) return 'GBP';
  if (upper.endsWith('.TO') || upper.endsWith('.V')) return 'CAD';
  if (upper.endsWith('.AX')) return 'AUD';
  if (upper.endsWith('.SW')) return 'CHF';
  if (upper.endsWith('.T')) return 'JPY';
  if (upper.endsWith('.JO')) return 'ZAR';
  if (
    upper.endsWith('.DE') ||
    upper.endsWith('.PA') ||
    upper.endsWith('.AS') ||
    upper.endsWith('.MI') ||
    upper.endsWith('.MC')
  ) {
    return 'EUR';
  }
  if (exchange?.toUpperCase().includes('LSE')) return 'GBP';
  return 'USD';
}

function inferMarket(symbol: string, currency: string): 'NGX' | 'US' | 'UK' | 'Global' {
  if (symbol.toUpperCase().endsWith('.LG') || currency === 'NGN') return 'NGX';
  if (symbol.toUpperCase().endsWith('.L') || currency === 'GBP') return 'UK';
  if (currency === 'USD' && !symbol.includes('.')) return 'US';
  return 'Global';
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').trim();
  const market = (searchParams.get('market') || 'ALL').toUpperCase();

  const [ngxDir, usDir, ukDir] = await Promise.all([
    fetchNgxDirectory(),
    fetchUsDirectory(),
    fetchUkDirectory(),
  ]);

  const globalFallback: LiveStockSearchItem[] = POPULAR_STOCKS.filter(
    (s) => s.market === 'Global'
  ).map((s) => ({ ...s, liveSupported: true }));

  const counts = {
    NGX: ngxDir.items.length,
    US: usDir.items.length,
    UK: ukDir.items.length,
    Global: globalFallback.length,
    ALL: ngxDir.items.length + usDir.items.length + ukDir.items.length + globalFallback.length,
  };

  // Browsing mode (no search query): return full directory for the chosen market
  if (!query) {
    let items: LiveStockSearchItem[] = [];
    if (market === 'NGX') {
      items = ngxDir.items;
    } else if (market === 'US') {
      items = usDir.items;
    } else if (market === 'UK') {
      items = ukDir.items;
    } else if (market === 'GLOBAL') {
      items = globalFallback;
    } else {
      // ALL: interleave / combine all NGX + top US + top UK + Global
      items = [...ngxDir.items, ...usDir.items, ...ukDir.items, ...globalFallback];
    }

    return NextResponse.json({
      results: items,
      counts,
    });
  }

  // Search mode: filter full directories + live Yahoo Finance global search
  const qLower = query.toLowerCase();
  const allDirectories = [
    ...ngxDir.items,
    ...usDir.items,
    ...ukDir.items,
    ...globalFallback,
  ];

  const dirMatches = allDirectories.filter((item) => {
    if (market !== 'ALL' && item.market.toUpperCase() !== market) return false;
    return (
      item.symbol.toLowerCase().includes(qLower) ||
      item.name.toLowerCase().includes(qLower) ||
      item.exchange.toLowerCase().includes(qLower)
    );
  });

  let yahooMatches: LiveStockSearchItem[] = [];
  if (market !== 'NGX') {
    try {
      const yahooRes = await yahooFinance.search(query, { quotesCount: 12, newsCount: 0 });
      const quotes = Array.isArray(yahooRes?.quotes) ? yahooRes.quotes : [];
      yahooMatches = quotes
        .filter((item: any) => {
          const type = (item?.quoteType || '').toUpperCase();
          return (
            item?.symbol &&
            (type === 'EQUITY' || type === 'ETF' || type === 'MUTUALFUND' || !type)
          );
        })
        .map((item: any) => {
          const symbol = String(item.symbol).toUpperCase();
          const exchange = item.exchDisp || item.exchange || 'Global';
          const currency = inferCurrencyFromSymbol(symbol, exchange);
          return {
            symbol,
            name: item.shortname || item.longname || symbol,
            exchange,
            currency,
            market: inferMarket(symbol, currency),
            liveSupported: true,
          };
        })
        .filter((item) => market === 'ALL' || item.market.toUpperCase() === market);
    } catch (err) {
      console.error(`Yahoo Finance search error for "${query}":`, err);
    }
  }

  const seen = new Set<string>();
  const merged: LiveStockSearchItem[] = [];
  for (const item of [...dirMatches, ...yahooMatches]) {
    const key = item.symbol.toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }

  return NextResponse.json({
    results: merged.slice(0, 60),
    counts,
  });
}
