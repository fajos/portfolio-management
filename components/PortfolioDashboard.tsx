'use client';

import { usePortfolio } from '../lib/store';
import CapitalManager from './CapitalManager';
import AddStockForm from './AddStockForm';
import StockList from './StockList';
import ClientSelector from './ClientSelector';
import CurrencySelector from './CurrencySelector';
import { FiDollarSign, FiBarChart2, FiPieChart, FiRefreshCcw, FiUsers } from 'react-icons/fi';

const currencySymbols: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  CAD: 'CA$',
  AUD: 'AU$',
  CHF: 'Fr.',
  NGN: '₦',
};

export default function PortfolioDashboard() {
  const {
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
    isLoading
  } = usePortfolio();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  const activeCurrency = activePortfolio?.currency || 'USD';
  const activeRate = rates[activeCurrency] || 1;
  const activeSymbol = currencySymbols[activeCurrency] || activeCurrency;

  // Aggregate stats across all portfolios (in USD)
  const totalMarketValueUSD = portfolios.reduce((totalAcc, p) => {
    return totalAcc + p.stocks.reduce((acc, stock) => acc + stock.shares * stock.currentPrice, 0);
  }, 0);

  const totalCapitalUSD = portfolios.reduce((acc, p) => acc + p.capital, 0);

  const totalPLUSD = portfolios.reduce((totalAcc, p) => {
    const marketVal = p.stocks.reduce((acc, s) => acc + s.shares * s.currentPrice, 0);
    const costVal = p.stocks.reduce((acc, s) => acc + s.shares * s.purchasePrice, 0);
    return totalAcc + (marketVal - costVal);
  }, 0);

  // Active portfolio stats (Converted)
  const activeMarketValueUSD = activePortfolio
    ? activePortfolio.stocks.reduce((acc, stock) => acc + stock.shares * stock.currentPrice, 0)
    : 0;

  const activeCostUSD = activePortfolio
    ? activePortfolio.stocks.reduce((acc, stock) => acc + stock.shares * stock.purchasePrice, 0)
    : 0;

  const activePLUSD = activeMarketValueUSD - activeCostUSD;
  const plPercent = activeCostUSD > 0 ? (activePLUSD / activeCostUSD) * 100 : 0;

  const activeMarketValueConv = activeMarketValueUSD * activeRate;
  const activePLConv = activePLUSD * activeRate;
  const activeCapitalConv = (activePortfolio?.capital || 0) * activeRate;
  const netBalanceConv = activeCapitalConv + activePLConv;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900">Portfolio Manager</h1>
          <p className="text-gray-500">Global investment tracking</p>
        </div>
        <div className="flex gap-2">
          <div className="hidden sm:flex flex-col items-end mr-4">
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">Total Managed (USD)</span>
            <span className="text-sm font-bold text-gray-700">${(totalCapitalUSD + totalPLUSD).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
          </div>
          <button
            onClick={refreshPrices}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md transition-colors"
          >
            <FiRefreshCcw />
            Refresh Prices
          </button>
        </div>
      </div>

      <ClientSelector
        portfolios={portfolios}
        activeId={activePortfolio?.id || null}
        onSelect={setActiveId}
        onAdd={addClient}
        onRemove={removeClient}
      />

      {!activePortfolio ? (
        <div className="bg-blue-50 border border-blue-100 p-12 rounded-2xl text-center">
          <FiUsers className="mx-auto text-blue-200 mb-4" size={64} />
          <h3 className="text-xl font-bold text-blue-900">Select or Create a Client</h3>
          <p className="text-blue-600">You need an active client to start managing stocks.</p>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-50 rounded-lg text-blue-600">
                  <FiDollarSign size={24} />
                </div>
                <div>
                  <p className="text-sm text-gray-500 uppercase font-semibold">Net Balance</p>
                  <h3 className="text-2xl font-bold text-gray-900">
                    {activeSymbol}{netBalanceConv.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </h3>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-purple-50 rounded-lg text-purple-600">
                  <FiPieChart size={24} />
                </div>
                <div>
                  <p className="text-sm text-gray-500 uppercase font-semibold">Client Capital</p>
                  <h3 className="text-2xl font-bold text-gray-900">
                    {activeSymbol}{activeCapitalConv.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </h3>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-orange-50 rounded-lg text-orange-600">
                  <FiBarChart2 size={24} />
                </div>
                <div>
                  <p className="text-sm text-gray-500 uppercase font-semibold">Market Value</p>
                  <h3 className="text-2xl font-bold text-gray-900">
                    {activeSymbol}{activeMarketValueConv.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </h3>
                </div>
              </div>
            </div>

            <div className={`bg-white p-6 rounded-xl shadow-sm border border-gray-100 ${activePLUSD >= 0 ? 'bg-green-50/30' : 'bg-red-50/30'}`}>
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-lg ${activePLUSD >= 0 ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                  <FiRefreshCcw size={24} className={activePLUSD >= 0 ? '' : 'rotate-180'} />
                </div>
                <div>
                  <p className="text-sm text-gray-500 uppercase font-semibold">Client P/L</p>
                  <h3 className={`text-2xl font-bold ${activePLUSD >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {activePLUSD >= 0 ? '+' : ''}{activeSymbol}{activePLConv.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    <span className="text-sm ml-2">({plPercent.toFixed(2)}%)</span>
                  </h3>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <AddStockForm onAdd={addStock} currency={activeCurrency} rate={activeRate} />
              <StockList stocks={activePortfolio.stocks} onRemove={removeStock} currency={activeCurrency} rate={activeRate} />
            </div>
            <div className="space-y-6">
              <CapitalManager
                currentCapitalUSD={activePortfolio.capital}
                onUpdateUSD={setCapital}
                currency={activeCurrency}
                rate={activeRate}
              />
              <CurrencySelector currentCurrency={activeCurrency} onUpdate={setCurrency} />
              <div className="bg-blue-600 p-6 rounded-xl text-white shadow-lg">
                <h3 className="text-lg font-bold mb-2">Exchange Rates</h3>
                <p className="text-blue-100 text-xs mb-2">Current USD base rates:</p>
                <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                  {Object.entries(rates).map(([code, rate]) => (
                    <div key={code} className="flex justify-between border-b border-blue-500 pb-1">
                      <span>{code}</span>
                      <span>{rate.toFixed(4)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
