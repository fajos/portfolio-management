'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Portfolio, Stock, ExchangeRates } from './types';

const STORAGE_KEY = 'multi_portfolio_data_v2';

export const usePortfolio = () => {
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [rates, setRates] = useState<ExchangeRates>({ USD: 1 });
  const [isLoading, setIsLoading] = useState(true);

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setPortfolios(parsed.portfolios || []);
        setActiveId(parsed.activeId || (parsed.portfolios?.[0]?.id || null));
        if (parsed.rates) setRates(parsed.rates);
      } catch (e) {
        console.error('Failed to parse portfolio data', e);
      }
    }
    setIsLoading(false);
  }, []);

  // Save to localStorage on change
  useEffect(() => {
    if (!isLoading) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ portfolios, activeId, rates }));
    }
  }, [portfolios, activeId, isLoading, rates]);

  const activePortfolio = useMemo(() =>
    portfolios.find(p => p.id === activeId) || null
  , [portfolios, activeId]);

  const addClient = (name: string, initialCapital: number = 0, currency: string = 'USD') => {
    const newId = crypto.randomUUID();
    const newPortfolio: Portfolio = {
      id: newId,
      clientName: name,
      capital: initialCapital,
      currency: currency,
      stocks: [],
    };
    setPortfolios(prev => [...prev, newPortfolio]);
    setActiveId(newId);
  };

  const removeClient = (id: string) => {
    setPortfolios(prev => {
      const filtered = prev.filter(p => p.id !== id);
      if (activeId === id) {
        setActiveId(filtered[0]?.id || null);
      }
      return filtered;
    });
  };

  const setCapital = (amount: number) => {
    if (!activeId) return;
    setPortfolios(prev => prev.map(p =>
      p.id === activeId ? { ...p, capital: amount } : p
    ));
  };

  const setCurrency = (currency: string) => {
    if (!activeId) return;
    setPortfolios(prev => prev.map(p =>
      p.id === activeId ? { ...p, currency: currency } : p
    ));
  };

  const addStock = (symbol: string, shares: number, purchasePrice: number) => {
    if (!activeId) return;
    setPortfolios(prev => prev.map(p => {
      if (p.id !== activeId) return p;

      const existing = p.stocks.find((s) => s.symbol === symbol.toUpperCase());
      if (existing) {
        const totalShares = existing.shares + shares;
        const totalCost = existing.shares * existing.purchasePrice + shares * purchasePrice;
        const avgPrice = totalCost / totalShares;
        return {
          ...p,
          stocks: p.stocks.map((s) =>
            s.symbol === symbol.toUpperCase()
              ? { ...s, shares: totalShares, purchasePrice: avgPrice }
              : s
          ),
        };
      }
      return {
        ...p,
        stocks: [
          ...p.stocks,
          {
            symbol: symbol.toUpperCase(),
            shares,
            purchasePrice,
            currentPrice: purchasePrice,
          },
        ],
      };
    }));
  };

  const removeStock = (symbol: string) => {
    if (!activeId) return;
    setPortfolios(prev => prev.map(p =>
      p.id === activeId
        ? { ...p, stocks: p.stocks.filter(s => s.symbol !== symbol.toUpperCase()) }
        : p
    ));
  };

  const refreshPrices = useCallback(async () => {
    const allSymbols = Array.from(new Set(
      portfolios.flatMap(p => p.stocks.map(s => s.symbol))
    )).join(',');

    try {
      const res = await fetch(`/api/stocks?symbols=${allSymbols}&rates=true`);
      const data = await res.json();

      if (data.prices) {
        setPortfolios(prev => prev.map(p => ({
          ...p,
          stocks: p.stocks.map(s => {
            const update = data.prices.find((up: any) => up.symbol === s.symbol);
            return update ? { ...s, currentPrice: update.price } : s;
          })
        })));
      }

      if (data.rates) {
        setRates(data.rates);
      }
    } catch (e) {
      console.error('Failed to refresh data', e);
    }
  }, [portfolios]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(refreshPrices, 30000);
    return () => clearInterval(interval);
  }, [refreshPrices]);

  return {
    portfolios,
    activePortfolio,
    setActiveId,
    addClient,
    removeClient,
    setCapital,
    setCurrency,
    addStock,
    removeStock,
    refreshPrices,
    rates,
    isLoading,
  };
};
