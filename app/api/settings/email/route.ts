import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ensureDbSchema } from '@/lib/db';
import { decryptSecret, encryptSecret, maskApiKey } from '@/lib/crypto';
import { sendTestAlertEmail } from '@/lib/email';

function sanitizeSlug(raw: unknown): string | null {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || null;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'manager') {
      return NextResponse.json(
        { error: 'Only managers can configure organization settings' },
        { status: 403 }
      );
    }

    const db = await ensureDbSchema();
    const res = await db.execute({
      sql: 'SELECT brand_name, org_slug, from_email, reply_to_email, resend_api_key_enc, resend_key_preview FROM manager_email_settings WHERE manager_id = ? LIMIT 1',
      args: [user.id],
    });

    const row = res.rows[0];
    return NextResponse.json({
      brandName: row?.brand_name ? String(row.brand_name) : '',
      orgSlug: row?.org_slug ? String(row.org_slug) : '',
      fromEmail: row?.from_email ? String(row.from_email) : '',
      replyToEmail: row?.reply_to_email ? String(row.reply_to_email) : '',
      hasCustomApiKey: Boolean(row?.resend_api_key_enc),
      keyPreview: row?.resend_key_preview ? String(row.resend_key_preview) : null,
    });
  } catch (err) {
    console.error('GET /api/settings/email error:', err);
    return NextResponse.json({ error: 'Failed to load organization settings' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'manager') {
      return NextResponse.json(
        { error: 'Only managers can configure organization settings' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const brandName = String(body.brandName || '').trim() || null;
    const orgSlug = sanitizeSlug(body.orgSlug);
    const fromEmail = String(body.fromEmail || '').trim() || null;
    const replyToEmail = String(body.replyToEmail || '').trim() || null;
    const rawApiKey = typeof body.resendApiKey === 'string' ? body.resendApiKey.trim() : '';
    const clearApiKey = body.clearApiKey === true;

    if (fromEmail && !fromEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Please enter a valid sender email address' },
        { status: 400 }
      );
    }
    if (replyToEmail && !replyToEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Please enter a valid Reply-To email address' },
        { status: 400 }
      );
    }

    const db = await ensureDbSchema();

    // Ensure org_slug is unique across managers
    if (orgSlug) {
      const taken = await db.execute({
        sql: 'SELECT manager_id FROM manager_email_settings WHERE org_slug = ? AND manager_id != ? LIMIT 1',
        args: [orgSlug, user.id],
      });
      if (taken.rows.length > 0) {
        return NextResponse.json(
          { error: `The branded URL slug "${orgSlug}" is already in use by another organization.` },
          { status: 409 }
        );
      }
    }

    const existing = await db.execute({
      sql: 'SELECT resend_api_key_enc, resend_key_preview FROM manager_email_settings WHERE manager_id = ? LIMIT 1',
      args: [user.id],
    });

    let nextKeyEnc: string | null = existing.rows[0]?.resend_api_key_enc
      ? String(existing.rows[0].resend_api_key_enc)
      : null;
    let nextPreview: string | null = existing.rows[0]?.resend_key_preview
      ? String(existing.rows[0].resend_key_preview)
      : null;

    if (clearApiKey) {
      nextKeyEnc = null;
      nextPreview = null;
    } else if (rawApiKey) {
      nextKeyEnc = encryptSecret(rawApiKey);
      nextPreview = maskApiKey(rawApiKey);
    }

    await db.execute({
      sql: `INSERT INTO manager_email_settings
            (manager_id, brand_name, org_slug, from_email, reply_to_email, resend_api_key_enc, resend_key_preview, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(manager_id) DO UPDATE SET
              brand_name = excluded.brand_name,
              org_slug = excluded.org_slug,
              from_email = excluded.from_email,
              reply_to_email = excluded.reply_to_email,
              resend_api_key_enc = excluded.resend_api_key_enc,
              resend_key_preview = excluded.resend_key_preview,
              updated_at = excluded.updated_at`,
      args: [
        user.id,
        brandName,
        orgSlug,
        fromEmail,
        replyToEmail,
        nextKeyEnc,
        nextPreview,
        new Date().toISOString(),
      ],
    });

    return NextResponse.json({
      ok: true,
      brandName: brandName || '',
      orgSlug: orgSlug || '',
      fromEmail: fromEmail || '',
      replyToEmail: replyToEmail || '',
      hasCustomApiKey: Boolean(nextKeyEnc),
      keyPreview: nextPreview,
    });
  } catch (err) {
    console.error('PUT /api/settings/email error:', err);
    return NextResponse.json({ error: 'Failed to save organization settings' }, { status: 500 });
  }
}

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'manager') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const db = await ensureDbSchema();
    const res = await db.execute({
      sql: 'SELECT brand_name, from_email, reply_to_email, resend_api_key_enc FROM manager_email_settings WHERE manager_id = ? LIMIT 1',
      args: [user.id],
    });
    const row = res.rows[0];
    const decryptedKey = row?.resend_api_key_enc
      ? decryptSecret(String(row.resend_api_key_enc))
      : null;

    const result = await sendTestAlertEmail({
      to: user.email,
      managerName: user.name,
      orgConfig: {
        brandName: row?.brand_name ? String(row.brand_name) : null,
        fromEmail: row?.from_email ? String(row.from_email) : null,
        replyToEmail: row?.reply_to_email ? String(row.reply_to_email) : null,
        resendApiKey: decryptedKey,
      },
    });

    if (!result.sent) {
      return NextResponse.json(
        { error: result.error || 'Failed to send test email' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      sentTo: user.email,
      from: result.from,
      replyTo: result.replyTo,
    });
  } catch (err) {
    console.error('POST /api/settings/email error:', err);
    return NextResponse.json({ error: 'Failed to send test email' }, { status: 500 });
  }
}
