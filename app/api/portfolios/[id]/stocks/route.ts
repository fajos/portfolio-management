import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ensureDbSchema } from '@/lib/db';
import { getPortfoliosForUser, verifyManagerOwnsPortfolio } from '@/lib/portfolioQueries';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'manager') {
      return NextResponse.json({ error: 'Only managers can modify holdings' }, { status: 403 });
    }

    const { id } = await context.params;
    const owns = await verifyManagerOwnsPortfolio(id, user.id);
    if (!owns) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });

    const body = await request.json();
    const symbol = String(body.symbol || '').trim().toUpperCase();
    const shares = Number(body.shares);
    const purchasePrice = Number(body.purchasePrice);
    const currentPrice =
      body.currentPrice && Number(body.currentPrice) > 0
        ? Number(body.currentPrice)
        : purchasePrice;
    const currency = String(body.currency || 'USD').trim().toUpperCase();
    const name = body.name ? String(body.name) : null;
    const exchange = body.exchange ? String(body.exchange) : null;
    const liveSupported =
      typeof body.liveSupported === 'boolean' ? (body.liveSupported ? 1 : 0) : null;

    if (!symbol || !Number.isFinite(shares) || shares <= 0 || !Number.isFinite(purchasePrice) || purchasePrice <= 0) {
      return NextResponse.json({ error: 'Valid symbol, shares, and buy price are required' }, { status: 400 });
    }

    const db = await ensureDbSchema();
    const existing = await db.execute({
      sql: 'SELECT shares, purchase_price, current_price, name, exchange, live_supported FROM portfolio_stocks WHERE portfolio_id = ? AND symbol = ? LIMIT 1',
      args: [id, symbol],
    });

    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      const prevShares = Number(row.shares) || 0;
      const prevPrice = Number(row.purchase_price) || 0;
      const totalShares = prevShares + shares;
      const avgPrice = (prevShares * prevPrice + shares * purchasePrice) / totalShares;
      const nextCurrent =
        body.currentPrice && Number(body.currentPrice) > 0
          ? Number(body.currentPrice)
          : Number(row.current_price) || avgPrice;

      await db.execute({
        sql: `UPDATE portfolio_stocks
              SET shares = ?, purchase_price = ?, current_price = ?, currency = ?,
                  name = COALESCE(?, name), exchange = COALESCE(?, exchange),
                  live_supported = COALESCE(?, live_supported)
              WHERE portfolio_id = ? AND symbol = ?`,
        args: [
          totalShares,
          avgPrice,
          nextCurrent,
          currency,
          name,
          exchange,
          liveSupported,
          id,
          symbol,
        ],
      });
    } else {
      await db.execute({
        sql: `INSERT INTO portfolio_stocks
              (portfolio_id, symbol, name, exchange, currency, shares, purchase_price, current_price, live_supported)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          id,
          symbol,
          name,
          exchange,
          currency,
          shares,
          purchasePrice,
          currentPrice,
          liveSupported,
        ],
      });
    }

    const portfolios = await getPortfoliosForUser(user);
    return NextResponse.json({ portfolios });
  } catch (err) {
    console.error('POST /api/portfolios/[id]/stocks error:', err);
    return NextResponse.json({ error: 'Failed to add stock' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'manager') {
      return NextResponse.json({ error: 'Only managers can remove holdings' }, { status: 403 });
    }

    const { id } = await context.params;
    const owns = await verifyManagerOwnsPortfolio(id, user.id);
    if (!owns) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });

    const { searchParams } = new URL(request.url);
    const symbol = String(searchParams.get('symbol') || '').trim().toUpperCase();
    if (!symbol) return NextResponse.json({ error: 'Symbol is required' }, { status: 400 });

    const db = await ensureDbSchema();
    await db.execute({
      sql: 'DELETE FROM portfolio_stocks WHERE portfolio_id = ? AND symbol = ?',
      args: [id, symbol],
    });

    const portfolios = await getPortfoliosForUser(user);
    return NextResponse.json({ portfolios });
  } catch (err) {
    console.error('DELETE /api/portfolios/[id]/stocks error:', err);
    return NextResponse.json({ error: 'Failed to remove stock' }, { status: 500 });
  }
}
