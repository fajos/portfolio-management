import { NextResponse } from 'next/server';
import { fetchExchangeRates, fetchLiveQuotes } from '@/lib/marketData';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawSymbols = searchParams.get('symbols') || '';
  const symbols = rawSymbols
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const fetchRates = searchParams.get('rates') === 'true';

  try {
    const [prices, rates] = await Promise.all([
      symbols.length > 0 ? fetchLiveQuotes(symbols) : Promise.resolve([]),
      fetchRates ? fetchExchangeRates() : Promise.resolve(undefined),
    ]);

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
