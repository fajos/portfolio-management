export interface StockCatalogItem {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  market: 'NGX' | 'US' | 'UK' | 'Global';
}

export const POPULAR_STOCKS: StockCatalogItem[] = [
  // Nigerian Exchange (NGX)
  { symbol: 'DANGCEM.LG', name: 'Dangote Cement Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'MTNN.LG', name: 'MTN Nigeria Communications Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'AIRTELAFRI.LG', name: 'Airtel Africa Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'BUAFOODS.LG', name: 'BUA Foods Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'BUACEMENT.LG', name: 'BUA Cement Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'GTCO.LG', name: 'Guaranty Trust Holding Co Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'ZENITHBANK.LG', name: 'Zenith Bank Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'ACCESSCORP.LG', name: 'Access Holdings Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'UBA.LG', name: 'United Bank for Africa Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'FBNH.LG', name: 'FBN Holdings Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'SEPLAT.LG', name: 'Seplat Energy Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'NESTLE.LG', name: 'Nestle Nigeria Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'NB.LG', name: 'Nigerian Breweries Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'TRANSCORP.LG', name: 'Transnational Corporation Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },
  { symbol: 'GEREGU.LG', name: 'Geregu Power Plc', exchange: 'NGX', currency: 'NGN', market: 'NGX' },

  // US Stocks & ETFs
  { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', currency: 'USD', market: 'US' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ', currency: 'USD', market: 'US' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', exchange: 'NASDAQ', currency: 'USD', market: 'US' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', exchange: 'NASDAQ', currency: 'USD', market: 'US' },
  { symbol: 'AMZN', name: 'Amazon.com, Inc.', exchange: 'NASDAQ', currency: 'USD', market: 'US' },
  { symbol: 'META', name: 'Meta Platforms, Inc.', exchange: 'NASDAQ', currency: 'USD', market: 'US' },
  { symbol: 'TSLA', name: 'Tesla, Inc.', exchange: 'NASDAQ', currency: 'USD', market: 'US' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', exchange: 'NYSE', currency: 'USD', market: 'US' },
  { symbol: 'V', name: 'Visa Inc.', exchange: 'NYSE', currency: 'USD', market: 'US' },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', exchange: 'NYSE Arca', currency: 'USD', market: 'US' },
  { symbol: 'VOO', name: 'Vanguard S&P 500 ETF', exchange: 'NYSE Arca', currency: 'USD', market: 'US' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust', exchange: 'NASDAQ', currency: 'USD', market: 'US' },

  // UK (LSE)
  { symbol: 'AZN.L', name: 'AstraZeneca PLC', exchange: 'LSE', currency: 'GBP', market: 'UK' },
  { symbol: 'SHEL.L', name: 'Shell plc', exchange: 'LSE', currency: 'GBP', market: 'UK' },
  { symbol: 'HSBA.L', name: 'HSBC Holdings plc', exchange: 'LSE', currency: 'GBP', market: 'UK' },
  { symbol: 'ULVR.L', name: 'Unilever PLC', exchange: 'LSE', currency: 'GBP', market: 'UK' },

  // Europe / Global
  { symbol: 'ASML.AS', name: 'ASML Holding N.V.', exchange: 'Euronext', currency: 'EUR', market: 'Global' },
  { symbol: 'SAP.DE', name: 'SAP SE', exchange: 'XETRA', currency: 'EUR', market: 'Global' },
  { symbol: 'SHOP.TO', name: 'Shopify Inc.', exchange: 'TSX', currency: 'CAD', market: 'Global' },
];
