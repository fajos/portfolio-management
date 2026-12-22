import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getAlertHistoryForUser } from '@/lib/alerts';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const alerts = await getAlertHistoryForUser(user, 30);
    return NextResponse.json({ alerts });
  } catch (err) {
    console.error('GET /api/alerts error:', err);
    return NextResponse.json({ error: 'Failed to load alerts' }, { status: 500 });
  }
}
