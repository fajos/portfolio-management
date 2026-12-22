import { ensureDbSchema } from './db';
import { AuthUser, Portfolio, Stock } from './types';

export async function getPortfoliosForUser(user: AuthUser): Promise<Portfolio[]> {
  const db = await ensureDbSchema();

  const pRes =
    user.role === 'manager'
      ? await db.execute({
          sql: `
            SELECT p.id, p.client_name, p.client_user_id, p.currency,
                   cu.email AS client_email, mu.name AS manager_name,
                   mes.brand_name AS manager_brand_name
            FROM portfolios p
            LEFT JOIN users cu ON cu.id = p.client_user_id
            LEFT JOIN users mu ON mu.id = p.manager_id
            LEFT JOIN manager_email_settings mes ON mes.manager_id = p.manager_id
            WHERE p.manager_id = ?
            ORDER BY p.created_at ASC
          `,
          args: [user.id],
        })
      : await db.execute({
          sql: `
            SELECT p.id, p.client_name, p.client_user_id, p.currency,
                   cu.email AS client_email, mu.name AS manager_name,
                   mes.brand_name AS manager_brand_name
            FROM portfolios p
            LEFT JOIN users cu ON cu.id = p.client_user_id
            LEFT JOIN users mu ON mu.id = p.manager_id
            LEFT JOIN manager_email_settings mes ON mes.manager_id = p.manager_id
            WHERE p.client_user_id = ?
            ORDER BY p.created_at ASC
          `,
          args: [user.id],
        });

  if (pRes.rows.length === 0) return [];

  const portfolioIds = pRes.rows.map((r) => String(r.id));
  const placeholders = portfolioIds.map(() => '?').join(',');

  const [wRes, sRes] = await Promise.all([
    db.execute({
      sql: `SELECT portfolio_id, currency, amount FROM portfolio_wallets WHERE portfolio_id IN (${placeholders})`,
      args: portfolioIds,
    }),
    db.execute({
      sql: `SELECT portfolio_id, symbol, name, exchange, currency, shares, purchase_price, current_price, change_percent, live_supported,
                   buy_target_price, sell_target_price, buy_alert_sent_at, sell_alert_sent_at
            FROM portfolio_stocks WHERE portfolio_id IN (${placeholders}) ORDER BY symbol ASC`,
      args: portfolioIds,
    }),
  ]);

  const walletsByPid = new Map<string, Record<string, number>>();
  for (const row of wRes.rows) {
    const pid = String(row.portfolio_id);
    const amount = Number(row.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    if (!walletsByPid.has(pid)) walletsByPid.set(pid, {});
    walletsByPid.get(pid)![String(row.currency).toUpperCase()] = amount;
  }

  const stocksByPid = new Map<string, Stock[]>();
  for (const row of sRes.rows) {
    const pid = String(row.portfolio_id);
    if (!stocksByPid.has(pid)) stocksByPid.set(pid, []);
    stocksByPid.get(pid)!.push({
      symbol: String(row.symbol).toUpperCase(),
      name: row.name ? String(row.name) : undefined,
      exchange: row.exchange ? String(row.exchange) : undefined,
      currency: String(row.currency || 'USD').toUpperCase(),
      shares: Number(row.shares) || 0,
      purchasePrice: Number(row.purchase_price) || 0,
      currentPrice: Number(row.current_price) || 0,
      changePercent:
        row.change_percent !== null && row.change_percent !== undefined
          ? Number(row.change_percent)
          : undefined,
      liveSupported:
        row.live_supported !== null && row.live_supported !== undefined
          ? Number(row.live_supported) === 1
          : undefined,
      buyTargetPrice:
        row.buy_target_price !== null && row.buy_target_price !== undefined
          ? Number(row.buy_target_price)
          : null,
      sellTargetPrice:
        row.sell_target_price !== null && row.sell_target_price !== undefined
          ? Number(row.sell_target_price)
          : null,
      buyAlertSentAt: row.buy_alert_sent_at ? String(row.buy_alert_sent_at) : null,
      sellAlertSentAt: row.sell_alert_sent_at ? String(row.sell_alert_sent_at) : null,
    });
  }

  return pRes.rows.map((row) => {
    const id = String(row.id);
    return {
      id,
      clientName: String(row.client_name),
      clientUserId: row.client_user_id ? String(row.client_user_id) : null,
      clientEmail: row.client_email ? String(row.client_email) : null,
      managerName: row.manager_name ? String(row.manager_name) : null,
      managerBrandName: row.manager_brand_name ? String(row.manager_brand_name) : null,
      capital: 0,
      capitalByCurrency: walletsByPid.get(id) || {},
      currency: String(row.currency || 'USD').toUpperCase(),
      stocks: stocksByPid.get(id) || [],
    };
  });
}

export async function verifyManagerOwnsPortfolio(
  portfolioId: string,
  managerId: string
): Promise<boolean> {
  const db = await ensureDbSchema();
  const res = await db.execute({
    sql: 'SELECT id FROM portfolios WHERE id = ? AND manager_id = ? LIMIT 1',
    args: [portfolioId, managerId],
  });
  return res.rows.length > 0;
}
