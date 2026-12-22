import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { ensureDbSchema } from '@/lib/db';
import { getPortfoliosForUser, verifyManagerOwnsPortfolio } from '@/lib/portfolioQueries';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await context.params;
    const body = await request.json();
    const db = await ensureDbSchema();

    if (user.role === 'client') {
      // Clients can only update their display currency on their assigned portfolio
      const check = await db.execute({
        sql: 'SELECT id FROM portfolios WHERE id = ? AND client_user_id = ? LIMIT 1',
        args: [id, user.id],
      });
      if (check.rows.length === 0) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      if (body.currency) {
        await db.execute({
          sql: 'UPDATE portfolios SET currency = ? WHERE id = ?',
          args: [String(body.currency).toUpperCase(), id],
        });
      }
      const portfolios = await getPortfoliosForUser(user);
      return NextResponse.json({ portfolios });
    }

    // Manager updates
    const owns = await verifyManagerOwnsPortfolio(id, user.id);
    if (!owns) {
      return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
    }

    if (body.currency) {
      await db.execute({
        sql: 'UPDATE portfolios SET currency = ? WHERE id = ?',
        args: [String(body.currency).toUpperCase(), id],
      });
    }

    if (body.clientName) {
      await db.execute({
        sql: 'UPDATE portfolios SET client_name = ? WHERE id = ?',
        args: [String(body.clientName).trim(), id],
      });
    }

    // Link or create a Client login account for this portfolio
    if (body.clientEmail !== undefined) {
      const email = String(body.clientEmail || '').trim().toLowerCase();
      const password = String(body.clientPassword || '');

      if (!email) {
        await db.execute({
          sql: 'UPDATE portfolios SET client_user_id = NULL WHERE id = ?',
          args: [id],
        });
      } else {
        if (!email.includes('@')) {
          return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
        }
        const existing = await db.execute({
          sql: 'SELECT id FROM users WHERE email = ? LIMIT 1',
          args: [email],
        });

        let clientUserId: string;
        if (existing.rows.length > 0) {
          clientUserId = String(existing.rows[0].id);
        } else {
          if (password.length < 6) {
            return NextResponse.json(
              {
                error:
                  'Email not found. Enter a temporary password (6+ chars) to create this client login.',
              },
              { status: 400 }
            );
          }
          const pRow = await db.execute({
            sql: 'SELECT client_name FROM portfolios WHERE id = ? LIMIT 1',
            args: [id],
          });
          const fallbackName = String(pRow.rows[0]?.client_name || email.split('@')[0]);
          clientUserId = crypto.randomUUID();
          await db.execute({
            sql: 'INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            args: [
              clientUserId,
              email,
              fallbackName,
              hashPassword(password),
              'client',
              new Date().toISOString(),
            ],
          });
        }

        await db.execute({
          sql: 'UPDATE portfolios SET client_user_id = ? WHERE id = ?',
          args: [clientUserId, id],
        });
      }
    }

    const portfolios = await getPortfoliosForUser(user);
    return NextResponse.json({ portfolios });
  } catch (err) {
    console.error('PATCH /api/portfolios/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update portfolio' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'manager') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await context.params;
    const owns = await verifyManagerOwnsPortfolio(id, user.id);
    if (!owns) {
      return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
    }

    const db = await ensureDbSchema();
    await db.execute({ sql: 'DELETE FROM portfolios WHERE id = ?', args: [id] });

    const portfolios = await getPortfoliosForUser(user);
    return NextResponse.json({ portfolios });
  } catch (err) {
    console.error('DELETE /api/portfolios/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete portfolio' }, { status: 500 });
  }
}
