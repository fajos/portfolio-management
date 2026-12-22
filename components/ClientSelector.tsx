'use client';

import { useState } from 'react';
import { Portfolio, UserRole } from '../lib/types';
import { CreateClientInput } from '../lib/store';
import { FiPlus, FiUser, FiTrash2, FiX, FiKey, FiCheck } from 'react-icons/fi';

interface ClientSelectorProps {
  role: UserRole;
  portfolios: Portfolio[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onAdd: (input: CreateClientInput) => Promise<string | null>;
  onLinkClient: (
    portfolioId: string,
    email: string,
    password?: string
  ) => Promise<string | null>;
  onRemove: (id: string) => void;
}

export default function ClientSelector({
  role,
  portfolios,
  activeId,
  onSelect,
  onAdd,
  onLinkClient,
  onRemove,
}: ClientSelectorProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [isLinking, setIsLinking] = useState(false);
  const [linkEmail, setLinkEmail] = useState('');
  const [linkPassword, setLinkPassword] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkSuccess, setLinkSuccess] = useState(false);

  const activePortfolio = portfolios.find((p) => p.id === activeId) || null;

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newName.trim()) return;

    const err = await onAdd({
      clientName: newName.trim(),
      clientEmail: newEmail.trim() || undefined,
      clientPassword: newPassword || undefined,
    });
    if (err) {
      setFormError(err);
    } else {
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setIsAdding(false);
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePortfolio) return;
    setLinkError(null);
    setLinkSuccess(false);

    const err = await onLinkClient(activePortfolio.id, linkEmail.trim(), linkPassword || undefined);
    if (err) {
      setLinkError(err);
    } else {
      setLinkSuccess(true);
      setLinkPassword('');
      setTimeout(() => {
        setIsLinking(false);
        setLinkSuccess(false);
      }, 900);
    }
  };

  // Client view: clean portfolio switcher (read-only)
  if (role === 'client') {
    return (
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm px-4 py-3 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 mr-1">
              My Portfolios ({portfolios.length})
            </span>
            {portfolios.map((p) => {
              const isActive = activeId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => onSelect(p.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${
                    isActive
                      ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <FiUser size={13} className={isActive ? 'text-emerald-300' : 'text-slate-400'} />
                  <span>{p.clientName}</span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      isActive ? 'bg-white/15 text-emerald-200' : 'bg-slate-200/70 text-slate-500'
                    }`}
                  >
                    {p.currency}
                  </span>
                </button>
              );
            })}
          </div>
          {activePortfolio?.managerName && (
            <span className="text-xs text-slate-500">
              Managed by <strong className="text-slate-800">{activePortfolio.managerName}</strong>
            </span>
          )}
        </div>
      </div>
    );
  }

  // Manager view
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm px-4 py-3 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">
            Managed Clients ({portfolios.length})
          </span>

          {portfolios.length === 0 && !isAdding && (
            <span className="text-xs text-slate-400 italic">No clients yet</span>
          )}

          {portfolios.map((p) => {
            const isActive = activeId === p.id;
            return (
              <div
                key={p.id}
                onClick={() => {
                  onSelect(p.id);
                  setIsLinking(false);
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border transition-all cursor-pointer group ${
                  isActive
                    ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FiUser size={13} className={isActive ? 'text-blue-300' : 'text-slate-400'} />
                <span>{p.clientName}</span>
                {p.clientEmail && (
                  <span
                    title={`Client login linked: ${p.clientEmail}`}
                    className={`inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      isActive
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <FiKey size={10} />
                  </span>
                )}
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    isActive ? 'bg-white/15 text-blue-200' : 'bg-slate-200/70 text-slate-500'
                  }`}
                >
                  {p.currency}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Remove ${p.clientName} and all their positions?`)) {
                      onRemove(p.id);
                    }
                  }}
                  className={`ml-0.5 p-0.5 rounded transition-opacity ${
                    isActive
                      ? 'text-slate-300 hover:text-red-300 opacity-70 hover:opacity-100'
                      : 'text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100'
                  }`}
                  title={`Remove ${p.clientName}`}
                >
                  <FiTrash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {activePortfolio && (
            <button
              type="button"
              onClick={() => {
                setIsLinking((prev) => !prev);
                setIsAdding(false);
                setLinkEmail(activePortfolio.clientEmail || '');
                setLinkPassword('');
                setLinkError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/70 transition-colors"
            >
              <FiKey size={13} />
              {activePortfolio.clientEmail ? 'Client Login Linked' : 'Assign Client Login'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsAdding((prev) => !prev);
              setIsLinking(false);
              setFormError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/70 transition-colors"
          >
            <FiPlus size={14} /> New Client
          </button>
        </div>
      </div>

      {/* Create New Client Form */}
      {isAdding && (
        <form
          onSubmit={handleAddSubmit}
          className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
        >
          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Client Name *
            </label>
            <input
              autoFocus
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Amina Bello"
              className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
              required
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Client Login Email (Optional)
            </label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="client@example.com"
              className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Temp Password (if new email)
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 6 chars"
              className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
            />
          </div>
          <div className="md:col-span-2 flex gap-1.5">
            <button
              type="submit"
              className="flex-1 px-3 py-1.5 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="p-1.5 text-slate-400 hover:text-slate-600"
            >
              <FiX size={16} />
            </button>
          </div>
          {formError && (
            <div className="md:col-span-12 text-xs text-rose-600 font-medium">{formError}</div>
          )}
        </form>
      )}

      {/* Assign / Link Client Login Form */}
      {isLinking && activePortfolio && (
        <form
          onSubmit={handleLinkSubmit}
          className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
        >
          <div className="md:col-span-12 text-xs text-slate-600">
            Grant <strong>{activePortfolio.clientName}</strong> read-only login access to this
            portfolio. Enter an existing client email, or enter a new email + temporary password to
            create their login.
          </div>
          <div className="md:col-span-5">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Client Email (leave blank to unlink)
            </label>
            <input
              type="email"
              value={linkEmail}
              onChange={(e) => setLinkEmail(e.target.value)}
              placeholder="client@example.com"
              className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-slate-900"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Temporary Password (if new account)
            </label>
            <input
              type="password"
              value={linkPassword}
              onChange={(e) => setLinkPassword(e.target.value)}
              placeholder="Min 6 chars"
              className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-slate-900"
            />
          </div>
          <div className="md:col-span-3 flex gap-1.5">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
            >
              {linkSuccess ? (
                <>
                  <FiCheck size={14} /> Saved
                </>
              ) : (
                'Save Access'
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsLinking(false)}
              className="p-1.5 text-slate-400 hover:text-slate-600"
            >
              <FiX size={16} />
            </button>
          </div>
          {linkError && (
            <div className="md:col-span-12 text-xs text-rose-600 font-medium">{linkError}</div>
          )}
        </form>
      )}
    </div>
  );
}
