const SYNC_SECRET_STORAGE_KEY = 'sankalpa_v1_sync_secret';
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function generateSyncSecret(length = 24): string {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  // Format as readable 6-char groups separated by dashes for easy reading/copying
  return out.match(/.{1,6}/g)?.join('-') || out;
}

export function normalizeSyncSecret(rawInput: string): string {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return '';
  // Accept either a full pasted URL containing ?sync=... or a raw code/passphrase
  if (trimmed.includes('sync=')) {
    try {
      const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://example.app/${trimmed.replace(/^\?/, '?')}`);
      const param = parsed.searchParams.get('sync');
      if (param) return param.trim();
    } catch {
      const match = trimmed.match(/[?&]sync=([^&#]+)/);
      if (match?.[1]) return decodeURIComponent(match[1]).trim();
    }
  }
  return trimmed;
}

export function isValidSyncSecretInput(rawSecret: string): boolean {
  const clean = normalizeSyncSecret(rawSecret);
  return clean.length >= 10 && clean.length <= 128;
}

export async function deriveWorkspaceId(rawSecret: string): Promise<string> {
  const clean = normalizeSyncSecret(rawSecret).toLowerCase();
  if (!clean) {
    throw new Error('Sync code cannot be empty.');
  }
  const encoded = new TextEncoder().encode(`sankalpa-workspace-v1:${clean}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function buildSyncUrl(origin: string, secret: string): string {
  const cleanOrigin = origin.replace(/\/$/, '');
  const cleanSecret = normalizeSyncSecret(secret);
  return `${cleanOrigin}/?sync=${encodeURIComponent(cleanSecret)}`;
}

export function loadSavedSyncSecret(): string | null {
  try {
    const val = window.localStorage.getItem(SYNC_SECRET_STORAGE_KEY);
    return val && isValidSyncSecretInput(val) ? val : null;
  } catch {
    return null;
  }
}

export function saveSyncSecret(secret: string): void {
  try {
    window.localStorage.setItem(SYNC_SECRET_STORAGE_KEY, normalizeSyncSecret(secret));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSavedSyncSecret(): void {
  try {
    window.localStorage.removeItem(SYNC_SECRET_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function readSyncSecretFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const param = new URLSearchParams(window.location.search).get('sync');
  if (!param) return null;
  const clean = normalizeSyncSecret(param);
  return isValidSyncSecretInput(clean) ? clean : null;
}
