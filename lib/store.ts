'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  AuthUser,
  Portfolio,
  ExchangeRates,
  AddStockInput,
  StockPriceResponse,
  UserRole,
  PriceAlertLog,
} from './types';
import { DEFAULT_EXCHANGE_RATES } from './currencies';

export interface CreateClientInput {
  clientName: string;
  currency?: string;
  clientEmail?: string;
  clientPassword?: string;
}

export const usePortfolio = () => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [alerts, setAlerts] = useState<PriceAlertLog[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [rates, setRates] = useState<ExchangeRates>(DEFAULT_EXCHANGE_RATES);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCheckingAlerts, setIsCheckingAlerts] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const portfoliosRef = useRef<Portfolio[]>(portfolios);
  useEffect(() => {
    portfoliosRef.current = portfolios;
  }, [portfolios]);

  const userRef = useRef<AuthUser | null>(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const applyPortfolios = useCallback((next: Portfolio[], preferredId?: string | null) => {
    setPortfolios(next);
    setActiveId((prev) => {
      if (preferredId && next.some((p) => p.id === preferredId)) return preferredId;
      if (prev && next.some((p) => p.id === prev)) return prev;
      return next[0]?.id || null;
    });
  }, []);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/alerts');
      if (res.ok) {
        const data = await res.json();
        setAlerts(data.alerts || []);
      }
    } catch (e) {
      console.error('Failed to load alerts:', e);
    }
  }, []);

  const loadPortfolios = useCallback(async () => {
    const res = await fetch('/api/portfolios');
    if (res.ok) {
      const data = await res.json();
      applyPortfolios(data.portfolios || []);
    }
  }, [applyPortfolios]);

  // Check session on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok && active) {
          const data = await res.json();
          setUser(data.user || null);
          if (data.user) {
            await Promise.all([loadPortfolios(), loadAlerts()]);
          }
        }
      } catch (e) {
        console.error('Failed to check session:', e);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadPortfolios, loadAlerts]);

  const activePortfolio = useMemo(
    () => portfolios.find((p) => p.id === activeId) || null,
    [portfolios, activeId]
  );

  const checkAlertsNow = useCallback(async () => {
    if (userRef.current?.role !== 'manager') return;
    setIsCheckingAlerts(true);
    try {
      const res = await fetch('/api/alerts/check', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data.triggeredCount > 0) {
          await Promise.all([loadPortfolios(), loadAlerts()]);
        }
      }
    } catch (e) {
      console.error('Failed to check alerts:', e);
    } finally {
      setIsCheckingAlerts(false);
    }
  }, [loadPortfolios, loadAlerts]);

  const refreshPrices = useCallback(async () => {
    const allSymbols = Array.from(
      new Set(portfoliosRef.current.flatMap((p) => p.stocks.map((s) => s.symbol)))
    ).join(',');

    setIsRefreshing(true);
    try {
      const url = allSymbols
        ? `/api/stocks?symbols=${encodeURIComponent(allSymbols)}&rates=true`
        : `/api/stocks?rates=true`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (Array.isArray(data.prices) && data.prices.length > 0) {
        const priceMap = new Map<string, StockPriceResponse>(
          data.prices.map((item: StockPriceResponse) => [item.symbol.toUpperCase(), item])
        );

        setPortfolios((prev) =>
          prev.map((p) => ({
            ...p,
            stocks: p.stocks.map((s) => {
              const update = priceMap.get(s.symbol.toUpperCase());
              if (!update || !update.price || update.price <= 0) return s;
              return {
                ...s,
                currentPrice: update.price,
                currency: update.currency ? update.currency.toUpperCase() : s.currency,
                name: update.name || s.name,
                exchange: update.exchange || s.exchange,
                changePercent:
                  typeof update.changePercent === 'number'
                    ? update.changePercent
                    : s.changePercent,
                liveSupported: true,
              };
            }),
          }))
        );
      }

      if (data.rates && typeof data.rates === 'object') {
        setRates((prev) => ({ ...prev, ...data.rates }));
      }

      setLastUpdated(data.updatedAt || new Date().toISOString());

      // Automatically evaluate any armed targets for logged-in Managers
      const hasArmedTarget = portfoliosRef.current.some((p) =>
        p.stocks.some(
          (s) =>
            (s.buyTargetPrice && !s.buyAlertSentAt) ||
            (s.sellTargetPrice && !s.sellAlertSentAt)
        )
      );
      if (userRef.current?.role === 'manager' && hasArmedTarget) {
        await checkAlertsNow();
      }
    } catch (e) {
      console.error('Failed to refresh market data:', e);
    } finally {
      setIsRefreshing(false);
    }
  }, [checkAlertsNow]);

  // Auto-refresh prices & FX when signed in
  useEffect(() => {
    if (isLoading || !user) return;
    refreshPrices();
    const interval = setInterval(refreshPrices, 30000);
    return () => clearInterval(interval);
  }, [isLoading, user, refreshPrices]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      }
      await loadPortfolios();
    } catch (e) {
      console.error('Failed to refresh user:', e);
    }
  }, [loadPortfolios]);

  const login = async (email: string, password: string): Promise<string | null> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) return data.error || 'Login failed';
    await Promise.all([refreshUser(), loadAlerts()]);
    return null;
  };

  const register = async (
    name: string,
    email: string,
    password: string,
    role: UserRole
  ): Promise<string | null> => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role }),
    });
    const data = await res.json();
    if (!res.ok) return data.error || 'Registration failed';
    setUser(data.user);
    await Promise.all([loadPortfolios(), loadAlerts()]);
    return null;
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setPortfolios([]);
    setAlerts([]);
    setActiveId(null);
  };

  const addClient = async (input: CreateClientInput): Promise<string | null> => {
    setActionError(null);
    const res = await fetch('/api/portfolios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) {
      const err = data.error || 'Failed to create client';
      setActionError(err);
      return err;
    }
    applyPortfolios(data.portfolios || [], data.portfolio?.id || null);
    return null;
  };

  const linkClientAccount = async (
    portfolioId: string,
    clientEmail: string,
    clientPassword?: string
  ): Promise<string | null> => {
    setActionError(null);
    const res = await fetch(`/api/portfolios/${portfolioId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientEmail, clientPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      const err = data.error || 'Failed to link client login';
      setActionError(err);
      return err;
    }
    applyPortfolios(data.portfolios || [], portfolioId);
    return null;
  };

  const removeClient = async (id: string) => {
    setActionError(null);
    const res = await fetch(`/api/portfolios/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      applyPortfolios(data.portfolios || []);
    }
  };

  const setCapitalForCurrency = async (currency: string, amount: number) => {
    if (!activeId) return;
    setActionError(null);
    const res = await fetch(`/api/portfolios/${activeId}/wallets`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currency, amount }),
    });
    if (res.ok) {
      const data = await res.json();
      applyPortfolios(data.portfolios || [], activeId);
    }
  };

  const removeCapitalCurrency = async (currency: string) => {
    await setCapitalForCurrency(currency, 0);
  };

  const setCurrency = async (currency: string) => {
    if (!activeId) return;
    const upper = currency.toUpperCase();
    setPortfolios((prev) =>
      prev.map((p) => (p.id === activeId ? { ...p, currency: upper } : p))
    );
    const res = await fetch(`/api/portfolios/${activeId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currency: upper }),
    });
    if (res.ok) {
      const data = await res.json();
      applyPortfolios(data.portfolios || [], activeId);
    }
  };

  const addStock = async (input: AddStockInput) => {
    if (!activeId) return;
    setActionError(null);
    const res = await fetch(`/api/portfolios/${activeId}/stocks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (res.ok) {
      const data = await res.json();
      applyPortfolios(data.portfolios || [], activeId);
    }
  };

  const updateStockTargets = async (
    symbol: string,
    buyTargetPrice: number | null,
    sellTargetPrice: number | null,
    rearm = false
  ) => {
    if (!activeId) return;
    setActionError(null);
    const res = await fetch(`/api/portfolios/${activeId}/stocks`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol, buyTargetPrice, sellTargetPrice, rearm }),
    });
    if (res.ok) {
      const data = await res.json();
      applyPortfolios(data.portfolios || [], activeId);
    }
  };

  const updateGlobalStockTargets = async (
    symbol: string,
    buyTargetPrice: number | null,
    sellTargetPrice: number | null,
    rearm = false
  ): Promise<{ updatedCount: number; error?: string }> => {
    setActionError(null);
    const res = await fetch('/api/portfolios/targets', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol, buyTargetPrice, sellTargetPrice, rearm }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { updatedCount: 0, error: data.error || 'Failed to update targets' };
    }
    applyPortfolios(data.portfolios || [], activeId);
    return { updatedCount: data.updatedCount || 0 };
  };

  const removeStock = async (symbol: string) => {
    if (!activeId) return;
    setActionError(null);
    const res = await fetch(
      `/api/portfolios/${activeId}/stocks?symbol=${encodeURIComponent(symbol)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      const data = await res.json();
      applyPortfolios(data.portfolios || [], activeId);
    }
  };

  return {
    user,
    refreshUser,
    login,
    register,
    logout,
    portfolios,
    alerts,
    activePortfolio,
    setActiveId,
    addClient,
    linkClientAccount,
    removeClient,
    setCapitalForCurrency,
    removeCapitalCurrency,
    setCurrency,
    addStock,
    updateStockTargets,
    updateGlobalStockTargets,
    removeStock,
    refreshPrices,
    checkAlertsNow,
    rates,
    isLoading,
    isRefreshing,
    isCheckingAlerts,
    lastUpdated,
    actionError,
  };
};
