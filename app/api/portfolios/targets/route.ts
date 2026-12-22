import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ensureDbSchema } from '@/lib/db';
import { getPortfoliosForUser } from '@/lib/portfolioQueries';

function parseOptionalTarget(val: unknown): number | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Manager-only: Apply Buy/Sell target prices for a stock across ALL portfolios
 * managed by the currently authenticated manager.
 */
export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'manager') {
      return NextResponse.json(
        { error: 'Only managers can set target prices' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const symbol = String(body.symbol || '').trim().toUpperCase();
    if (!symbol) {
      return NextResponse.json({ error: 'Symbol is required' }, { status: 400 });
    }

    const buyTarget = parseOptionalTarget(body.buyTargetPrice);
    const sellTarget = parseOptionalTarget(body.sellTargetPrice);
    const rearm = body.rearm === true;

    const db = await ensureDbSchema();
    const rowsRes = await db.execute({
      sql: `
        SELECT ps.portfolio_id, ps.buy_target_price, ps.sell_target_price,
               ps.buy_alert_sent_at, ps.sell_alert_sent_at
        FROM portfolio_stocks ps
        JOIN portfolios p ON p.id = ps.portfolio_id
        WHERE p.manager_id = ? AND ps.symbol = ?
      `,
      args: [user.id, symbol],
    });

    if (rowsRes.rows.length === 0) {
      return NextResponse.json(
        { error: `No managed portfolios currently hold ${symbol}` },
        { status: 404 }
      );
    }

    for (const row of rowsRes.rows) {
      const pid = String(row.portfolio_id);
      const nextBuy = buyTarget === undefined ? (row.buy_target_price ?? null) : buyTarget;
      const nextSell = sellTarget === undefined ? (row.sell_target_price ?? null) : sellTarget;

      const buyChanged =
        buyTarget !== undefined && Number(buyTarget) !== Number(row.buy_target_price);
      const sellChanged =
        sellTarget !== undefined && Number(sellTarget) !== Number(row.sell_target_price);

      const nextBuySent =
        rearm || buyChanged || nextBuy === null ? null : (row.buy_alert_sent_at ?? null);
      const nextSellSent =
        rearm || sellChanged || nextSell === null ? null : (row.sell_alert_sent_at ?? null);

      await db.execute({
        sql: `UPDATE portfolio_stocks
              SET buy_target_price = ?, sell_target_price = ?,
                  buy_alert_sent_at = ?, sell_alert_sent_at = ?
              WHERE portfolio_id = ? AND symbol = ?`,
        args: [nextBuy, nextSell, nextBuySent, nextSellSent, pid, symbol],
      });
    }

    const portfolios = await getPortfoliosForUser(user);
    return NextResponse.json({
      ok: true,
      symbol,
      updatedCount: rowsRes.rows.length,
      portfolios,
    });
  } catch (err) {
    console.error('PATCH /api/portfolios/targets error:', err);
    return NextResponse.json(
      { error: 'Failed to update target prices across portfolios' },
      { status: 500 }
    );
  }
}
