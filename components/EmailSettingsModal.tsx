'use client';

import { useState, useEffect } from 'react';
import {
  FiMail,
  FiX,
  FiCheckCircle,
  FiSend,
  FiShield,
  FiTrash2,
  FiCopy,
  FiCheck,
  FiLink,
} from 'react-icons/fi';

interface EmailSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  managerEmail: string;
  onSaved?: () => void;
}

export default function EmailSettingsModal({
  isOpen,
  onClose,
  onSaved,
}: EmailSettingsModalProps) {
  const [brandName, setBrandName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [replyToEmail, setReplyToEmail] = useState('');
  const [resendApiKey, setResendApiKey] = useState('');
  const [hasCustomApiKey, setHasCustomApiKey] = useState(false);
  const [keyPreview, setKeyPreview] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMessage(null);
    setResendApiKey('');
    setLoading(true);
    fetch('/api/settings/email')
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) {
          setBrandName(data.brandName || '');
          setOrgSlug(data.orgSlug || '');
          setFromEmail(data.fromEmail || '');
          setReplyToEmail(data.replyToEmail || '');
          setHasCustomApiKey(Boolean(data.hasCustomApiKey));
          setKeyPreview(data.keyPreview || null);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const cleanSlugPreview = orgSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://portfolio-management-peach.vercel.app';
  const brandedLoginUrl = cleanSlugPreview ? `${origin}/?org=${cleanSlugPreview}` : '';

  const handleCopyUrl = () => {
    if (!brandedLoginUrl) return;
    navigator.clipboard?.writeText(brandedLoginUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSave = async (e: React.FormEvent, clearApiKey = false) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/settings/email', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName,
          orgSlug,
          fromEmail,
          replyToEmail,
          resendApiKey: clearApiKey ? '' : resendApiKey,
          clearApiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Failed to save settings' });
      } else {
        setOrgSlug(data.orgSlug || '');
        setHasCustomApiKey(Boolean(data.hasCustomApiKey));
        setKeyPreview(data.keyPreview || null);
        setResendApiKey('');
        setMessage({
          type: 'success',
          text: clearApiKey
            ? 'Custom Resend API key removed.'
            : 'Organization branding & email settings saved.',
        });
        onSaved?.();
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error while saving settings' });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    setMessage(null);
    try {
      const res = await fetch('/api/settings/email', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Test email failed' });
      } else {
        setMessage({
          type: 'success',
          text: `Test email sent to ${data.sentTo} from ${data.from} (Reply-To: ${data.replyTo}).`,
        });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error sending test email' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-400/15 text-cyan-300 flex items-center justify-center">
              <FiMail size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold">Organization Branding &amp; Email</h2>
              <p className="text-[11px] text-slate-300">
                Customize your dashboard name, branded login link &amp; alert email settings
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg"
            aria-label="Close"
          >
            <FiX size={18} />
          </button>
        </div>

        <form onSubmit={(e) => handleSave(e, false)} className="p-6 space-y-4 overflow-y-auto">
          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading settings...</div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Organization / Brand Name
                </label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Acme Wealth Partners"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Displays as{' '}
                  <strong className="text-slate-600">
                    {brandName.trim()
                      ? `${brandName.trim()} / Portfolio Management System`
                      : 'Portfolio Management System'}
                  </strong>{' '}
                  for you and your clients.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Branded Login URL Slug <span className="font-normal normal-case">(Optional)</span>
                </label>
                <div className="relative">
                  <FiLink
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={14}
                  />
                  <input
                    type="text"
                    value={orgSlug}
                    onChange={(e) => setOrgSlug(e.target.value)}
                    placeholder="e.g. acme-wealth"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
                  />
                </div>
                {brandedLoginUrl && (
                  <div className="mt-1.5 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                    <span className="text-slate-600 truncate font-mono">{brandedLoginUrl}</span>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-semibold shrink-0"
                    >
                      {copied ? (
                        <>
                          <FiCheck size={11} className="text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <FiCopy size={11} /> Copy
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Verified Sender Email (From)
                </label>
                <input
                  type="email"
                  value={fromEmail}
                  onChange={(e) => setFromEmail(e.target.value)}
                  placeholder="e.g. support@yourdomain.com"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Must be a verified domain on your Resend account.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Reply-To Email <span className="font-normal normal-case">(Optional)</span>
                </label>
                <input
                  type="email"
                  value={replyToEmail}
                  onChange={(e) => setReplyToEmail(e.target.value)}
                  placeholder="e.g. desk@yourdomain.com"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Where client replies are routed. Defaults to your Sender Email if left blank.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Custom Resend API Key <span className="font-normal normal-case">(Optional)</span>
                  </label>
                  {hasCustomApiKey && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      <FiShield size={10} /> Saved: {keyPreview}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={resendApiKey}
                    onChange={(e) => setResendApiKey(e.target.value)}
                    placeholder={
                      hasCustomApiKey
                        ? 'Enter new re_... key to replace saved key'
                        : 're_xxxxxxxxxxxxxxxxxxxx'
                    }
                    className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
                  />
                  {hasCustomApiKey && (
                    <button
                      type="button"
                      onClick={(e) => handleSave(e, true)}
                      disabled={saving}
                      title="Remove custom API key"
                      className="px-2.5 py-2 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 transition-colors"
                    >
                      <FiTrash2 size={15} />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Encrypted at rest. Required when using a domain verified on your own Resend account.
                </p>
              </div>

              {message && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 ${
                    message.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border border-rose-200 text-rose-700'
                  }`}
                >
                  {message.type === 'success' && (
                    <FiCheckCircle className="shrink-0 mt-0.5" size={14} />
                  )}
                  <span>{message.text}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleSendTest}
                  disabled={testing || saving}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-800 rounded-lg transition-colors"
                >
                  <FiSend size={13} />
                  {testing ? 'Sending...' : 'Send Test Email'}
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 sm:flex-none px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 sm:flex-none px-5 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-lg transition-colors"
                  >
                    {saving ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
