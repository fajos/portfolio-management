import crypto from 'crypto';
import { ensureDbSchema } from './db';
import { fetchLiveQuotes } from './marketData';
import { sendPriceAlertEmail } from './email';
import { decryptSecret } from './crypto';
import { AuthUser, PriceAlertLog } from './types';

export interface CheckAlertsResult {
  checkedStocks: number;
  triggeredCount: number;
  emailsSent: number;
  triggered: PriceAlertLog[];
}

export async function checkAndTriggerPriceAlerts(options?: {
  managerId?: string;
  portfolioId?: string;
}): Promise<CheckAlertsResult> {
  const db = await ensureDbSchema();

  const conditions: string[] = [
    '((ps.buy_target_price IS NOT NULL AND ps.buy_alert_sent_at IS NULL) OR (ps.sell_target_price IS NOT NULL AND ps.sell_alert_sent_at IS NULL))',
  ];
  const args: any[] = [];

  if (options?.managerId) {
    conditions.push('p.manager_id = ?');
    args.push(options.managerId);
  }
  if (options?.portfolioId) {
    conditions.push('p.id = ?');
    args.push(options.portfolioId);
  }

  const res = await db.execute({
    sql: `
      SELECT
        ps.portfolio_id,
        ps.symbol,
        ps.name AS stock_name,
        ps.currency,
        ps.shares,
        ps.buy_target_price,
        ps.sell_target_price,
        ps.buy_alert_sent_at,
        ps.sell_alert_sent_at,
        p.client_name,
        mu.name AS manager_name,
        mu.email AS manager_email,
        cu.email AS client_email,
        mes.brand_name AS org_brand_name,
        mes.from_email AS org_from_email,
        mes.reply_to_email AS org_reply_to_email,
        mes.resend_api_key_enc AS org_resend_key_enc
      FROM portfolio_stocks ps
      JOIN portfolios p ON p.id = ps.portfolio_id
      JOIN users mu ON mu.id = p.manager_id
      LEFT JOIN users cu ON cu.id = p.client_user_id
      LEFT JOIN manager_email_settings mes ON mes.manager_id = p.manager_id
      WHERE ${conditions.join(' AND ')}
    `,
    args,
  });

  if (res.rows.length === 0) {
    return { checkedStocks: 0, triggeredCount: 0, emailsSent: 0, triggered: [] };
  }

  const symbols = Array.from(new Set(res.rows.map((r) => String(r.symbol).toUpperCase())));
  const quotes = await fetchLiveQuotes(symbols);
  const quoteMap = new Map(quotes.map((q) => [q.symbol.toUpperCase(), q]));

  const triggered: PriceAlertLog[] = [];
  let emailsSent = 0;

  for (const row of res.rows) {
    const symbol = String(row.symbol).toUpperCase();
    const quote = quoteMap.get(symbol);
    if (!quote || quote.price <= 0) continue;

    const portfolioId = String(row.portfolio_id);
    const livePrice = quote.price;
    const currency = (quote.currency || String(row.currency || 'USD')).toUpperCase();
    const stockName = quote.name || (row.stock_name ? String(row.stock_name) : null);
    const clientName = String(row.client_name);
    const managerName = String(row.manager_name);
    const managerEmail = String(row.manager_email);
    const clientEmail = row.client_email ? String(row.client_email) : null;
    const shares = Number(row.shares) || 0;

    // Keep stored live price fresh in Turso
    await db.execute({
      sql: `UPDATE portfolio_stocks
            SET current_price = ?, change_percent = COALESCE(?, change_percent), live_supported = 1
            WHERE portfolio_id = ? AND symbol = ?`,
      args: [livePrice, quote.changePercent ?? null, portfolioId, symbol],
    });

    const buyTarget =
      row.buy_target_price !== null && row.buy_target_price !== undefined
        ? Number(row.buy_target_price)
        : null;
    const sellTarget =
      row.sell_target_price !== null && row.sell_target_price !== undefined
        ? Number(row.sell_target_price)
        : null;

    const eventsToFire: Array<{ type: 'BUY' | 'SELL'; target: number }> = [];
    if (buyTarget !== null && !row.buy_alert_sent_at && livePrice <= buyTarget) {
      eventsToFire.push({ type: 'BUY', target: buyTarget });
    }
    if (sellTarget !== null && !row.sell_alert_sent_at && livePrice >= sellTarget) {
      eventsToFire.push({ type: 'SELL', target: sellTarget });
    }

    for (const evt of eventsToFire) {
      const nowIso = new Date().toISOString();
      const col = evt.type === 'BUY' ? 'buy_alert_sent_at' : 'sell_alert_sent_at';

      // Mark triggered immediately to avoid duplicate emails on concurrent runs
      await db.execute({
        sql: `UPDATE portfolio_stocks SET ${col} = ? WHERE portfolio_id = ? AND symbol = ?`,
        args: [nowIso, portfolioId, symbol],
      });

      const recipients = [managerEmail, ...(clientEmail ? [clientEmail] : [])];
      const decryptedKey = row.org_resend_key_enc
        ? decryptSecret(String(row.org_resend_key_enc))
        : null;

      const mailRes = await sendPriceAlertEmail({
        to: recipients,
        clientName,
        managerName,
        symbol,
        stockName,
        alertType: evt.type,
        targetPrice: evt.target,
        livePrice,
        currency,
        shares,
        orgConfig: {
          brandName: row.org_brand_name ? String(row.org_brand_name) : null,
          fromEmail: row.org_from_email ? String(row.org_from_email) : null,
          replyToEmail: row.org_reply_to_email ? String(row.org_reply_to_email) : null,
          resendApiKey: decryptedKey,
        },
      });

      if (mailRes.sent) emailsSent++;

      const alertId = crypto.randomUUID();
      await db.execute({
        sql: `INSERT INTO price_alerts_log
              (id, portfolio_id, symbol, stock_name, alert_type, target_price, triggered_price, currency, notified_emails, email_sent, triggered_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          alertId,
          portfolioId,
          symbol,
          stockName,
          evt.type,
          evt.target,
          livePrice,
          currency,
          JSON.stringify(recipients),
          mailRes.sent ? 1 : 0,
          nowIso,
        ],
      });

      triggered.push({
        id: alertId,
        portfolioId,
        clientName,
        symbol,
        stockName,
        alertType: evt.type,
        targetPrice: evt.target,
        triggeredPrice: livePrice,
        currency,
        notifiedEmails: recipients,
        emailSent: mailRes.sent,
        triggeredAt: nowIso,
      });
    }
  }

  return {
    checkedStocks: res.rows.length,
    triggeredCount: triggered.length,
    emailsSent,
    triggered,
  };
}

export async function getAlertHistoryForUser(user: AuthUser, limit = 30): Promise<PriceAlertLog[]> {
  const db = await ensureDbSchema();
  const whereClause = user.role === 'manager' ? 'p.manager_id = ?' : 'p.client_user_id = ?';

  const res = await db.execute({
    sql: `
      SELECT
        l.id,
        l.portfolio_id,
        p.client_name,
        l.symbol,
        l.stock_name,
        l.alert_type,
        l.target_price,
        l.triggered_price,
        l.currency,
        l.notified_emails,
        l.email_sent,
        l.triggered_at
      FROM price_alerts_log l
      JOIN portfolios p ON p.id = l.portfolio_id
      WHERE ${whereClause}
      ORDER BY l.triggered_at DESC
      LIMIT ?
    `,
    args: [user.id, limit],
  });

  return res.rows.map((r) => {
    let emails: string[] = [];
    try {
      emails = JSON.parse(String(r.notified_emails || '[]'));
    } catch {
      emails = [];
    }
    return {
      id: String(r.id),
      portfolioId: String(r.portfolio_id),
      clientName: String(r.client_name),
      symbol: String(r.symbol),
      stockName: r.stock_name ? String(r.stock_name) : null,
      alertType: String(r.alert_type) === 'BUY' ? 'BUY' : 'SELL',
      targetPrice: Number(r.target_price) || 0,
      triggeredPrice: Number(r.triggered_price) || 0,
      currency: String(r.currency || 'USD').toUpperCase(),
      notifiedEmails: emails,
      emailSent: Number(r.email_sent) === 1,
      triggeredAt: String(r.triggered_at),
    };
  });
}
