import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ensureDbSchema } from '@/lib/db';
import { getPortfoliosForUser, verifyManagerOwnsPortfolio } from '@/lib/portfolioQueries';

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'manager') {
      return NextResponse.json({ error: 'Only managers can modify cash wallets' }, { status: 403 });
    }

    const { id } = await context.params;
    const owns = await verifyManagerOwnsPortfolio(id, user.id);
    if (!owns) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });

    const body = await request.json();
    const currency = String(body.currency || '').trim().toUpperCase();
    const amount = Number(body.amount);

    if (!currency || !Number.isFinite(amount) || amount < 0) {
      return NextResponse.json({ error: 'Valid currency and amount are required' }, { status: 400 });
    }

    const db = await ensureDbSchema();
    if (amount <= 0) {
      await db.execute({
        sql: 'DELETE FROM portfolio_wallets WHERE portfolio_id = ? AND currency = ?',
        args: [id, currency],
      });
    } else {
      await db.execute({
        sql: `INSERT INTO portfolio_wallets (portfolio_id, currency, amount)
              VALUES (?, ?, ?)
              ON CONFLICT(portfolio_id, currency) DO UPDATE SET amount = excluded.amount`,
        args: [id, currency, amount],
      });
    }

    const portfolios = await getPortfoliosForUser(user);
    return NextResponse.json({ portfolios });
  } catch (err) {
    console.error('PUT /api/portfolios/[id]/wallets error:', err);
    return NextResponse.json({ error: 'Failed to update wallet' }, { status: 500 });
  }
}
