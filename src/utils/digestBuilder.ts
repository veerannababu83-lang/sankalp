import { BudgetItem, DigestType, Goal, LossEntry, TradeEntry } from '../types';
import {
  computeBudgetStats,
  computeGoalStats,
  computeLossTotals,
  computeTradeStats,
  formatInrCompact,
  formatInrExact,
  getTodayIso,
} from './metrics';

export interface DigestPayloadData {
  goals: Goal[];
  losses: LossEntry[];
  trades: TradeEntry[];
  budgetItems: BudgetItem[];
  appscReadinessScore: number;
}

export interface BuiltDigestEmail {
  subject: string;
  htmlBody: string;
  textBody: string;
  summaryText: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.replace(/\/+$/, '');
}

export function buildDigestContent(
  type: DigestType,
  data: DigestPayloadData,
  baseUrl: string,
  now: Date = new Date()
): BuiltDigestEmail {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const dateLabel = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const monthLabel = now.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const goalStats = computeGoalStats(data.goals, now);
  const lossTotals = computeLossTotals(data.losses);
  const tradeStats = computeTradeStats(data.trades);
  const budgetStats = computeBudgetStats(data.budgetItems);

  const urgentGoals = data.goals
    .filter((g) => g.status === 'active' && (g.priority === 'urgent' || g.priority === 'high'))
    .slice(0, 8);
  const recentDone = data.goals
    .filter((g) => g.status === 'done')
    .sort((a, b) => b.completedDate.localeCompare(a.completedDate))
    .slice(0, 8);

  const targetView = type === 'monthly' ? 'monthly' : type === 'weekly' ? 'done' : 'overview';
  const directLink = `${cleanUrl}/?view=${targetView}`;
  const goalsLink = `${cleanUrl}/?view=overview`;
  const monthlyLink = `${cleanUrl}/?view=monthly`;
  const lossesLink = `${cleanUrl}/?view=losses`;

  let subject = `Sankalpa Daily Digest — ${dateLabel}`;
  let heading = 'Daily Goal & Discipline Digest';
  let intro = `Here is your focused snapshot for ${dateLabel}. Stay calm, protect your top priorities, and review every commitment below.`;

  if (type === 'weekly') {
    subject = `Sankalpa Weekly Summary — ${goalStats.done}/${goalStats.total} Goals Accomplished`;
    heading = 'Weekly Accomplished vs Total Goals';
    intro = `You have accomplished ${goalStats.done} out of ${goalStats.total} total goals (${goalStats.completionRate}% overall), with ${goalStats.completedThisWeek} completed in the past 7 days.`;
  } else if (type === 'monthly') {
    subject = `Sankalpa Monthly Dashboard — ${monthLabel}`;
    heading = `Monthly Dashboard · ${monthLabel}`;
    intro = `Your full monthly review covering goals, APPSC readiness (${data.appscReadinessScore}/100), recorded losses (${formatInrCompact(lossTotals.totalFinancialLossInr)}), trade discipline, and household money tracker.`;
  }

  const urgentRowsHtml = urgentGoals
    .map(
      (g) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #e1e6eb;color:#16202a;font-size:14px;">
          <strong>${escapeHtml(g.title)}</strong><br/>
          <span style="color:#6b7a8a;font-size:12px;">${escapeHtml(g.ownerPerson)} &middot; ${escapeHtml(g.category)} &middot; ${escapeHtml(g.targetLabel || 'Ongoing')}</span>
        </td>
      </tr>`
    )
    .join('');

  const doneRowsHtml = recentDone
    .map(
      (g) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #e1e6eb;color:#16202a;font-size:13px;">
          <strong style="color:#157347;">Done</strong> &middot; ${escapeHtml(g.title)}<br/>
          <span style="color:#6b7a8a;font-size:12px;">${escapeHtml(g.ownerPerson)} &middot; Completed ${escapeHtml(g.completedDate || getTodayIso(now))}${g.completionNotes ? ` &middot; Note: ${escapeHtml(g.completionNotes)}` : ''}</span>
        </td>
      </tr>`
    )
    .join('');

  const monthlySectionHtml =
    type === 'monthly'
      ? `
      <div style="margin-top:24px;padding:18px;background:#f6f8f9;border:1px solid #e1e6eb;border-radius:8px;">
        <h3 style="margin:0 0 12px;font-size:15px;color:#16202a;">Financial &amp; Loss Reflection Snapshot</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px;color:#16202a;">
          <tr><td style="padding:5px 0;color:#4b5b6b;">Stock market losses recorded</td><td style="padding:5px 0;text-align:right;font-weight:600;color:#b91c1c;">${formatInrCompact(lossTotals.stockLossInr)} (${formatInrExact(lossTotals.stockLossInr)})</td></tr>
          <tr><td style="padding:5px 0;color:#4b5b6b;">Gurgaon rent / other losses</td><td style="padding:5px 0;text-align:right;font-weight:600;">${formatInrExact(lossTotals.rentLossInr + lossTotals.otherFinancialLossInr)}</td></tr>
          <tr><td style="padding:5px 0;color:#4b5b6b;">Logged trade P&amp;L (${tradeStats.totalTrades} trades)</td><td style="padding:5px 0;text-align:right;font-weight:600;color:${tradeStats.netProfitLossInr >= 0 ? '#157347' : '#b91c1c'};">${formatInrExact(tradeStats.netProfitLossInr)}</td></tr>
          <tr><td style="padding:5px 0;color:#4b5b6b;">Stop-loss adherence</td><td style="padding:5px 0;text-align:right;font-weight:600;">${tradeStats.stopLossAdherencePct}%</td></tr>
          <tr><td style="padding:5px 0;color:#4b5b6b;">Monthly needed / reviewed funds</td><td style="padding:5px 0;text-align:right;font-weight:600;">${formatInrExact(budgetStats.neededTotalInr)} / ${formatInrExact(budgetStats.reviewedTotalInr)}</td></tr>
        </table>
      </div>`
      : '';

  const htmlBody = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f8f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#16202a;">
    <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e1e6eb;border-radius:10px;overflow:hidden;">
      <div style="padding:24px 28px;background:#0f5e56;color:#ffffff;">
        <div style="font-size:12px;letter-spacing:0.06em;opacity:0.85;">SANKALPA</div>
        <h1 style="margin:6px 0 0;font-size:22px;font-weight:600;">${escapeHtml(heading)}</h1>
        <p style="margin:8px 0 0;font-size:14px;line-height:1.5;opacity:0.92;">${escapeHtml(intro)}</p>
      </div>
      <div style="padding:24px 28px;">
        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
          <tr>
            <td style="padding:12px;border:1px solid #e1e6eb;text-align:center;width:25%;">
              <div style="font-size:20px;font-weight:700;color:#0f5e56;">${goalStats.done}/${goalStats.total}</div>
              <div style="font-size:11px;color:#6b7a8a;margin-top:2px;">Accomplished</div>
            </td>
            <td style="padding:12px;border:1px solid #e1e6eb;text-align:center;width:25%;">
              <div style="font-size:20px;font-weight:700;color:#16202a;">${goalStats.active}</div>
              <div style="font-size:11px;color:#6b7a8a;margin-top:2px;">Active goals</div>
            </td>
            <td style="padding:12px;border:1px solid #e1e6eb;text-align:center;width:25%;">
              <div style="font-size:20px;font-weight:700;color:#b45309;">${data.appscReadinessScore}/100</div>
              <div style="font-size:11px;color:#6b7a8a;margin-top:2px;">APPSC focus</div>
            </td>
            <td style="padding:12px;border:1px solid #e1e6eb;text-align:center;width:25%;">
              <div style="font-size:18px;font-weight:700;color:#b91c1c;">${formatInrCompact(lossTotals.stockLossInr)}</div>
              <div style="font-size:11px;color:#6b7a8a;margin-top:2px;">Stock loss log</div>
            </td>
          </tr>
        </table>

        <div style="margin:0 0 22px;">
          <a href="${escapeHtml(directLink)}" style="display:inline-block;padding:11px 20px;background:#0f5e56;color:#ffffff;text-decoration:none;border-radius:7px;font-size:14px;font-weight:600;">Open Direct Link in Sankalpa</a>
        </div>

        <h2 style="margin:0 0 8px;font-size:15px;color:#16202a;">Top Active Priorities</h2>
        <table style="width:100%;border-collapse:collapse;">
          ${urgentRowsHtml || '<tr><td style="padding:8px 0;color:#6b7a8a;font-size:13px;">No urgent active goals right now.</td></tr>'}
        </table>

        ${
          recentDone.length > 0
            ? `<h2 style="margin:24px 0 8px;font-size:15px;color:#16202a;">Completed Archive Highlights</h2>
               <table style="width:100%;border-collapse:collapse;">${doneRowsHtml}</table>`
            : ''
        }

        ${monthlySectionHtml}

        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e1e6eb;font-size:12px;color:#6b7a8a;line-height:1.6;">
          Direct links:
          <a href="${escapeHtml(goalsLink)}" style="color:#0f5e56;">Goals</a> &middot;
          <a href="${escapeHtml(monthlyLink)}" style="color:#0f5e56;">Monthly Dashboard</a> &middot;
          <a href="${escapeHtml(lossesLink)}" style="color:#0f5e56;">Losses &amp; Lessons</a><br/>
          Always keep a stop-loss. Never pay without written confirmation. Stay calm and steady.
        </div>
      </div>
    </div>
  </body>
</html>`;

  const textLines = [
    `SANKALPA — ${heading}`,
    dateLabel,
    '',
    intro,
    '',
    `Accomplished Goals: ${goalStats.done} / ${goalStats.total} (${goalStats.completionRate}%)`,
    `Active Goals: ${goalStats.active} | Future Goals: ${goalStats.future}`,
    `APPSC Readiness: ${data.appscReadinessScore}/100`,
    `Recorded Stock Loss: ${formatInrCompact(lossTotals.stockLossInr)} (${formatInrExact(lossTotals.stockLossInr)})`,
    `Recorded Total Financial Loss: ${formatInrCompact(lossTotals.totalFinancialLossInr)}`,
    '',
    'Top Active Priorities:',
    ...urgentGoals.map((g) => `- [${g.ownerPerson}] ${g.title} (${g.targetLabel || 'Ongoing'})`),
    '',
    `Open directly: ${directLink}`,
    `Monthly dashboard: ${monthlyLink}`,
    `Goals: ${goalsLink}`,
    `Losses & Lessons: ${lossesLink}`,
  ];

  return {
    subject,
    htmlBody,
    textBody: textLines.join('\n'),
    summaryText: `${goalStats.done}/${goalStats.total} goals done · ${goalStats.active} active · APPSC ${data.appscReadinessScore}/100`,
  };
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeSubjectHeader(subject: string): string {
  const bytes = new TextEncoder().encode(subject);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

export function encodeRawEmail(
  toList: string[],
  subject: string,
  htmlBody: string,
  textBody: string
): string {
  const boundary = `sankalpa_boundary_${Date.now()}`;
  const cleanRecipients = toList.map((r) => r.trim()).filter(Boolean).join(', ');
  const messageParts = [
    `To: ${cleanRecipients}`,
    `Subject: ${encodeSubjectHeader(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    textBody,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    htmlBody,
    '',
    `--${boundary}--`,
  ];
  return encodeBase64Url(messageParts.join('\r\n'));
}
