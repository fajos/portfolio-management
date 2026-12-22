import crypto from 'crypto';
import { cookies } from 'next/headers';
import { ensureDbSchema } from './db';
import { AuthUser, UserRole } from './types';

export const SESSION_COOKIE_NAME = 'pm_session';
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const db = await ensureDbSchema();
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await db.execute({
    sql: 'INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)',
    args: [token, userId, expiresAt.toISOString()],
  });

  return { token, expiresAt };
}

export async function deleteSession(token: string): Promise<void> {
  const db = await ensureDbSchema();
  await db.execute({
    sql: 'DELETE FROM sessions WHERE id = ?',
    args: [token],
  });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const db = await ensureDbSchema();
  const res = await db.execute({
    sql: `
      SELECT u.id, u.email, u.name, u.role, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.id = ?
      LIMIT 1
    `,
    args: [token],
  });

  const row = res.rows[0];
  if (!row) return null;

  const expiresAt = new Date(String(row.expires_at));
  if (isNaN(expiresAt.getTime()) || expiresAt.getTime() < Date.now()) {
    await deleteSession(token);
    return null;
  }

  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: String(row.role) as UserRole,
  };
}

export function getSessionCookieOptions(expiresAt: Date) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  };
}
