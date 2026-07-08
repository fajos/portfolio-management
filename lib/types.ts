export interface Stock {
  symbol: string;
  shares: number;
  purchasePrice: number;
  currentPrice: number;
}

export interface Portfolio {
  id: string;
  clientName: string;
  capital: number;
  currency: string;
  stocks: Stock[];
}

export interface StockPriceResponse {
  symbol: string;
  price: number;
}

export interface ExchangeRates {
  [key: string]: number; // base USD, value is rate e.g. EUR: 0.92
}
