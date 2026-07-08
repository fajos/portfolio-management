import { NextResponse } from 'next/server';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbols = searchParams.get('symbols')?.split(',') || [];
  const fetchRates = searchParams.get('rates') === 'true';
  const token = process.env.FINNHUB_API_KEY;

  if (!token) {
    return NextResponse.json({ error: 'API Key missing' }, { status: 500 });
  }

  try {
    let stockPrices: { symbol: string; price: number }[] = [];
    if (symbols.length > 0 && symbols[0] !== '') {
      stockPrices = await Promise.all(
        symbols.map(async (symbol) => {
          try {
            const res = await fetch(
              `${FINNHUB_BASE_URL}/quote?symbol=${symbol.toUpperCase()}&token=${token}`,
              { next: { revalidate: 60 } }
            );
            if (!res.ok) throw new Error(`Finnhub error: ${res.status}`);
            const data = await res.json();
            return {
              symbol: symbol.toUpperCase(),
              price: data.c || 0,
            };
          } catch (e) {
            console.error(`Error fetching ${symbol}:`, e);
            return { symbol: symbol.toUpperCase(), price: 0 };
          }
        })
      );
    }

    let exchangeRates = {};
    if (fetchRates) {
      try {
        // Finnhub doesn't have a single "all rates" free endpoint that is reliable for all pairs
        // but we can fetch major ones or use a specific forex endpoint if available.
        // For simplicity and reliability in free tier, we fetch USD to EUR, GBP, JPY, CAD
        // Added NGN (Naira) to the list of tracked currencies
        const pairs = ['EUR', 'GBP', 'JPY', 'CAD', 'CHF', 'AUD', 'NGN'];
        const rateResults = await Promise.all(
          pairs.map(async (curr) => {
            const res = await fetch(
              `${FINNHUB_BASE_URL}/forex/rates?base=USD&token=${token}`,
              { next: { revalidate: 3600 } } // Rates change slower, cache 1 hour
            );
            if (!res.ok) return null;
            const data = await res.json();
            return { currency: curr, rate: data.quote[curr] };
          })
        );

        exchangeRates = rateResults.reduce((acc: any, curr: any) => {
          if (curr) acc[curr.currency] = curr.rate;
          return acc;
        }, { USD: 1 });
      } catch (e) {
        console.error('Error fetching exchange rates:', e);
      }
    }

    return NextResponse.json({
      prices: stockPrices,
      rates: exchangeRates
    });
  } catch (error) {
    console.error('Batch fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
  }
}
