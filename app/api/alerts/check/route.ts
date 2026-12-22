import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { checkAndTriggerPriceAlerts } from '@/lib/alerts';

function isValidCronSecret(request: Request): boolean {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret) return false;

  const authHeader = request.headers.get('authorization') || '';
  if (authHeader === `Bearer ${configuredSecret}`) return true;

  const { searchParams } = new URL(request.url);
  if (searchParams.get('secret') === configuredSecret) return true;

  return false;
}

async function handleCheck(request: Request) {
  try {
    // 1. Automated background cron trigger (checks ALL managers & portfolios)
    if (isValidCronSecret(request)) {
      const result = await checkAndTriggerPriceAlerts();
      return NextResponse.json({ ok: true, mode: 'cron', ...result });
    }

    // 2. Authenticated Manager manual/live check (checks only this manager's portfolios)
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'manager') {
      return NextResponse.json(
        { error: 'Only managers or scheduled jobs can trigger alert checks' },
        { status: 403 }
      );
    }

    const result = await checkAndTriggerPriceAlerts({ managerId: user.id });
    return NextResponse.json({ ok: true, mode: 'manager', ...result });
  } catch (err) {
    console.error('/api/alerts/check error:', err);
    return NextResponse.json({ error: 'Failed to check price alerts' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return handleCheck(request);
}

export async function POST(request: Request) {
  return handleCheck(request);
}
