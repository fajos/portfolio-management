import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { ensureDbSchema } from '@/lib/db';
import { createSession, getSessionCookieOptions, hashPassword } from '@/lib/auth';
import { UserRole } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const name = String(body.name || '').trim();
    const role: UserRole = body.role === 'client' ? 'client' : 'manager';

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid email is required' }, { status: 400 });
    }
    if (!name || name.length < 2) {
      return NextResponse.json({ error: 'Name must be at least 2 characters' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    const db = await ensureDbSchema();
    const existing = await db.execute({
      sql: 'SELECT id FROM users WHERE email = ? LIMIT 1',
      args: [email],
    });
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const createdAt = new Date().toISOString();

    await db.execute({
      sql: 'INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [userId, email, name, passwordHash, role, createdAt],
    });

    const { token, expiresAt } = await createSession(userId);
    const response = NextResponse.json(
      { user: { id: userId, email, name, role } },
      { status: 201 }
    );
    response.cookies.set({
      ...getSessionCookieOptions(expiresAt),
      value: token,
    });
    return response;
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Failed to create account' }, { status: 500 });
  }
}
