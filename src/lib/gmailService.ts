import { encodeRawEmail } from '../utils/digestBuilder';

export interface SendGmailResult {
  ok: boolean;
  messageId?: string;
  needsReauth?: boolean;
  error?: string;
}

export async function sendDigestViaGmail(
  accessToken: string,
  toList: string[],
  subject: string,
  htmlBody: string,
  textBody: string
): Promise<SendGmailResult> {
  if (!accessToken) {
    return {
      ok: false,
      needsReauth: true,
      error: 'Your Gmail permission session has expired. Please reconnect Google to send.',
    };
  }

  const cleanTo = toList.map((e) => e.trim()).filter(Boolean);
  if (cleanTo.length === 0) {
    return {
      ok: false,
      error: 'Add at least one recipient email address before sending.',
    };
  }

  try {
    const raw = encodeRawEmail(cleanTo, subject, htmlBody, textBody);
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        needsReauth: true,
        error: 'Gmail permission expired or was not granted. Please sign in again to approve sending.',
      };
    }

    if (!res.ok) {
      const errData = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      return {
        ok: false,
        error: errData?.error?.message || `Gmail could not send this message (${res.status}).`,
      };
    }

    const data = (await res.json()) as { id?: string };
    return { ok: true, messageId: data.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error while connecting to Gmail.',
    };
  }
}
