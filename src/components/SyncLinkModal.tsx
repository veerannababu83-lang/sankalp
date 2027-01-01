import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  Link2,
  Lock,
  Sparkles,
  Unlink,
  X,
} from 'lucide-react';
import {
  buildSyncUrl,
  generateSyncSecret,
  isValidSyncSecretInput,
  normalizeSyncSecret,
} from '../utils/syncKey';

interface SyncLinkModalProps {
  open: boolean;
  activeSecret: string | null;
  syncStatus: 'idle' | 'connecting' | 'connected' | 'error';
  syncError: string | null;
  onClose: () => void;
  onConnectSecret: (secret: string) => Promise<void>;
  onDisconnect: () => void;
  onConnectGoogle?: () => Promise<void>;
  connectingGoogle?: boolean;
}

const FIREBASE_PROVIDERS_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0958563305/authentication/providers';

export function SyncLinkModal({
  open,
  activeSecret,
  syncStatus,
  syncError,
  onClose,
  onConnectSecret,
  onDisconnect,
  onConnectGoogle,
  connectingGoogle,
}: SyncLinkModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [showActiveSecret, setShowActiveSecret] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://sankalp9090.vercel.app';
  const activeUrl = activeSecret ? buildSyncUrl(origin, activeSecret) : '';

  const copyText = async (value: string, kind: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setLocalError('Could not copy automatically. Please select and copy manually.');
    }
  };

  const handleSubmitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const clean = normalizeSyncSecret(codeInput);
    if (!isValidSyncSecretInput(clean)) {
      setLocalError('Please enter a passcode with at least 5 characters.');
      return;
    }
    setBusy(true);
    try {
      await onConnectSecret(clean);
      setCodeInput('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not turn on auto-sync.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateRandom = async () => {
    setLocalError(null);
    setBusy(true);
    try {
      const secret = generateSyncSecret(24);
      await onConnectSecret(secret);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not create sync code.');
    } finally {
      setBusy(false);
    }
  };

  const isAnonDisabledError = Boolean(
    (syncError || localError || '').toLowerCase().includes('anonymous') ||
      (syncError || localError || '').toLowerCase().includes('operation-not-allowed')
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-link-modal-title"
    >
      <div className="bg-white rounded-2xl border border-[#DCE6E3] shadow-xl max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6ECEF] bg-gradient-to-r from-[#E6FAF3] via-[#F0FDFA] to-[#EEF2FF] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-[#0F5E56]" aria-hidden="true" />
            <div>
              <h2
                id="sync-link-modal-title"
                className="font-display text-lg font-semibold text-[#16202A]"
              >
                Auto-Sync Across Devices
              </h2>
              <p className="text-xs text-[#4B5B6B]">
                Enter one personal code once per device — no Google login, no copying links
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sync dialog"
            className="p-1.5 rounded-lg text-[#4B5B6B] hover:bg-black/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {activeSecret ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#065F46]">
                    {syncStatus === 'connected'
                      ? 'Auto-sync is ON'
                      : syncStatus === 'connecting'
                      ? 'Connecting auto-sync…'
                      : 'Sync code saved on this device'}
                  </span>
                  <Check className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                </div>
                <p className="text-xs text-[#065F46]/90 leading-relaxed">
                  Every task, loss note, and money log now saves automatically. You never need to copy or share links after adding updates — just open this site normally.
                </p>

                <div className="pt-2 border-t border-[#A7F3D0]/80 space-y-2">
                  <div className="text-[11px] font-semibold text-[#065F46]">
                    Setting up another phone or laptop? Type this same code once there:
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type={showActiveSecret ? 'text' : 'password'}
                      readOnly
                      value={activeSecret}
                      aria-label="Your active sync code"
                      className="flex-1 min-w-0 text-xs font-mono bg-white border border-[#A7F3D0] rounded-lg px-2.5 py-2 text-[#16202A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowActiveSecret((v) => !v)}
                      aria-label={showActiveSecret ? 'Hide sync code' : 'Show sync code'}
                      className="p-2 rounded-lg bg-white border border-[#A7F3D0] text-[#065F46] hover:bg-[#D1FAE5]"
                    >
                      {showActiveSecret ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(activeSecret, 'code')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0F5E56] hover:bg-[#0A4640] text-white shrink-0"
                    >
                      {copied === 'code' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#065F46]/80">
                      Optional shortcut link if you prefer clicking instead of typing
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(activeUrl, 'link')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F5E56] hover:underline shrink-0"
                    >
                      <Link2 className="w-3 h-3" aria-hidden="true" />
                      {copied === 'link' ? 'Link copied' : 'Copy link'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  Turn off sync on this device
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640]"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Primary simple memorable code flow */}
              <form
                onSubmit={handleSubmitCode}
                className="p-4 rounded-xl bg-[#F4FBF8] border border-[#BEEBD9] space-y-3"
              >
                <div>
                  <label
                    htmlFor="personal-sync-code-input"
                    className="block text-sm font-semibold text-[#0B5149]"
                  >
                    Your personal sync code
                  </label>
                  <p className="text-xs text-[#4B5B6B] mt-1 leading-relaxed">
                    Pick any <strong>5+ character passcode</strong> (letters, numbers, or symbols). Type it <strong>only once</strong> on your laptop and once on your phone — after that it stays unlocked automatically.
                  </p>
                </div>

                <div className="relative flex items-center">
                  <input
                    id="personal-sync-code-input"
                    type={showCodeInput ? 'text' : 'password'}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="Enter 5+ character passcode"
                    className="w-full pr-10 pl-3 py-2.5 text-sm bg-white border border-[#B7DCD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5E56]"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCodeInput((v) => !v)}
                    aria-label={showCodeInput ? 'Hide code' : 'Show code'}
                    className="absolute right-2.5 p-1 text-[#4B5B6B] hover:text-[#16202A]"
                  >
                    {showCodeInput ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={busy || !codeInput.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F5E56] hover:bg-[#0A4640] text-white text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  {busy ? 'Turning on auto-sync…' : 'Turn on auto-sync'}
                </button>
              </form>

              {/* Secondary actions: generate random, Google sign-in, or skip */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <button
                  type="button"
                  onClick={handleGenerateRandom}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0F5E56] bg-[#E9F3F1] hover:bg-[#DCEBE8] border border-[#C6E0DB] disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Generate code
                </button>
                <div className="flex items-center gap-3">
                  {onConnectGoogle && (
                    <button
                      type="button"
                      onClick={() => void onConnectGoogle()}
                      disabled={connectingGoogle}
                      className="text-xs font-medium text-[#0F5E56] hover:underline disabled:opacity-50"
                    >
                      {connectingGoogle ? 'Connecting…' : 'Use Google instead'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-xs font-medium text-[#6B7A8A] hover:text-[#16202A] hover:underline"
                  >
                    Skip for now
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Error or one-time Firebase Anonymous Auth switch guidance */}
          {(syncError || localError) && (
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] space-y-2">
              <p className="font-medium">{syncError || localError}</p>
              {isAnonDisabledError && (
                <a
                  href={FIREBASE_PROVIDERS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#0F5E56] hover:underline"
                >
                  Open Firebase Sign-in providers &amp; turn on Anonymous
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          <p className="text-[11px] text-[#6B7A8A] leading-relaxed">
            Tip: avoid obvious codes like <span className="font-mono">12345</span> — mixing letters and numbers keeps your family&apos;s health tests and ₹22.34 lakh records much safer. You stay unlocked automatically on every device where you enter it once.
          </p>
        </div>
      </div>
    </div>
  );
}
