import { createClient, Client } from '@libsql/client';
import fs from 'fs';
import path from 'path';

let dbInstance: Client | null = null;
let schemaInitialized = false;
let schemaInitPromise: Promise<void> | null = null;

export function getDb(): Client {
  if (dbInstance) return dbInstance;

  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (url) {
    dbInstance = createClient({
      url,
      authToken: authToken || undefined,
    });
  } else if (process.env.VERCEL) {
    throw new Error(
      'TURSO_DATABASE_URL is not configured in Vercel Environment Variables.'
    );
  } else {
    // Local SQLite fallback when TURSO_DATABASE_URL is not set yet
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const localFile = `file:${path.join(dataDir, 'portfolio.db').replace(/\\/g, '/')}`;
    dbInstance = createClient({ url: localFile });
  }

  return dbInstance;
}

async function addColumnIfMissing(
  db: Client,
  table: string,
  column: string,
  definition: string
) {
  try {
    await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  } catch (err: any) {
    const msg = String(err?.message || '').toLowerCase();
    // Ignore "duplicate column name" error when column already exists
    if (!msg.includes('duplicate column')) {
      throw err;
    }
  }
}

export async function ensureDbSchema(): Promise<Client> {
  const db = getDb();
  if (schemaInitialized) return db;

  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      await db.executeMultiple(`
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('manager', 'client')),
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

        CREATE TABLE IF NOT EXISTS portfolios (
          id TEXT PRIMARY KEY,
          manager_id TEXT NOT NULL,
          client_user_id TEXT,
          client_name TEXT NOT NULL,
          currency TEXT NOT NULL DEFAULT 'USD',
          created_at TEXT NOT NULL,
          FOREIGN KEY (manager_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (client_user_id) REFERENCES users(id) ON DELETE SET NULL
        );

        CREATE INDEX IF NOT EXISTS idx_portfolios_manager_id ON portfolios(manager_id);
        CREATE INDEX IF NOT EXISTS idx_portfolios_client_user_id ON portfolios(client_user_id);

        CREATE TABLE IF NOT EXISTS portfolio_wallets (
          portfolio_id TEXT NOT NULL,
          currency TEXT NOT NULL,
          amount REAL NOT NULL DEFAULT 0,
          PRIMARY KEY (portfolio_id, currency),
          FOREIGN KEY (portfolio_id) REFERENCES portfolios(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS portfolio_stocks (
          portfolio_id TEXT NOT NULL,
          symbol TEXT NOT NULL,
          name TEXT,
          exchange TEXT,
          currency TEXT NOT NULL DEFAULT 'USD',
          shares REAL NOT NULL,
          purchase_price REAL NOT NULL,
          current_price REAL NOT NULL,
          change_percent REAL,
          live_supported INTEGER,
          buy_target_price REAL,
          sell_target_price REAL,
          buy_alert_sent_at TEXT,
          sell_alert_sent_at TEXT,
          PRIMARY KEY (portfolio_id, symbol),
          FOREIGN KEY (portfolio_id) REFERENCES portfolios(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS price_alerts_log (
          id TEXT PRIMARY KEY,
          portfolio_id TEXT NOT NULL,
          symbol TEXT NOT NULL,
          stock_name TEXT,
          alert_type TEXT NOT NULL CHECK(alert_type IN ('BUY', 'SELL')),
          target_price REAL NOT NULL,
          triggered_price REAL NOT NULL,
          currency TEXT NOT NULL,
          notified_emails TEXT NOT NULL,
          email_sent INTEGER NOT NULL DEFAULT 0,
          triggered_at TEXT NOT NULL,
          FOREIGN KEY (portfolio_id) REFERENCES portfolios(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_price_alerts_portfolio_id ON price_alerts_log(portfolio_id);
        CREATE INDEX IF NOT EXISTS idx_price_alerts_triggered_at ON price_alerts_log(triggered_at);

        CREATE TABLE IF NOT EXISTS manager_email_settings (
          manager_id TEXT PRIMARY KEY,
          brand_name TEXT,
          org_slug TEXT,
          from_email TEXT,
          reply_to_email TEXT,
          resend_api_key_enc TEXT,
          resend_key_preview TEXT,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (manager_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      // Safe migrations for existing Turso databases created before target prices
      await addColumnIfMissing(db, 'portfolio_stocks', 'buy_target_price', 'REAL');
      await addColumnIfMissing(db, 'portfolio_stocks', 'sell_target_price', 'REAL');
      await addColumnIfMissing(db, 'portfolio_stocks', 'buy_alert_sent_at', 'TEXT');
      await addColumnIfMissing(db, 'portfolio_stocks', 'sell_alert_sent_at', 'TEXT');
      await addColumnIfMissing(db, 'manager_email_settings', 'reply_to_email', 'TEXT');
      await addColumnIfMissing(db, 'manager_email_settings', 'org_slug', 'TEXT');
      await db.execute(
        'CREATE UNIQUE INDEX IF NOT EXISTS idx_manager_org_slug ON manager_email_settings(org_slug) WHERE org_slug IS NOT NULL'
      );

      schemaInitialized = true;
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }

  await schemaInitPromise;
  return db;
}
