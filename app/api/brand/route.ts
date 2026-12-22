import { NextResponse } from 'next/server';
import { ensureDbSchema } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get('org') || '').trim().toLowerCase();

    if (!slug) {
      return NextResponse.json({ brandName: null });
    }

    const db = await ensureDbSchema();
    const res = await db.execute({
      sql: 'SELECT brand_name FROM manager_email_settings WHERE org_slug = ? LIMIT 1',
      args: [slug],
    });

    const brandName = res.rows[0]?.brand_name ? String(res.rows[0].brand_name) : null;
    return NextResponse.json({ brandName });
  } catch (err) {
    console.error('GET /api/brand error:', err);
    return NextResponse.json({ brandName: null }, { status: 500 });
  }
}
