import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  HeartPulse,
  Home,
  Mail,
  Pencil,
  Plus,
  Sparkles,
  Square,
  User,
  Users,
} from 'lucide-react';
import { DigestSettings, Goal, OwnerPerson, ViewId } from '../types';
import { DueTone, getDueColorTone, getGoalSection, getNextDigestSchedule } from '../utils/metrics';

interface OverviewViewProps {
  goals: Goal[];
  settings: DigestSettings;
  onCompleteGoal: (goal: Goal) => void;
  onEditGoal: (goal: Goal) => void;
  onPromoteGoal: (goal: Goal) => void;
  onAddGoalForPerson: (person: OwnerPerson) => void;
  onNavigate: (view: ViewId) => void;
}

interface BoxTheme {
  id: 'satya' | 'sai' | 'anu' | 'family';
  title: string;
  subtitle: string;
  defaultPerson: OwnerPerson;
  match: (person: OwnerPerson) => boolean;
  icon: React.ComponentType<{ className?: string }>;
  cardBorder: string;
  headerBg: string;
  headerBorder: string;
  titleColor: string;
  iconColor: string;
  addBtn: string;
}

const FOUR_BOXES: BoxTheme[] = [
  {
    id: 'satya',
    title: 'Satya',
    subtitle: 'APPSC · Work · Health',
    defaultPerson: 'Satya',
    match: (p) => p === 'Satya',
    icon: User,
    cardBorder: 'border-[#86E3C3]',
    headerBg: 'bg-gradient-to-r from-[#D1FAE5] via-[#E6FAF3] to-[#F0FDFA]',
    headerBorder: 'border-[#A7E3CE]',
    titleColor: 'text-[#064E3B]',
    iconColor: 'text-[#0D9488]',
    addBtn: 'text-[#0F5E56] bg-white/80 hover:bg-white border border-[#86E3C3]',
  },
  {
    id: 'sai',
    title: 'Sai',
    subtitle: 'SSC · Docs · Health',
    defaultPerson: 'Sai',
    match: (p) => p === 'Sai',
    icon: User,
    cardBorder: 'border-[#93C5FD]',
    headerBg: 'bg-gradient-to-r from-[#DBEAFE] via-[#EBF3FF] to-[#F0F9FF]',
    headerBorder: 'border-[#BFDBFE]',
    titleColor: 'text-[#1E3A8A]',
    iconColor: 'text-[#2563EB]',
    addBtn: 'text-[#1D4ED8] bg-white/80 hover:bg-white border border-[#93C5FD]',
  },
  {
    id: 'anu',
    title: 'Anu',
    subtitle: 'Rent · Course · Health',
    defaultPerson: 'Annapurna',
    match: (p) => p === 'Annapurna',
    icon: Home,
    cardBorder: 'border-[#FDA4AF]',
    headerBg: 'bg-gradient-to-r from-[#FFE4E6] via-[#FFF0F3] to-[#FDF2F8]',
    headerBorder: 'border-[#FECDD3]',
    titleColor: 'text-[#881337]',
    iconColor: 'text-[#E11D48]',
    addBtn: 'text-[#BE123C] bg-white/80 hover:bg-white border border-[#FDA4AF]',
  },
  {
    id: 'family',
    title: 'Family',
    subtitle: 'Insurance · Essentials · Finance',
    defaultPerson: 'Family',
    match: (p) => p === 'Family' || p === 'Finance',
    icon: Users,
    cardBorder: 'border-[#FCD34D]',
    headerBg: 'bg-gradient-to-r from-[#FEF3C7] via-[#FFF8E1] to-[#FFFBEB]',
    headerBorder: 'border-[#FDE68A]',
    titleColor: 'text-[#78350F]',
    iconColor: 'text-[#D97706]',
    addBtn: 'text-[#B45309] bg-white/80 hover:bg-white border border-[#FCD34D]',
  },
];

const SECTION_META = [
  {
    key: 'work' as const,
    label: 'Work',
    icon: Briefcase,
    headerBg: 'bg-gradient-to-r from-[#E0F2FE] to-[#EEF2FF]',
    headerBorder: 'border-[#BAE6FD]',
    iconColor: 'text-[#0369A1]',
    textColor: 'text-[#075985]',
    divider: 'divide-[#EEF4FA]',
    emptyActive: (name: string) => `No active work items for ${name}.`,
    emptyFuture: (name: string) => `No future work tasks queued for ${name}.`,
  },
  {
    key: 'health' as const,
    label: 'Health',
    icon: HeartPulse,
    headerBg: 'bg-gradient-to-r from-[#DCFCE7] to-[#ECFDF5]',
    headerBorder: 'border-[#BBF7D0]',
    iconColor: 'text-[#15803D]',
    textColor: 'text-[#166534]',
    divider: 'divide-[#ECF7F0]',
    emptyActive: (name: string) => `No separate active health checkups for ${name}.`,
    emptyFuture: (name: string) => `No future health tasks queued for ${name}.`,
  },
  {
    key: 'takecare' as const,
    label: 'Take Care',
    icon: Sparkles,
    headerBg: 'bg-gradient-to-r from-[#FEF3C7]/85 to-[#FFE4E6]/65',
    headerBorder: 'border-[#FDE68A]',
    iconColor: 'text-[#C2410C]',
    textColor: 'text-[#9A3412]',
    divider: 'divide-[#FBF3EA]',
    emptyActive: (name: string) => `All take-care items checked off for ${name}.`,
    emptyFuture: (name: string) => `No future take-care tasks queued for ${name}.`,
  },
];

const DUE_TONE_CLASSES: Record<DueTone, string> = {
  crimson: 'bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA]',
  amber: 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]',
  sky: 'bg-[#DBEAFE] text-[#1E40AF] border border-[#BFDBFE]',
  emerald: 'bg-[#CCFBF1] text-[#115E59] border border-[#99F6E4]',
};

const OWNER_SHORT: Record<OwnerPerson, string> = {
  Satya: 'Satya',
  Sai: 'Sai',
  Annapurna: 'Anu',
  Family: 'Family',
  Finance: 'Finance',
};

const OWNER_TEXT_CLASS: Record<OwnerPerson, string> = {
  Satya: 'text-[#0F766E]',
  Sai: 'text-[#1D4ED8]',
  Annapurna: 'text-[#BE123C]',
  Family: 'text-[#B45309]',
  Finance: 'text-[#B45309]',
};

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, planned: 3 };

function sortGoals(list: Goal[]): Goal[] {
  return [...list].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
}

function DueTag({ goal }: { goal: Goal }) {
  const tone = getDueColorTone(goal);
  const label = goal.targetLabel || (goal.priority === 'urgent' ? 'Urgent' : '');
  if (!label) return null;
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-mono font-medium leading-none whitespace-nowrap ${DUE_TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  );
}

interface TaskRowProps {
  goal: Goal;
  showOwner?: boolean;
  showPromote?: boolean;
  onComplete: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onPromote: (goal: Goal) => void;
}

export function TaskRow({
  goal,
  showOwner = false,
  showPromote = false,
  onComplete,
  onEdit,
  onPromote,
}: TaskRowProps) {
  return (
    <li className="px-3.5 py-2 flex items-start gap-2.5 hover:bg-black/[0.02] transition-colors group">
      {showPromote && goal.status === 'future' ? (
        <button
          type="button"
          onClick={() => onPromote(goal)}
          aria-label={`Move "${goal.title}" to active`}
          title="Move to active"
          className="mt-0.5 text-[#4338CA] hover:text-[#312E81] bg-[#EEF2FF] hover:bg-[#E0E7FF] rounded p-0.5 shrink-0 transition-colors"
        >
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onComplete(goal)}
          aria-label={`Check off "${goal.title}"`}
          className="mt-0.5 text-[#8A98A8] hover:text-[#157347] transition-colors shrink-0 p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E56]"
        >
          <Square className="w-4 h-4" aria-hidden="true" />
        </button>
      )}

      <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 leading-snug">
        <span className="text-[13px] font-medium text-[#16202A] break-words">
          {goal.title}
        </span>
        <span className="inline-flex flex-wrap items-center gap-1.5 shrink-0">
          {showOwner && (
            <span className={`text-[11px] font-semibold ${OWNER_TEXT_CLASS[goal.ownerPerson]}`}>
              {OWNER_SHORT[goal.ownerPerson]}
            </span>
          )}
          <DueTag goal={goal} />
          {goal.progressScore > 0 && (
            <span className="text-[11px] font-mono font-semibold text-[#0F5E56] tabular-nums">
              {goal.progressScore}/100
            </span>
          )}
          {goal.status === 'future' && !showOwner && (
            <span className="text-[10.5px] font-medium text-[#4338CA]">Upcoming</span>
          )}
        </span>
      </div>

      <div className="flex items-center gap-0.5 shrink-0 opacity-65 group-hover:opacity-100">
        {!showPromote && goal.status === 'future' && (
          <button
            type="button"
            onClick={() => onPromote(goal)}
            aria-label={`Move "${goal.title}" to active`}
            title="Move to active"
            className="p-1 rounded text-[#0F5E56] hover:bg-[#E9F3F1]"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onEdit(goal)}
          aria-label={`Edit "${goal.title}"`}
          className="p-1 rounded text-[#6B7A8A] hover:text-[#16202A] hover:bg-black/5"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      </div>
    </li>
  );
}

export function OverviewView({
  goals,
  settings,
  onCompleteGoal,
  onEditGoal,
  onPromoteGoal,
  onAddGoalForPerson,
  onNavigate,
}: OverviewViewProps) {
  const [showFutureByBox, setShowFutureByBox] = useState<Record<string, boolean>>({});
  const schedule = getNextDigestSchedule(new Date(), settings);

  const grouped = useMemo(() => {
    const map: Record<
      string,
      {
        active: { health: Goal[]; work: Goal[]; takecare: Goal[] };
        future: { health: Goal[]; work: Goal[]; takecare: Goal[] };
        futureCount: number;
      }
    > = {};

    for (const box of FOUR_BOXES) {
      const boxGoals = goals.filter((g) => box.match(g.ownerPerson));
      const activeList = sortGoals(boxGoals.filter((g) => g.status === 'active'));
      const futureList = sortGoals(boxGoals.filter((g) => g.status === 'future'));
      map[box.id] = {
        active: {
          health: activeList.filter((g) => getGoalSection(g) === 'health'),
          work: activeList.filter((g) => getGoalSection(g) === 'work'),
          takecare: activeList.filter((g) => getGoalSection(g) === 'takecare'),
        },
        future: {
          health: futureList.filter((g) => getGoalSection(g) === 'health'),
          work: futureList.filter((g) => getGoalSection(g) === 'work'),
          takecare: futureList.filter((g) => getGoalSection(g) === 'takecare'),
        },
        futureCount: futureList.length,
      };
    }
    return map;
  }, [goals]);

  const toggleFuture = (boxId: string) => {
    setShowFutureByBox((prev) => ({ ...prev, [boxId]: !prev[boxId] }));
  };

  return (
    <div className="space-y-4">
      {/* Clean Page Header + Subtle Color Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#16202A]">
            Overall Tasks
          </h1>
          <div
            aria-label="Due date color guide"
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#4B5B6B]"
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
              Jan 10 / Urgent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" aria-hidden="true" />
              Feb / Soon
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
              Mar / Upcoming
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#0F766E]" aria-hidden="true" />
              Daily / Ongoing
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {schedule.isDailyDueToday && (
            <button
              type="button"
              onClick={() => onNavigate('digests')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F5E56] bg-white/90 hover:bg-[#E6FAF3] border border-[#A7E3CE] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              Digest due today
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('dueby')}
            className="text-xs font-semibold text-[#6D28D9] hover:text-[#4C1D95] hover:underline whitespace-nowrap shrink-0"
          >
            View Due By
          </button>
          <button
            type="button"
            onClick={() => onNavigate('done')}
            className="text-xs font-semibold text-[#4B5B6B] hover:text-[#0F5E56] hover:underline whitespace-nowrap shrink-0"
          >
            View Done Archive
          </button>
        </div>
      </div>

      {/* 4 Person/Family Boxes — Segregated into Health, Work & Take Care */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {FOUR_BOXES.map((box) => {
          const Icon = box.icon;
          const data = grouped[box.id];
          const showingFuture = Boolean(showFutureByBox[box.id]);

          return (
            <section
              key={box.id}
              aria-labelledby={`box-heading-${box.id}`}
              className={`bg-white/92 backdrop-blur-sm border ${box.cardBorder} rounded-2xl flex flex-col overflow-hidden shadow-[0_6px_24px_-12px_rgba(15,94,86,0.16)]`}
            >
              {/* Colored Box Header */}
              <div
                className={`px-4 py-2.5 border-b ${box.headerBorder} ${box.headerBg} flex items-center justify-between gap-2`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${box.iconColor}`} aria-hidden="true" />
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                    <h2
                      id={`box-heading-${box.id}`}
                      className={`font-display text-lg font-semibold ${box.titleColor}`}
                    >
                      {box.title}
                    </h2>
                    <span className="text-[11px] text-[#4B5B6B]">{box.subtitle}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {data.futureCount > 0 && (
                    <button
                      type="button"
                      onClick={() => toggleFuture(box.id)}
                      className="px-2 py-1 text-[11px] font-medium text-[#3E4E5E] bg-white/80 hover:bg-white border border-black/10 rounded-md transition-colors whitespace-nowrap"
                    >
                      {showingFuture ? 'Show active' : `Future (${data.futureCount})`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddGoalForPerson(box.defaultPerson)}
                    aria-label={`Add task for ${box.title}`}
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-lg transition-colors ${box.addBtn}`}
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Three Clear Sections: Health, Work, Take Care */}
              <div className="flex-1 flex flex-col">
                {SECTION_META.map((sec, idx) => {
                  const SecIcon = sec.icon;
                  const list = showingFuture ? data.future[sec.key] : data.active[sec.key];
                  return (
                    <div
                      key={sec.key}
                      className={`${idx > 0 ? 'border-t border-[#E6ECEF]' : ''} ${
                        idx === SECTION_META.length - 1 ? 'flex-1 flex flex-col' : ''
                      }`}
                    >
                      <div
                        className={`px-3.5 py-1.5 ${sec.headerBg} border-b ${sec.headerBorder} flex items-center gap-1.5`}
                      >
                        <SecIcon className={`w-3.5 h-3.5 ${sec.iconColor}`} aria-hidden="true" />
                        <h3
                          className={`text-[11px] font-semibold tracking-wide uppercase ${sec.textColor}`}
                        >
                          {sec.label}
                        </h3>
                      </div>
                      <ul
                        className={`divide-y ${sec.divider} ${
                          idx === SECTION_META.length - 1 ? 'flex-1' : ''
                        }`}
                      >
                        {list.length === 0 ? (
                          <li className="px-3.5 py-2 text-xs text-[#6B7A8A] italic">
                            {showingFuture ? sec.emptyFuture(box.title) : sec.emptyActive(box.title)}
                          </li>
                        ) : (
                          list.map((goal) => (
                            <TaskRow
                              key={goal.id}
                              goal={goal}
                              onComplete={onCompleteGoal}
                              onEdit={onEditGoal}
                              onPromote={onPromoteGoal}
                            />
                          ))
                        )}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
