import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Link2, Lock, Sparkles, Unlink, X } from 'lucide-react';
import { buildSyncUrl, generateSyncSecret, isValidSyncSecretInput, normalizeSyncSecret } from '../utils/syncKey';

interface SyncLinkModalProps {
  open: boolean;
  activeSecret: string | null;
  syncStatus: 'idle' | 'connecting' | 'connected' | 'error';
  syncError: string | null;
  onClose: () => void;
  onConnectSecret: (secret: string) => Promise<void>;
  onDisconnect: () => void;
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
}: SyncLinkModalProps) {
  const [joinInput, setJoinInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://sankalp9090.vercel.app';
  const activeUrl = activeSecret ? buildSyncUrl(origin, activeSecret) : '';

  const copyText = async (value: string, kind: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setLocalError('Could not copy automatically. Please select and copy the link manually.');
    }
  };

  const handleCreate = async () => {
    setLocalError(null);
    setBusy(true);
    try {
      const secret = generateSyncSecret(24);
      await onConnectSecret(secret);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not create sync link.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const clean = normalizeSyncSecret(joinInput);
    if (!isValidSyncSecretInput(clean)) {
      setLocalError('Enter a private link or secret code with at least 10 characters.');
      return;
    }
    setBusy(true);
    try {
      await onConnectSecret(clean);
      setJoinInput('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not connect to that sync code.');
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
            <Link2 className="w-5 h-5 text-[#0F5E56]" aria-hidden="true" />
            <div>
              <h2
                id="sync-link-modal-title"
                className="font-display text-lg font-semibold text-[#16202A]"
              >
                Private Sync Link
              </h2>
              <p className="text-xs text-[#4B5B6B]">
                Sync phone &amp; computer live — no Google login needed
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sync link dialog"
            className="p-1.5 rounded-lg text-[#4B5B6B] hover:bg-black/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Active Link View */}
          {activeSecret ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#065F46]">
                    {syncStatus === 'connected'
                      ? 'Live sync active across devices'
                      : syncStatus === 'connecting'
                      ? 'Connecting sync link…'
                      : 'Sync link saved'}
                  </span>
                  <Lock className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#065F46] mb-1">
                    Open this same link once on your phone (bookmark it!)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={activeUrl}
                      className="flex-1 min-w-0 text-xs font-mono bg-white border border-[#A7F3D0] rounded-lg px-2.5 py-2 text-[#16202A]"
                    />
                    <button
                      type="button"
                      onClick={() => copyText(activeUrl, 'link')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0F5E56] hover:bg-[#0A4640] text-white shrink-0"
                    >
                      {copied === 'link' ? (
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
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-mono text-[#065F46] truncate">
                    Code: {activeSecret}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(activeSecret, 'code')}
                    className="text-[11px] font-semibold text-[#0F5E56] hover:underline shrink-0"
                  >
                    {copied === 'code' ? 'Code copied' : 'Copy code'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  Disconnect link on this device
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-[#16202A] bg-[#EFF3F5] hover:bg-[#E2E8EC]"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Create new link */}
              <div className="p-4 rounded-xl bg-[#F4FBF8] border border-[#BEEBD9] space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0B5149]">
                  <Sparkles className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  First time? Create your private link
                </div>
                <p className="text-xs text-[#4B5B6B] leading-relaxed">
                  We generate a secret link containing all your current tasks, losses, and money logs. Open that exact link once on your phone and both stay synced automatically.
                </p>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F5E56] hover:bg-[#0A4640] text-white text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                  {busy ? 'Creating link…' : 'Create private sync link'}
                </button>
              </div>

              {/* Join existing link or passcode */}
              <form onSubmit={handleJoin} className="space-y-2.5">
                <label
                  htmlFor="join-sync-input"
                  className="block text-xs font-semibold text-[#16202A]"
                >
                  Already have a link or secret code?
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="join-sync-input"
                    type="text"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value)}
                    placeholder="Paste ?sync=... link or 10+ character secret code"
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono border border-[#CFD6DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5E56]"
                  />
                  <button
                    type="submit"
                    disabled={busy || !joinInput.trim()}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 shrink-0"
                  >
                    Connect
                  </button>
                </div>
              </form>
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
            Anyone who has your exact private link can view and edit this board, so keep it only for yourself. You can still connect Gmail separately inside <strong>Email Digests</strong> whenever you want to send emails.
          </p>
        </div>
      </div>
    </div>
  );
}
