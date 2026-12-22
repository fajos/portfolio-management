import { NextResponse } from 'next/server';
import { ensureDbSchema } from '@/lib/db';
import { createSession, getSessionCookieOptions, verifyPassword } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const db = await ensureDbSchema();
    const res = await db.execute({
      sql: 'SELECT id, email, name, role, password_hash FROM users WHERE email = ? LIMIT 1',
      args: [email],
    });

    const row = res.rows[0];
    if (!row || !verifyPassword(password, String(row.password_hash))) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const user = {
      id: String(row.id),
      email: String(row.email),
      name: String(row.name),
      role: String(row.role),
    };

    const { token, expiresAt } = await createSession(user.id);
    const response = NextResponse.json({ user });
    response.cookies.set({
      ...getSessionCookieOptions(expiresAt),
      value: token,
    });
    return response;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
