'use client';

import { useState, useEffect } from 'react';
import { usePortfolio } from '../lib/store';
import {
  SUPPORTED_CURRENCIES,
  convertCurrency,
  formatMoney,
  getCurrencySymbol,
} from '../lib/currencies';
import AuthScreen from './AuthScreen';
import CapitalManager from './CapitalManager';
import AddStockForm from './AddStockForm';
import StockList from './StockList';
import ClientSelector from './ClientSelector';
import EmailSettingsModal from './EmailSettingsModal';
import GlobalTargetsModal from './GlobalTargetsModal';
import {
  FiDollarSign,
  FiBarChart2,
  FiPieChart,
  FiRefreshCcw,
  FiUsers,
  FiGlobe,
  FiTrendingUp,
  FiTrendingDown,
  FiBriefcase,
  FiLogOut,
  FiBell,
  FiMail,
  FiTarget,
} from 'react-icons/fi';

const FX_TICKER_CODES = ['USD', 'NGN', 'GBP', 'EUR', 'CAD', 'AUD', 'CHF', 'JPY', 'ZAR', 'GHS', 'KES'];

export default function PortfolioDashboard() {
  const {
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
  } = usePortfolio();

  const [fxMode, setFxMode] = useState<'active' | 'usd'>('active');
  const [isEmailSettingsOpen, setIsEmailSettingsOpen] = useState(false);
  const [isGlobalTargetsOpen, setIsGlobalTargetsOpen] = useState(false);

  const displayBrandName =
    activePortfolio?.managerBrandName ||
    user?.brandName ||
    process.env.NEXT_PUBLIC_DEFAULT_BRAND ||
    '';
  const pageTitle = displayBrandName
    ? `${displayBrandName} — Portfolio Management System`
    : 'Portfolio Management System';

  useEffect(() => {
    if (user) {
      document.title = pageTitle;
    }
  }, [user, pageTitle]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onLogin={login} onRegister={register} />;
  }

  const isManager = user.role === 'manager';
  const activeCurrency = activePortfolio?.currency || 'USD';

  // Aggregate AUM across all visible portfolios (normalized to USD)
  const totalCapitalUSD = portfolios.reduce((totalAcc, p) => {
    const pCapitalUSD = Object.entries(p.capitalByCurrency || {}).reduce(
      (sum, [curr, amt]) => sum + convertCurrency(amt, curr, 'USD', rates),
      0
    );
    return totalAcc + pCapitalUSD;
  }, 0);

  const totalPLUSD = portfolios.reduce((totalAcc, p) => {
    const pPLUSD = p.stocks.reduce((acc, s) => {
      const nativePL = s.shares * (s.currentPrice - s.purchasePrice);
      return acc + convertCurrency(nativePL, s.currency || 'USD', 'USD', rates);
    }, 0);
    return totalAcc + pPLUSD;
  }, 0);

  // Active portfolio stats (converted from each stock/wallet's native currency -> activeCurrency)
  const activeMarketValue = activePortfolio
    ? activePortfolio.stocks.reduce((acc, stock) => {
        const nativeVal = stock.shares * stock.currentPrice;
        return acc + convertCurrency(nativeVal, stock.currency || 'USD', activeCurrency, rates);
      }, 0)
    : 0;

  const activeCost = activePortfolio
    ? activePortfolio.stocks.reduce((acc, stock) => {
        const nativeCost = stock.shares * stock.purchasePrice;
        return acc + convertCurrency(nativeCost, stock.currency || 'USD', activeCurrency, rates);
      }, 0)
    : 0;

  const activePL = activeMarketValue - activeCost;
  const plPercent = activeCost > 0 ? (activePL / activeCost) * 100 : 0;

  const activeCapital = activePortfolio
    ? Object.entries(activePortfolio.capitalByCurrency || {}).reduce(
        (sum, [curr, amt]) => sum + convertCurrency(amt, curr, activeCurrency, rates),
        0
      )
    : 0;

  const netBalance = activeCapital + activePL;

  // Currency allocation breakdown for active portfolio holdings
  const exposureByCurrency: Record<string, { native: number; display: number }> = {};
  if (activePortfolio) {
    for (const stock of activePortfolio.stocks) {
      const curr = stock.currency || 'USD';
      const nativeVal = stock.shares * stock.currentPrice;
      const displayVal = convertCurrency(nativeVal, curr, activeCurrency, rates);
      if (!exposureByCurrency[curr]) {
        exposureByCurrency[curr] = { native: 0, display: 0 };
      }
      exposureByCurrency[curr].native += nativeVal;
      exposureByCurrency[curr].display += displayVal;
    }
  }
  const exposureEntries = Object.entries(exposureByCurrency).sort(
    (a, b) => b[1].display - a[1].display
  );

  // Count how many managed clients hold each stock symbol
  const holderCountBySymbol: Record<string, number> = {};
  for (const p of portfolios) {
    for (const s of p.stocks) {
      const sym = s.symbol.toUpperCase();
      holderCountBySymbol[sym] = (holderCountBySymbol[sym] || 0) + 1;
    }
  }

  // Build prominent FX rate pairs
  const fxPairs =
    fxMode === 'active' && activeCurrency !== 'USD'
      ? FX_TICKER_CODES.filter((c) => c !== activeCurrency).map((code) => ({
          label: `1 ${code}`,
          value: convertCurrency(1, code, activeCurrency, rates),
          targetCurr: activeCurrency,
        }))
      : FX_TICKER_CODES.filter((c) => c !== 'USD').map((code) => ({
          label: `1 USD`,
          value: rates[code] || 1,
          targetCurr: code,
        }));

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm">
              <FiBriefcase size={18} />
            </div>
            <div className="min-w-0">
              {displayBrandName ? (
                <>
                  <h1 className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight truncate">
                    {displayBrandName}
                  </h1>
                  <p className="text-[11px] font-semibold text-slate-500 leading-tight truncate">
                    Portfolio Management System
                  </p>
                </>
              ) : (
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight truncate">
                  Portfolio Management System
                </h1>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Total AUM Pill (Managers) */}
            {isManager && (
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total AUM
                </span>
                <span className="text-sm font-bold text-slate-800">
                  {formatMoney(totalCapitalUSD + totalPLUSD, 'USD', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0,
                  })}
                </span>
              </div>
            )}

            {/* Display Currency Selector */}
            {activePortfolio && (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                <FiGlobe size={13} className="text-slate-400" />
                <select
                  value={activeCurrency}
                  onChange={(e) => setCurrency(e.target.value)}
                  aria-label="Display Currency"
                  className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                >
                  {SUPPORTED_CURRENCIES.map((curr) => (
                    <option key={curr.code} value={curr.code}>
                      {curr.code} ({curr.symbol})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Refresh Button */}
            <button
              onClick={refreshPrices}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-lg transition-colors text-xs font-semibold shadow-sm"
            >
              <FiRefreshCcw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>

            {/* Manager All-Client Targets & Email Settings Buttons */}
            {isManager && (
              <>
                <button
                  type="button"
                  onClick={() => setIsGlobalTargetsOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/70 rounded-lg transition-colors text-xs font-semibold"
                  title="Set stock target prices across all managed clients"
                >
                  <FiTarget size={13} />
                  <span className="hidden lg:inline">All-Client Targets</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEmailSettingsOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/70 rounded-lg transition-colors text-xs font-semibold"
                  title="Organization Branding & Email Settings"
                >
                  <FiMail size={13} />
                  <span className="hidden md:inline">Org &amp; Email</span>
                </button>
              </>
            )}

            {/* Signed-in User & Sign Out */}
            <div className="flex items-center gap-2 pl-2 ml-0.5 border-l border-slate-200">
              <div className="hidden xl:flex flex-col items-end leading-tight max-w-[170px]">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-800 truncate">{user.name}</span>
                  <span
                    className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0 ${
                      isManager
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {user.role}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 truncate max-w-full">
                  {user.email}
                </span>
              </div>

              <button
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors text-xs font-semibold"
                title={`${user.name} (${user.email}) — Sign out`}
              >
                <FiLogOut size={13} />
                <span className="hidden md:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Prominent Auto-Scrolling Live Exchange Rates Ticker */}
      <div className="bg-gradient-to-r from-indigo-950 via-blue-900 to-indigo-950 text-white border-b-2 border-cyan-400/50 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex items-center gap-2.5 shrink-0 z-10">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Live FX Rates
              </span>
              {activeCurrency !== 'USD' && (
                <div className="inline-flex rounded-lg bg-indigo-950/80 border border-blue-400/30 p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setFxMode('active')}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      fxMode === 'active'
                        ? 'bg-cyan-400 text-slate-950 shadow-sm'
                        : 'text-blue-200 hover:text-white'
                    }`}
                  >
                    in {activeCurrency}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFxMode('usd')}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      fxMode === 'usd'
                        ? 'bg-cyan-400 text-slate-950 shadow-sm'
                        : 'text-blue-200 hover:text-white'
                    }`}
                  >
                    1 USD
                  </button>
                </div>
              )}
              {lastUpdated && (
                <span className="text-[10px] text-cyan-200/80 font-medium hidden lg:inline">
                  {new Date(lastUpdated).toLocaleTimeString()}
                </span>
              )}
            </div>

            <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]">
              <div className="fx-marquee-track gap-2.5 pr-2.5">
                {[...fxPairs, ...fxPairs].map((pair, idx) => (
                  <div
                    key={`${pair.label}-${pair.targetCurr}-${idx}`}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-cyan-300/30 text-xs font-mono shrink-0 transition-colors"
                  >
                    <span className="font-bold text-amber-300">{pair.label}</span>
                    <span className="text-cyan-300/80">=</span>
                    <span className="font-extrabold text-white">
                      {getCurrencySymbol(pair.targetCurr)}
                      {pair.value >= 100
                        ? pair.value.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })
                        : pair.value.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <ClientSelector
          role={user.role}
          portfolios={portfolios}
          activeId={activePortfolio?.id || null}
          onSelect={setActiveId}
          onAdd={addClient}
          onLinkClient={linkClientAccount}
          onRemove={removeClient}
        />

        {!activePortfolio ? (
          <div className="bg-white border border-slate-200 p-12 rounded-2xl text-center shadow-sm">
            <FiUsers className="mx-auto text-slate-300 mb-3" size={52} />
            {isManager ? (
              <>
                <h3 className="text-lg font-bold text-slate-900">Create Your First Client</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Click <strong>+ New Client</strong> above to create a client portfolio and
                  optionally assign them a client login.
                </p>
              </>
            ) : (
              <>
                <h3 className="text-lg font-bold text-slate-900">No Portfolio Assigned Yet</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Ask your portfolio manager to link your email (<strong>{user.email}</strong>) to
                  your portfolio.
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            {/* 4-Column KPI Summary Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200/80">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Net Balance
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <FiDollarSign size={16} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 truncate">
                  {formatMoney(netBalance, activeCurrency)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Cash + Unrealized P/L ({activeCurrency})
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200/80">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Cash Capital
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                    <FiPieChart size={16} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 truncate">
                  {formatMoney(activeCapital, activeCurrency)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Across {Object.keys(activePortfolio.capitalByCurrency || {}).length || 0} wallet
                  {Object.keys(activePortfolio.capitalByCurrency || {}).length === 1 ? '' : 's'}
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200/80">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Holdings Value
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                    <FiBarChart2 size={16} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 truncate">
                  {formatMoney(activeMarketValue, activeCurrency)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {activePortfolio.stocks.length} position
                  {activePortfolio.stocks.length === 1 ? '' : 's'} in {exposureEntries.length || 0}{' '}
                  currenc{exposureEntries.length === 1 ? 'y' : 'ies'}
                </div>
              </div>

              <div
                className={`p-5 rounded-xl shadow-sm border ${
                  activePL >= 0
                    ? 'bg-emerald-50/40 border-emerald-200/70'
                    : 'bg-rose-50/40 border-rose-200/70'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Total P/L
                  </span>
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      activePL >= 0
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {activePL >= 0 ? <FiTrendingUp size={16} /> : <FiTrendingDown size={16} />}
                  </div>
                </div>
                <div
                  className={`text-2xl font-extrabold truncate ${
                    activePL >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {activePL >= 0 ? '+' : ''}
                  {formatMoney(activePL, activeCurrency)}
                </div>
                <div
                  className={`text-xs font-bold mt-1 ${
                    activePL >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {plPercent >= 0 ? '+' : ''}
                  {plPercent.toFixed(2)}% return on cost
                </div>
              </div>
            </div>

            {/* Clean Two-Column Main Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Primary Column: Add Position (Manager only) + Holdings Table */}
              <div className="lg:col-span-8 space-y-6">
                {isManager && (
                  <AddStockForm onAdd={addStock} defaultCurrency={activeCurrency} />
                )}
                <StockList
                  stocks={activePortfolio.stocks}
                  onRemove={removeStock}
                  onUpdateTargets={updateStockTargets}
                  onUpdateGlobalTargets={updateGlobalStockTargets}
                  holderCountBySymbol={holderCountBySymbol}
                  displayCurrency={activeCurrency}
                  rates={rates}
                  readOnly={!isManager}
                />
              </div>

              {/* Right Sidebar: Cash Wallets + Currency Allocation */}
              <div className="lg:col-span-4 space-y-6">
                <CapitalManager
                  capitalByCurrency={activePortfolio.capitalByCurrency || {}}
                  onUpdateCurrencyCapital={setCapitalForCurrency}
                  onRemoveCurrencyCapital={removeCapitalCurrency}
                  displayCurrency={activeCurrency}
                  rates={rates}
                  readOnly={!isManager}
                />

                {/* Currency Allocation Card */}
                <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200/80">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                      <FiGlobe size={15} />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Currency Allocation</h2>
                      <p className="text-xs text-slate-500">
                        Holdings exposure by trading currency
                      </p>
                    </div>
                  </div>

                  {exposureEntries.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">
                      No stock positions yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {exposureEntries.map(([curr, vals]) => {
                        const pct =
                          activeMarketValue > 0 ? (vals.display / activeMarketValue) * 100 : 0;
                        return (
                          <div key={curr}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-800">{curr}</span>
                                <span className="text-slate-400">
                                  ({formatMoney(vals.native, curr)})
                                </span>
                              </div>
                              <span className="font-bold text-slate-700">{pct.toFixed(1)}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-600 rounded-full transition-all"
                                style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Price Alerts History Card */}
                <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200/80">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                        <FiBell size={15} />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-slate-900">Price Alerts</h2>
                        <p className="text-xs text-slate-500">
                          Triggered Buy/Sell email notifications
                        </p>
                      </div>
                    </div>
                    {isManager && (
                      <button
                        type="button"
                        onClick={checkAlertsNow}
                        disabled={isCheckingAlerts}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 transition-colors"
                      >
                        {isCheckingAlerts ? 'Checking...' : 'Check Now'}
                      </button>
                    )}
                  </div>

                  {alerts.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">
                      No target price alerts triggered yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {alerts.slice(0, 10).map((alert) => {
                        const isBuy = alert.alertType === 'BUY';
                        return (
                          <div
                            key={alert.id}
                            className={`p-3 rounded-lg border text-xs ${
                              isBuy
                                ? 'bg-emerald-50/50 border-emerald-200/70'
                                : 'bg-amber-50/50 border-amber-200/70'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded text-white ${
                                    isBuy ? 'bg-emerald-600' : 'bg-amber-600'
                                  }`}
                                >
                                  {isBuy ? 'BUY' : 'SELL'}
                                </span>
                                <span className="font-bold text-slate-900">{alert.symbol}</span>
                              </div>
                              <span className="text-[10px] text-slate-400">
                                {new Date(alert.triggeredAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-slate-600 mt-1">
                              <strong>{alert.clientName}</strong> · Live{' '}
                              <strong>{formatMoney(alert.triggeredPrice, alert.currency)}</strong>{' '}
                              (Target {isBuy ? '≤' : '≥'}{' '}
                              {formatMoney(alert.targetPrice, alert.currency)})
                            </p>
                            <div className="text-[10px] text-slate-400 mt-1 truncate">
                              {alert.emailSent
                                ? `Emailed: ${alert.notifiedEmails.join(', ')}`
                                : 'Logged (email pending RESEND_API_KEY)'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {isManager && (
        <>
          <GlobalTargetsModal
            isOpen={isGlobalTargetsOpen}
            onClose={() => setIsGlobalTargetsOpen(false)}
            portfolios={portfolios}
            onApplyGlobalTargets={updateGlobalStockTargets}
          />
          <EmailSettingsModal
            isOpen={isEmailSettingsOpen}
            onClose={() => setIsEmailSettingsOpen(false)}
            managerEmail={user.email}
            onSaved={refreshUser}
          />
        </>
      )}
    </div>
  );
}
