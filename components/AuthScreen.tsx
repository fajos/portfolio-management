'use client';

import { useState, useEffect } from 'react';
import { UserRole } from '../lib/types';
import { FiBriefcase, FiLock, FiMail, FiUser, FiShield, FiTrendingUp } from 'react-icons/fi';

interface AuthScreenProps {
  onLogin: (email: string, password: string) => Promise<string | null>;
  onRegister: (
    name: string,
    email: string,
    password: string,
    role: UserRole
  ) => Promise<string | null>;
}

export default function AuthScreen({ onLogin, onRegister }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('manager');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [brandName, setBrandName] = useState<string>(
    process.env.NEXT_PUBLIC_DEFAULT_BRAND || ''
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orgSlug = params.get('org')?.trim();
    if (!orgSlug) return;
    fetch(`/api/brand?org=${encodeURIComponent(orgSlug)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.brandName) {
          setBrandName(data.brandName);
        }
      })
      .catch(() => {});
  }, []);

  const pageTitle = brandName
    ? `${brandName} — Portfolio Management System`
    : 'Portfolio Management System';

  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const err =
        mode === 'login'
          ? await onLogin(email, password)
          : await onRegister(name, email, password, role);
      if (err) setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-cyan-400/15 border border-cyan-400/30 text-cyan-300 flex items-center justify-center mx-auto mb-3 shadow-lg">
            <FiBriefcase size={24} />
          </div>
          {brandName ? (
            <>
              <h1 className="text-2xl font-extrabold text-white tracking-tight">{brandName}</h1>
              <p className="text-sm font-semibold text-cyan-300 mt-0.5">
                Portfolio Management System
              </p>
            </>
          ) : (
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Portfolio Management System
            </h1>
          )}
          <p className="text-xs text-blue-200/80 mt-1.5">
            Multi-Currency Wealth Platform · NGX, US, UK &amp; Global Live Markets
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden">
          {/* Tabs */}
          <div className="grid grid-cols-2 bg-slate-50 border-b border-slate-200 p-1.5 gap-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-colors ${
                mode === 'login'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-colors ${
                mode === 'register'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Account Role
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('manager')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        role === 'manager'
                          ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-500/20'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <FiShield className="text-blue-600" size={14} />
                        Manager
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Manage multiple clients &amp; positions
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('client')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        role === 'client'
                          ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <FiTrendingUp className="text-emerald-600" size={14} />
                        Client
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        View your assigned live portfolio
                      </p>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <FiUser
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      size={15}
                    />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Chidi Okonkwo"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-slate-900"
                      required
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Email Address
              </label>
              <div className="relative">
                <FiMail
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={15}
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-slate-900"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Password
              </label>
              <div className="relative">
                <FiLock
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={15}
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  minLength={6}
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-slate-900"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors shadow-sm"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In to Dashboard'
                : `Create ${role === 'manager' ? 'Manager' : 'Client'} Account`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
