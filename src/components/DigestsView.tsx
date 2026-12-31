import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, ExternalLink, Mail, Plus, Send, X } from 'lucide-react';
import {
  BudgetItem,
  DAYS_OF_WEEK,
  DigestLog,
  DigestSettings,
  DigestType,
  Goal,
  LossEntry,
  TradeEntry,
} from '../types';
import { buildDigestContent } from '../utils/digestBuilder';
import { getNextDigestSchedule } from '../utils/metrics';

interface DigestsViewProps {
  goals: Goal[];
  losses: LossEntry[];
  trades: TradeEntry[];
  budgetItems: BudgetItem[];
  settings: DigestSettings;
  digestLogs: DigestLog[];
  initialDigestTab?: DigestType;
  gmailConnected: boolean;
  onConnectGmail: () => void;
  connectingGmail: boolean;
  onSaveSettings: (next: Omit<DigestSettings, 'ownerId' | 'updatedAt'>) => Promise<void>;
  onRequestSendDigest: (type: DigestType, recipients: string[], subject: string, htmlBody: string, textBody: string, summaryText: string) => void;
  sending: boolean;
  sendFeedback: { ok: boolean; message: string } | null;
}

function downloadReminderIcs(appUrl: string, settings: DigestSettings) {
  const dayCodeMap: Record<string, string> = {
    Sunday: 'SU',
    Monday: 'MO',
    Tuesday: 'TU',
    Wednesday: 'WE',
    Thursday: 'TH',
    Friday: 'FR',
    Saturday: 'SA',
  };
  const byDays = settings.dailyDays.map((d) => dayCodeMap[d]).filter(Boolean).join(',') || 'SU,TU,TH';
  const [hh = '07', mm = '30'] = (settings.preferredTime || '07:30').split(':');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sankalpa//Digest Reminders//EN',
    'BEGIN:VEVENT',
    `UID:sankalpa-daily-${Date.now()}@sankalpa`,
    `DTSTART:20270103T${hh.padStart(2, '0')}${mm.padStart(2, '0')}00`,
    `RRULE:FREQ=WEEKLY;BYDAY=${byDays}`,
    'SUMMARY:Sankalpa Daily Digest — Review & Send via Gmail',
    `DESCRIPTION:Open Sankalpa to send your digest to ${settings.recipients.join(', ')}: ${appUrl}/?view=digests`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'sankalpa-digest-reminders.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function DigestsView({
  goals,
  losses,
  trades,
  budgetItems,
  settings,
  digestLogs,
  initialDigestTab = 'daily',
  gmailConnected,
  onConnectGmail,
  connectingGmail,
  onSaveSettings,
  onRequestSendDigest,
  sending,
  sendFeedback,
}: DigestsViewProps) {
  const [activeType, setActiveType] = useState<DigestType>(initialDigestTab);
  const [recipients, setRecipients] = useState<string[]>(settings.recipients);
  const [newRecipient, setNewRecipient] = useState('');
  const [dailyDays, setDailyDays] = useState<string[]>(settings.dailyDays);
  const [weeklyDay, setWeeklyDay] = useState(settings.weeklyDay);
  const [monthlyDay, setMonthlyDay] = useState(settings.monthlyDay);
  const [preferredTime, setPreferredTime] = useState(settings.preferredTime);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setActiveType(initialDigestTab);
  }, [initialDigestTab]);

  useEffect(() => {
    setRecipients(settings.recipients);
    setDailyDays(settings.dailyDays);
    setWeeklyDay(settings.weeklyDay);
    setMonthlyDay(settings.monthlyDay);
    setPreferredTime(settings.preferredTime);
  }, [settings]);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://sankalpa.app';
  const schedule = getNextDigestSchedule(new Date(), settings);

  const preview = useMemo(
    () =>
      buildDigestContent(
        activeType,
        {
          goals,
          losses,
          trades,
          budgetItems,
          appscReadinessScore: settings.appscReadinessScore,
        },
        baseUrl
      ),
    [activeType, goals, losses, trades, budgetItems, settings.appscReadinessScore, baseUrl]
  );

  const handleAddRecipient = () => {
    const clean = newRecipient.trim().toLowerCase();
    if (!clean || !clean.includes('@') || recipients.includes(clean) || recipients.length >= 5) {
      return;
    }
    setRecipients((prev) => [...prev, clean]);
    setNewRecipient('');
  };

  const handleRemoveRecipient = (email: string) => {
    if (recipients.length <= 1) return;
    setRecipients((prev) => prev.filter((r) => r !== email));
  };

  const toggleDailyDay = (day: string) => {
    setDailyDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleSave = async () => {
    setSavingSettings(true);
    setSavedNotice(false);
    try {
      await onSaveSettings({
        recipients,
        dailyDays,
        dailyEnabled: dailyDays.length > 0,
        weeklyEnabled: settings.weeklyEnabled,
        weeklyDay,
        monthlyEnabled: settings.monthlyEnabled,
        monthlyDay: Math.min(28, Math.max(1, Number(monthlyDay) || 1)),
        preferredTime: preferredTime || '07:30',
        appscReadinessScore: settings.appscReadinessScore,
        seededInitialPlan: settings.seededInitialPlan,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#16202A]">
            Gmail Digest Studio
          </h1>
          <p className="mt-1 text-sm text-[#4B5B6B]">
            Send direct-linked Daily (Sun / Tue / Thu), Weekly, and Monthly Dashboard updates via
            your approved Gmail account.
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadReminderIcs(baseUrl, settings)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F5E56] bg-white border border-[#C6E0DB] hover:bg-[#E9F3F1] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
          Download calendar reminders (.ics)
        </button>
      </div>

      {/* Honest permission notice */}
      <div className="bg-[#E9F3F1] border border-[#C6E0DB] rounded-xl px-5 py-4 text-sm text-[#16202A] leading-relaxed">
        <strong>How sending works:</strong> Your schedule (next daily digest:{' '}
        <span className="font-mono font-semibold text-[#0F5E56]">{schedule.nextDailyLabel}</span>) is
        saved on this device automatically. Connect Gmail only when you want to send an email — we
        always show a confirmation screen first. Use the calendar reminder file above for automatic
        Sunday, Tuesday, and Thursday pings.
      </div>

      {sendFeedback && (
        <div
          role={sendFeedback.ok ? 'status' : 'alert'}
          className={`rounded-xl border px-5 py-3.5 text-sm font-medium ${
            sendFeedback.ok
              ? 'bg-[#ECF6F0] border-[#CBE6D6] text-[#157347]'
              : 'bg-[#FDECEC] border-[#F5C6C6] text-[#991B1B]'
          }`}
        >
          {sendFeedback.message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Schedule & Recipients configuration */}
        <section className="lg:col-span-5 bg-white border border-[#E1E6EB] rounded-xl p-6 space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#16202A]">Recipients</h2>
            <p className="mt-0.5 text-xs text-[#6B7A8A]">Up to 5 email addresses receive digests.</p>
            <ul className="mt-3 space-y-2">
              {recipients.map((email) => (
                <li
                  key={email}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F6F8F9] border border-[#E1E6EB] text-xs font-mono text-[#16202A]"
                >
                  <span className="truncate">{email}</span>
                  {recipients.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveRecipient(email)}
                      aria-label={`Remove ${email}`}
                      className="text-[#6B7A8A] hover:text-[#B91C1C]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center gap-2">
              <input
                type="email"
                aria-label="Add recipient email"
                value={newRecipient}
                onChange={(e) => setNewRecipient(e.target.value)}
                placeholder="Add email address"
                className="flex-1 rounded-lg border border-[#CBD2D9] px-3 py-2 text-xs text-[#16202A]"
              />
              <button
                type="button"
                onClick={handleAddRecipient}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#0F5E56] bg-[#E9F3F1] hover:bg-[#DCEBE8] rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-[#E1E6EB] space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#16202A]">Schedule preferences</h2>

            <div>
              <div className="text-xs font-semibold text-[#4B5B6B] mb-2">Daily digest days</div>
              <div className="flex flex-wrap gap-2">
                {DAYS_OF_WEEK.map((day) => {
                  const selected = dailyDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDailyDay(day)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        selected
                          ? 'bg-[#0F5E56] text-white border-[#0F5E56]'
                          : 'bg-white text-[#4B5B6B] border-[#E1E6EB] hover:bg-[#F6F8F9]'
                      }`}
                    >
                      {day.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="weekly-day" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                  Weekly summary day
                </label>
                <select
                  id="weekly-day"
                  value={weeklyDay}
                  onChange={(e) => setWeeklyDay(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD2D9] px-2.5 py-2 text-xs bg-white text-[#16202A]"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="monthly-day" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                  Monthly day (1–28)
                </label>
                <input
                  id="monthly-day"
                  type="number"
                  min={1}
                  max={28}
                  value={monthlyDay}
                  onChange={(e) => setMonthlyDay(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#CBD2D9] px-2.5 py-2 text-xs font-mono tabular-nums text-[#16202A]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="preferred-time" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                Preferred morning time
              </label>
              <input
                id="preferred-time"
                type="time"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className="rounded-lg border border-[#CBD2D9] px-3 py-2 text-xs font-mono text-[#16202A]"
              />
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={savingSettings}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#16202A] hover:bg-[#0F172A] rounded-lg transition-colors"
            >
              {savedNotice ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  Schedule saved
                </>
              ) : savingSettings ? (
                'Saving schedule…'
              ) : (
                'Save schedule preferences'
              )}
            </button>
          </div>
        </section>

        {/* Live email preview & send */}
        <section className="lg:col-span-7 bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E1E6EB] flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label="Digest format" className="inline-flex p-1 bg-[#EFF3F5] rounded-lg">
              {([
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'monthly', label: 'Monthly' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeType === t.id}
                  onClick={() => setActiveType(t.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeType === t.id
                      ? 'bg-white text-[#16202A] shadow-sm'
                      : 'text-[#4B5B6B] hover:text-[#16202A]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {gmailConnected ? (
              <button
                type="button"
                onClick={() =>
                  onRequestSendDigest(
                    activeType,
                    recipients,
                    preview.subject,
                    preview.htmlBody,
                    preview.textBody,
                    preview.summaryText
                  )
                }
                disabled={sending}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                {sending ? 'Sending…' : 'Send via Gmail'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onConnectGmail}
                disabled={connectingGmail}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                {connectingGmail ? 'Connecting…' : 'Connect Gmail'}
              </button>
            )}
          </div>

          <div className="p-6 space-y-4">
            <div className="space-y-1 text-xs text-[#4B5B6B] border-b border-[#E1E6EB] pb-4">
              <div>
                <span className="font-semibold text-[#16202A]">To:</span>{' '}
                <span className="font-mono">{recipients.join(', ')}</span>
              </div>
              <div>
                <span className="font-semibold text-[#16202A]">Subject:</span> {preview.subject}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[#16202A]">Direct link inside email:</span>
                <a
                  href={`${baseUrl}/?view=${activeType === 'monthly' ? 'monthly' : activeType === 'weekly' ? 'done' : 'overview'}`}
                  className="font-mono text-[#0F5E56] hover:underline inline-flex items-center gap-1 truncate"
                >
                  {`${baseUrl}/?view=${activeType === 'monthly' ? 'monthly' : activeType === 'weekly' ? 'done' : 'overview'}`}
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="rounded-xl border border-[#E1E6EB] bg-[#F6F8F9] p-4 max-h-[420px] overflow-y-auto">
              <pre className="whitespace-pre-wrap font-sans text-xs text-[#16202A] leading-relaxed">
                {preview.textBody}
              </pre>
            </div>
          </div>
        </section>
      </div>

      {/* Sent digest history */}
      <section className="bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E1E6EB] flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#0F5E56]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[#16202A]">
            Sent digest history
          </h2>
        </div>
        {digestLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6B7A8A]">
            No digests sent yet. Click &ldquo;Send via Gmail&rdquo; above to send your first update.
          </div>
        ) : (
          <ul className="divide-y divide-[#E1E6EB]">
            {digestLogs.map((log) => (
              <li key={log.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#16202A]">{log.subject}</div>
                  <div className="mt-0.5 text-xs text-[#6B7A8A]">
                    <span className="capitalize font-medium text-[#0F5E56]">{log.digestType}</span> ·{' '}
                    {log.summaryText} · To: {log.recipients.join(', ')}
                  </div>
                </div>
                <span className="font-mono text-xs text-[#6B7A8A] tabular-nums shrink-0">
                  {new Date(log.sentAtIso).toLocaleString('en-IN')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
