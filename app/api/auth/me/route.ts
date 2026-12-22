import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ensureDbSchema } from '@/lib/db';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ user: null });
    }

    const db = await ensureDbSchema();
    let brandName: string | null = null;
    let orgSlug: string | null = null;

    if (user.role === 'manager') {
      const res = await db.execute({
        sql: 'SELECT brand_name, org_slug FROM manager_email_settings WHERE manager_id = ? LIMIT 1',
        args: [user.id],
      });
      brandName = res.rows[0]?.brand_name ? String(res.rows[0].brand_name) : null;
      orgSlug = res.rows[0]?.org_slug ? String(res.rows[0].org_slug) : null;
    } else {
      const res = await db.execute({
        sql: `
          SELECT mes.brand_name
          FROM portfolios p
          JOIN manager_email_settings mes ON mes.manager_id = p.manager_id
          WHERE p.client_user_id = ? AND mes.brand_name IS NOT NULL
          ORDER BY p.created_at ASC
          LIMIT 1
        `,
        args: [user.id],
      });
      brandName = res.rows[0]?.brand_name ? String(res.rows[0].brand_name) : null;
    }

    return NextResponse.json({
      user: {
        ...user,
        brandName,
        orgSlug,
      },
    });
  } catch (err) {
    console.error('Auth me error:', err);
    return NextResponse.json({ user: null }, { status: 500 });
  }
}
