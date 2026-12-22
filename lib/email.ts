import { formatMoney } from './currencies';

export interface OrgEmailConfig {
  brandName?: string | null;
  fromEmail?: string | null;
  replyToEmail?: string | null;
  resendApiKey?: string | null;
}

export interface PriceAlertEmailPayload {
  to: string[];
  replyTo?: string;
  clientName: string;
  managerName: string;
  symbol: string;
  stockName?: string | null;
  alertType: 'BUY' | 'SELL';
  targetPrice: number;
  livePrice: number;
  currency: string;
  shares: number;
  orgConfig?: OrgEmailConfig;
}

function resolveSender(orgConfig?: OrgEmailConfig) {
  const apiKey = orgConfig?.resendApiKey?.trim() || process.env.RESEND_API_KEY?.trim() || '';
  const defaultBrand = 'FinishRich Africa';
  const defaultFromAddress = 'support@finishrichafrica.com';
  const defaultReplyTo = process.env.EMAIL_REPLY_TO?.trim() || defaultFromAddress;

  const brandName = orgConfig?.brandName?.trim() || defaultBrand;
  let from: string;

  if (orgConfig?.fromEmail?.trim()) {
    const raw = orgConfig.fromEmail.trim();
    from = raw.includes('<') ? raw : `${brandName} <${raw}>`;
  } else if (process.env.EMAIL_FROM?.trim()) {
    from = process.env.EMAIL_FROM.trim();
  } else {
    from = `${brandName} <${defaultFromAddress}>`;
  }

  const replyTo =
    orgConfig?.replyToEmail?.trim() ||
    orgConfig?.fromEmail?.trim() ||
    defaultReplyTo;

  return { apiKey, brandName, from, replyTo };
}

export async function sendPriceAlertEmail(
  payload: PriceAlertEmailPayload
): Promise<{ sent: boolean; error?: string }> {
  const { apiKey, brandName, from, replyTo } = resolveSender(payload.orgConfig);

  if (!apiKey) {
    console.warn('RESEND_API_KEY is not set — skipping email send.');
    return { sent: false, error: 'RESEND_API_KEY not configured' };
  }

  const recipients = Array.from(
    new Set(payload.to.map((e) => e.trim().toLowerCase()).filter((e) => e.includes('@')))
  );
  if (recipients.length === 0) {
    return { sent: false, error: 'No valid recipient emails' };
  }

  const appUrl =
    process.env.APP_URL?.trim() || 'https://portfolio-management-peach.vercel.app';

  const isBuy = payload.alertType === 'BUY';
  const actionLabel = isBuy ? 'BUY MORE TARGET HIT' : 'SELL / TAKE-PROFIT TARGET HIT';
  const badgeBg = isBuy ? '#059669' : '#d97706';
  const actionSummary = isBuy
    ? `${payload.symbol} has dropped to or below your Buy Target price — opportunity to accumulate more shares.`
    : `${payload.symbol} has reached or exceeded your Sell Target price — consider taking profit or rebalancing.`;

  const targetFormatted = formatMoney(payload.targetPrice, payload.currency);
  const liveFormatted = formatMoney(payload.livePrice, payload.currency);
  const subject = `[${isBuy ? 'BUY TARGET' : 'SELL TARGET'}] ${payload.symbol} at ${liveFormatted} — ${payload.clientName}`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 24px;">
      <div style="background: #0f172a; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #38bdf8; font-weight: 700;">
          ${brandName} · Portfolio Alerts
        </div>
        <h1 style="margin: 8px 0 0; font-size: 20px; font-weight: 800;">
          ${payload.symbol}${payload.stockName ? ` — ${payload.stockName}` : ''}
        </h1>
      </div>

      <div style="background: #ffffff; padding: 24px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
        <div style="display: inline-block; background: ${badgeBg}; color: #ffffff; font-size: 11px; font-weight: 700; padding: 5px 12px; border-radius: 999px; letter-spacing: 0.5px;">
          ${actionLabel}
        </div>

        <p style="color: #334155; font-size: 14px; line-height: 1.6; margin: 16px 0;">
          ${actionSummary}
        </p>

        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
          <tr>
            <td style="padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Client Portfolio</td>
            <td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #0f172a; font-weight: 700;">${payload.clientName}</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Target Price</td>
            <td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #0f172a; font-weight: 700;">${targetFormatted} (${payload.currency})</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Current Live Price</td>
            <td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: ${badgeBg}; font-weight: 800; font-size: 16px;">${liveFormatted} (${payload.currency})</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Current Position</td>
            <td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #0f172a; font-weight: 600;">${payload.shares.toLocaleString()} shares</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Portfolio Manager</td>
            <td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #0f172a;">${payload.managerName}</td>
          </tr>
        </table>

        <div style="margin-top: 22px;">
          <a href="${appUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; padding: 11px 20px; border-radius: 8px; font-size: 13px; font-weight: 700;">
            Open Portfolio Dashboard →
          </a>
        </div>

        <p style="margin-top: 20px; font-size: 11px; color: #94a3b8;">
          Reply directly to this email to reach ${brandName} (${replyTo}). Sent automatically by ${brandName}.
        </p>
      </div>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: recipients,
        reply_to: payload.replyTo?.trim() || replyTo,
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('Resend API error:', res.status, errText);
      return { sent: false, error: `Resend HTTP ${res.status}: ${errText}` };
    }

    return { sent: true };
  } catch (err: any) {
    console.error('Failed to send Resend email:', err);
    return { sent: false, error: err?.message || 'Network error' };
  }
}

export async function sendTestAlertEmail(params: {
  to: string;
  managerName: string;
  orgConfig?: OrgEmailConfig;
}): Promise<{ sent: boolean; from: string; replyTo: string; error?: string }> {
  const { apiKey, brandName, from, replyTo } = resolveSender(params.orgConfig);
  if (!apiKey) {
    return {
      sent: false,
      from,
      replyTo,
      error: 'No Resend API key configured (neither custom nor platform RESEND_API_KEY).',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        reply_to: replyTo,
        subject: `[Test] ${brandName} Price Alerts Connected`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #f8fafc;">
            <div style="background: #0f172a; color: #ffffff; padding: 18px 22px; border-radius: 12px 12px 0 0;">
              <div style="font-size: 12px; color: #38bdf8; font-weight: 700; text-transform: uppercase;">${brandName}</div>
              <h2 style="margin: 6px 0 0; font-size: 18px;">Email Alerts Verified</h2>
            </div>
            <div style="background: #ffffff; padding: 22px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px; color: #334155; font-size: 14px; line-height: 1.6;">
              <p>Hi <strong>${params.managerName}</strong>,</p>
              <p>Your Resend sender configuration (<strong>${from}</strong>) is working! When any client's stock hits a Buy or Sell target price, alerts will be sent from this address with replies routed to <strong>${replyTo}</strong>.</p>
            </div>
          </div>
        `,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { sent: false, from, replyTo, error: `Resend HTTP ${res.status}: ${errText}` };
    }
    return { sent: true, from, replyTo };
  } catch (err: any) {
    return { sent: false, from, replyTo, error: err?.message || 'Network error' };
  }
}
