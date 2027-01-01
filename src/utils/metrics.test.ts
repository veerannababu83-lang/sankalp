import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_BUDGET_ITEMS,
  INITIAL_GOALS,
  INITIAL_LOSSES,
  getDefaultDigestSettings,
} from '../data/initialPlan';
import {
  computeBudgetStats,
  computeGoalStats,
  computeLossTotals,
  computeTradeStats,
  formatInrCompact,
  formatInrExact,
  getNextDigestSchedule,
} from './metrics';
import { buildDigestContent, encodeRawEmail } from './digestBuilder';
import { DEFAULT_RECIPIENTS, Goal, LossEntry, TradeEntry } from '../types';

test('loss totals match exact reported ₹22.14 lakh stock loss and ₹22.34 lakh total financial loss', () => {
  const losses: LossEntry[] = INITIAL_LOSSES.map((l) => ({ ...l, ownerId: 'u1' }));
  const totals = computeLossTotals(losses);
  assert.equal(totals.stockLossInr, 2214000);
  assert.equal(formatInrCompact(totals.stockLossInr), '₹22.14 lakh');
  assert.equal(totals.rentLossInr, 20000);
  assert.equal(totals.totalFinancialLossInr, 2234000);
  assert.equal(totals.nonFinancialCount, 2);
});

test('INR formatting produces Indian numbering system output', () => {
  assert.equal(formatInrExact(1500000), '₹15,00,000');
  assert.equal(formatInrExact(20000), '₹20,000');
  assert.equal(formatInrCompact(2214000), '₹22.14 lakh');
});

test('goal stats count active, future, done, and weekly completions accurately', () => {
  const now = new Date('2027-01-05T09:00:00');
  const goals: Goal[] = [
    ...INITIAL_GOALS.map((g) => ({ ...g, ownerId: 'u1' })),
    {
      id: 'done-test',
      ownerId: 'u1',
      title: 'Finished test',
      description: '',
      ownerPerson: 'Satya',
      category: 'Exam',
      priority: 'high',
      status: 'done',
      targetDate: '2027-01-04',
      targetLabel: 'Jan 4',
      progressScore: 100,
      completedDate: '2027-01-04',
      completionNotes: 'Scored well',
    },
  ];
  const stats = computeGoalStats(goals, now);
  assert.equal(stats.total, INITIAL_GOALS.length + 1);
  assert.equal(stats.done, 1);
  assert.equal(stats.completedThisWeek, 1);
  assert.equal(stats.completedThisMonth, 1);
  assert.ok(stats.byPerson.Satya.active > 0);
  assert.ok(stats.byPerson.Sai.active > 0);
  assert.ok(stats.byPerson.Annapurna.active > 0);
});

test('trade stats calculate net P&L and stop-loss adherence percentage', () => {
  const trades: TradeEntry[] = [
    {
      id: 't1',
      ownerId: 'u1',
      tradeDate: '2027-01-02',
      instrument: 'NIFTY BEES',
      investedInr: 50000,
      profitLossInr: 3500,
      stopLossSet: true,
      exitedOnProfit: true,
      movedToSeparateAccount: true,
      notes: '',
    },
    {
      id: 't2',
      ownerId: 'u1',
      tradeDate: '2027-01-03',
      instrument: 'BANK ETF',
      investedInr: 30000,
      profitLossInr: -1000,
      stopLossSet: false,
      exitedOnProfit: false,
      movedToSeparateAccount: false,
      notes: '',
    },
  ];
  const stats = computeTradeStats(trades);
  assert.equal(stats.totalInvestedInr, 80000);
  assert.equal(stats.netProfitLossInr, 2500);
  assert.equal(stats.stopLossAdherencePct, 50);
  assert.equal(stats.winCount, 1);
  assert.equal(stats.separatedProfitCount, 1);
});

test('budget stats aggregate needed, reviewed, and unverified OD/credit checks', () => {
  const items = INITIAL_BUDGET_ITEMS.map((b) => ({ ...b, ownerId: 'u1' }));
  const stats = computeBudgetStats(items);
  assert.equal(stats.neededTotalInr, 20000);
  assert.equal(stats.reviewedTotalInr, 20000);
  assert.equal(stats.unverifiedChecksCount, 1);
  assert.equal(stats.gapInr, 0);
});

test('digest schedule detects Sunday, Tuesday, and Thursday sends', () => {
  const settings = getDefaultDigestSettings('u1', true);
  // 2027-01-03 is a Sunday
  const sunday = getNextDigestSchedule(new Date('2027-01-03T08:00:00'), settings);
  assert.equal(sunday.isDailyDueToday, true);
  assert.equal(sunday.isWeeklyDueToday, true);
  assert.equal(sunday.daysUntilNextDaily, 0);

  // 2027-01-04 is a Monday
  const monday = getNextDigestSchedule(new Date('2027-01-04T08:00:00'), settings);
  assert.equal(monday.isDailyDueToday, false);
  assert.equal(monday.daysUntilNextDaily, 1);
  assert.equal(monday.nextDailyLabel, 'Tomorrow (Tuesday)');

  // 2027-01-05 is a Tuesday
  const tuesday = getNextDigestSchedule(new Date('2027-01-05T08:00:00'), settings);
  assert.equal(tuesday.isDailyDueToday, true);
});

test('digest builder includes direct link and encodes MIME message with both recipients', () => {
  const built = buildDigestContent(
    'monthly',
    {
      goals: INITIAL_GOALS.map((g) => ({ ...g, ownerId: 'u1' })),
      losses: INITIAL_LOSSES.map((l) => ({ ...l, ownerId: 'u1' })),
      trades: [],
      budgetItems: INITIAL_BUDGET_ITEMS.map((b) => ({ ...b, ownerId: 'u1' })),
      appscReadinessScore: 70,
    },
    'https://example.app',
    new Date('2027-01-01T08:00:00')
  );
  assert.ok(built.htmlBody.includes('https://example.app/?view=monthly'));
  assert.ok(built.htmlBody.includes('₹22.14 lakh'));
  assert.ok(built.textBody.includes('70/100'));

  const raw = encodeRawEmail(DEFAULT_RECIPIENTS, built.subject, built.htmlBody, built.textBody);
  assert.ok(raw.length > 50);
  const decoded = Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  assert.ok(decoded.includes('vijaya.duggirala@goindigo.in'));
  assert.ok(decoded.includes('veerannababu83@gmail.com'));
});

test('Due By buckets separate Jan 10th deadlines and chronological upcoming tasks', async () => {
  const { computeDueByBuckets, getDueColorTone, isDueByJan10 } = await import('./metrics');
  const goals: Goal[] = INITIAL_GOALS.map((g) => ({ ...g, ownerId: 'u1' }));
  const { dueByJan10, upcoming } = computeDueByBuckets(goals);

  assert.equal(dueByJan10.length, 4);
  assert.ok(dueByJan10.every((g) => isDueByJan10(g)));
  assert.ok(dueByJan10.every((g) => getDueColorTone(g) === 'crimson'));

  assert.ok(upcoming.length >= 10);
  // First upcoming item should be earlier than or equal to the last dated upcoming item
  const dated = upcoming.filter((g) => g.targetDate);
  for (let i = 1; i < dated.length; i++) {
    assert.ok(dated[i - 1].targetDate <= dated[i].targetDate);
  }
  const doneGoal: Goal = { ...goals[0], id: 'done-one', status: 'done' };
  assert.equal(isDueByJan10(doneGoal), false);
});

test('getGoalSection classifies active goals into Health, Work, and Take Care', async () => {
  const { getGoalSection } = await import('./metrics');
  const activeGoals: Goal[] = INITIAL_GOALS
    .filter((g) => g.status === 'active')
    .map((g) => ({ ...g, ownerId: 'u1' }));

  const counts = { health: 0, work: 0, takecare: 0 };
  for (const g of activeGoals) {
    counts[getGoalSection(g)] += 1;
  }
  assert.equal(counts.health, 10);
  assert.equal(counts.work, 9);
  assert.equal(counts.takecare, 6);
  assert.equal(counts.health + counts.work + counts.takecare, activeGoals.length);
});

test('syncKey helpers generate, normalize, validate, and deterministically hash workspace IDs', async () => {
  const {
    buildSyncUrl,
    deriveWorkspaceId,
    generateSyncSecret,
    isValidSyncSecretInput,
    normalizeSyncSecret,
  } = await import('./syncKey');

  const secret = generateSyncSecret(24);
  assert.ok(isValidSyncSecretInput(secret));
  assert.equal(secret.replace(/-/g, '').length, 24);
  assert.match(secret, /^[a-z2-9-]+$/);

  assert.equal(isValidSyncSecretInput('1234'), false);
  assert.equal(isValidSyncSecretInput('ab12#'), true);
  assert.equal(normalizeSyncSecret('  https://sankalp9090.vercel.app/?sync=abcd12-efgh34-jklm56  '), 'abcd12-efgh34-jklm56');
  assert.equal(normalizeSyncSecret('  my-secret-passcode-123  '), 'my-secret-passcode-123');

  const wid1 = await deriveWorkspaceId('AbCd12-EfGh34-JkLm56');
  const wid2 = await deriveWorkspaceId('https://sankalp9090.vercel.app/?sync=abcd12-efgh34-jklm56');
  const wid3 = await deriveWorkspaceId('different-secret-9999');

  assert.match(wid1, /^[a-f0-9]{64}$/);
  assert.equal(wid1, wid2);
  assert.notEqual(wid1, wid3);

  const url = buildSyncUrl('https://sankalp9090.vercel.app/', 'abcd12-efgh34');
  assert.equal(url, 'https://sankalp9090.vercel.app/?sync=abcd12-efgh34');
});
