import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { ensureDbSchema } from '@/lib/db';
import { getPortfoliosForUser } from '@/lib/portfolioQueries';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const portfolios = await getPortfoliosForUser(user);
    return NextResponse.json({ portfolios });
  } catch (err) {
    console.error('GET /api/portfolios error:', err);
    return NextResponse.json({ error: 'Failed to load portfolios' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'manager') {
      return NextResponse.json(
        { error: 'Only portfolio managers can create client portfolios' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const clientName = String(body.clientName || '').trim();
    const currency = String(body.currency || 'USD').trim().toUpperCase();
    const clientEmail = body.clientEmail ? String(body.clientEmail).trim().toLowerCase() : '';
    const clientPassword = body.clientPassword ? String(body.clientPassword) : '';

    if (!clientName) {
      return NextResponse.json({ error: 'Client name is required' }, { status: 400 });
    }

    const db = await ensureDbSchema();
    let clientUserId: string | null = null;

    if (clientEmail) {
      if (!clientEmail.includes('@')) {
        return NextResponse.json({ error: 'Invalid client email address' }, { status: 400 });
      }
      const existing = await db.execute({
        sql: 'SELECT id, role FROM users WHERE email = ? LIMIT 1',
        args: [clientEmail],
      });

      if (existing.rows.length > 0) {
        clientUserId = String(existing.rows[0].id);
      } else {
        if (clientPassword.length < 6) {
          return NextResponse.json(
            {
              error:
                'Client email not registered yet. Provide a temporary password (6+ chars) to create their login.',
            },
            { status: 400 }
          );
        }
        clientUserId = crypto.randomUUID();
        await db.execute({
          sql: 'INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          args: [
            clientUserId,
            clientEmail,
            clientName,
            hashPassword(clientPassword),
            'client',
            new Date().toISOString(),
          ],
        });
      }
    }

    const portfolioId = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    await db.execute({
      sql: 'INSERT INTO portfolios (id, manager_id, client_user_id, client_name, currency, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [portfolioId, user.id, clientUserId, clientName, currency, createdAt],
    });

    const portfolios = await getPortfoliosForUser(user);
    const created = portfolios.find((p) => p.id === portfolioId) || null;
    return NextResponse.json({ portfolio: created, portfolios }, { status: 201 });
  } catch (err) {
    console.error('POST /api/portfolios error:', err);
    return NextResponse.json({ error: 'Failed to create portfolio' }, { status: 500 });
  }
}
