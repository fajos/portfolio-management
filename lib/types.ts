export type UserRole = 'manager' | 'client';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface Stock {
  symbol: string;
  name?: string;
  exchange?: string;
  currency: string; // Native trading currency, e.g. 'USD', 'NGN', 'GBP'
  shares: number;
  purchasePrice: number; // In stock's native currency
  currentPrice: number; // In stock's native currency
  changePercent?: number;
  liveSupported?: boolean; // Whether live quote updates are confirmed for this ticker
}

export interface Portfolio {
  id: string;
  clientName: string;
  clientUserId?: string | null;
  clientEmail?: string | null;
  managerName?: string | null;
  capital: number; // Legacy USD capital
  capitalByCurrency: Record<string, number>; // Multi-currency cash wallets e.g. { NGN: 5000000, USD: 2000 }
  currency: string; // Display / reporting currency
  stocks: Stock[];
}

export interface StockPriceResponse {
  symbol: string;
  price: number;
  currency?: string;
  name?: string;
  exchange?: string;
  changePercent?: number;
}

export interface ExchangeRates {
  [key: string]: number; // Base USD, e.g. NGN: 1550, EUR: 0.92
}

export interface AddStockInput {
  symbol: string;
  name?: string;
  exchange?: string;
  currency: string;
  shares: number;
  purchasePrice: number;
  currentPrice?: number;
  liveSupported?: boolean;
}
