import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CHECKPOINT_SETS,
  SUBJECTS,
  getPartnerSeat,
  type PkRoomState,
  type QuestionSet,
  type StudyMode,
  type SubjectId,
} from '../data';
import { getLocalDateKey, type StudyState } from '../store/useStudyStore';
import { StudyHeatmap } from './StudyHeatmap';

interface HomeViewProps {
  state: StudyState;
  pkRoom: PkRoomState | null;
  onOpenLecture: (lectureId: string) => void;
  onOpenSet: (setId: string, mode?: StudyMode, startIndex?: number) => void;
  onOpenReview: () => void;
  onOpenPk: () => void;
}

type StatusFilter = 'all' | 'todo' | 'done' | 'wrong';

function getDaysRemaining(targetDateStr: string): number {
  const parts = targetDateStr.split('-').map(Number);
  if (parts.length !== 3) return 0;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.max(0, Math.ceil((target.getTime() - today.getTime()) / 86400000));
}

export function HomeView({
  state,
  pkRoom,
  onOpenLecture,
  onOpenSet,
  onOpenReview,
  onOpenPk,
}: HomeViewProps) {
  const [subject, setSubject] = useState<SubjectId>('mayuan');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [expandedChapter, setExpandedChapter] = useState<string | null>(null);

  const subjectCheckpoints = useMemo(
    () => CHECKPOINT_SETS.filter((s) => s.subject === subject),
    [subject]
  );

  const allSubjectQuestions = useMemo(
    () => subjectCheckpoints.flatMap((s) => s.questions),
    [subjectCheckpoints]
  );

  const answeredCount = allSubjectQuestions.filter((q) => Boolean(state.attempts[q.id])).length;
  const correctCount = allSubjectQuestions.filter((q) => state.attempts[q.id]?.isCorrect).length;
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : null;
  const progressPct = Math.round(
    (answeredCount / Math.max(1, allSubjectQuestions.length)) * 100
  );

  const activeSubject = SUBJECTS.find((s) => s.id === subject);
  const daysLeft = getDaysRemaining(state.examDate);
  const trimmed = query.trim().toLowerCase();

  const chapterGroups = useMemo(() => {
    const wrongSet = new Set(state.wrongIds);
    const filtered = subjectCheckpoints.filter((set) => {
      const done = set.questions.filter((q) => Boolean(state.attempts[q.id])).length;
      const allDone = done === set.questions.length;
      const hasWrong = set.questions.some((q) => wrongSet.has(q.id));

      if (filter === 'todo' && allDone) return false;
      if (filter === 'done' && !allDone) return false;
      if (filter === 'wrong' && !hasWrong) return false;

      if (trimmed) {
        const hay = `${set.code} ${set.chapter ?? ''} ${set.title} ${set.subtitle}`.toLowerCase();
        if (!hay.includes(trimmed)) return false;
      }
      return true;
    });

    const grouped = new Map<string, QuestionSet[]>();
    for (const set of filtered) {
      const ch = set.chapter ?? '未分章';
      const list = grouped.get(ch) ?? [];
      list.push(set);
      grouped.set(ch, list);
    }
    return Array.from(grouped.entries());
  }, [subjectCheckpoints, state.attempts, state.wrongIds, filter, trimmed]);

  const toggleChapter = (name: string) => {
    setExpandedChapter((prev) => (prev === name ? null : name));
  };

  return (
    <main className="page-container home-page">
      <section className="almanac-card" aria-label="考研倒计时与每日学习热力图">
        <div className="countdown-row">
          <div>
            <div className="countdown-label-line">距离 {state.examLabel}</div>
            <div className="countdown-date">{state.examDate.replace(/-/g, '.')}</div>
          </div>
          <div className="countdown-figure">
            <span className="countdown-days">{daysLeft}</span>
            <span className="countdown-unit">天</span>
          </div>
        </div>

        <StudyHeatmap dailyActivity={state.dailyActivity} />
      </section>

      {(() => {
        const cfg = state.pkConfig;
        const todayKey = getLocalDateKey();
        const myXp = state.dailyActivity[todayKey]?.xp ?? 0;
        if (!cfg) {
          return (
            <button type="button" className="pk-strip" onClick={onOpenPk}>
              <div className="pk-strip-top">
                <span className="pk-strip-title">双人 PK 排行榜</span>
                <span className="pk-strip-cta">绑定搭子 ›</span>
              </div>
            </button>
          );
        }
        const partnerSeat = getPartnerSeat(cfg.seat);
        const partnerMember = pkRoom?.members.find((m) => m.seat === partnerSeat);
        const partnerXp =
          pkRoom?.daily_stats.find(
            (s) => s.seat === partnerSeat && s.study_date === todayKey
          )?.xp ?? 0;
        const total = myXp + partnerXp;
        const ratio = total > 0 ? Math.max(8, Math.min(92, (myXp / total) * 100)) : 50;
        const diff = myXp - partnerXp;
        return (
          <button type="button" className="pk-strip" onClick={onOpenPk}>
            <div className="pk-strip-top">
              <span className="pk-strip-title">
                今日对决 · {cfg.nickname}{' '}
                <strong className="pk-strip-score me">{myXp}</strong>
                <span className="pk-strip-vs">:</span>
                <strong className="pk-strip-score partner">{partnerXp}</strong>{' '}
                {partnerMember?.nickname ?? '搭子'}
              </span>
              <span className="pk-strip-cta">
                {!partnerMember
                  ? '待加入 ›'
                  : diff > 0
                  ? `领先 ${diff} ›`
                  : diff < 0
                  ? `落后 ${Math.abs(diff)} ›`
                  : '看榜单 ›'}
              </span>
            </div>
            <div className="pk-mini-tug" aria-hidden="true">
              <div className="pk-mini-tug-me" style={{ width: `${ratio}%` }} />
            </div>
          </button>
        );
      })()}

      <section className="study-zone" aria-label="基础预习刷题">
        <div className="tab-strip study-tabs" role="tablist" aria-label="学科筛选">
          {SUBJECTS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={subject === s.id}
              className={`tab-btn${subject === s.id ? ' active' : ''}${s.available ? '' : ' locked'}`}
              onClick={() => {
                setSubject(s.id);
                setExpandedChapter(null);
              }}
            >
              {s.shortName}
            </button>
          ))}
        </div>

        {!activeSubject?.available ? (
          <div className="empty-state">
            《{activeSubject?.name}》资料尚未录入。
          </div>
        ) : (
          <>
            <div className="metrics-row compact-metrics">
              <div className="metrics-stats">
                <span>
                  <b>{answeredCount}</b>/{allSubjectQuestions.length} 已练
                </span>
                <span>
                  <b>{accuracy === null ? '—' : `${accuracy}%`}</b> 正确率
                </span>
              </div>
              {state.wrongIds.length > 0 && (
                <button type="button" className="action-pill-ghost small" onClick={onOpenReview}>
                  错题 {state.wrongIds.length}
                </button>
              )}
            </div>
            <div className="progress-track compact-progress">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="search-bar compact bordered">
              <Search size={15} color="var(--ink-tertiary)" />
              <input
                type="search"
                className="search-input"
                placeholder="搜考点编号、章节或标题…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => setQuery('')}
                  style={{ color: 'var(--ink-tertiary)', display: 'flex' }}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="chip-row" role="group" aria-label="考点状态筛选">
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'todo', label: '未完成' },
                  { id: 'done', label: '已完成' },
                  { id: 'wrong', label: '有错题' },
                ] as { id: StatusFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`chip-btn${filter === f.id ? ' active' : ''}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {chapterGroups.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 16px' }}>
                当前筛选下暂无考点。
              </div>
            ) : (
              <div className="chapter-stack">
                {chapterGroups.map(([chapterName, sets]) => {
                  const isOpen = Boolean(trimmed) || expandedChapter === chapterName;
                  const completedInChapter = sets.filter((set) =>
                    set.questions.every((q) => Boolean(state.attempts[q.id]))
                  ).length;
                  const range =
                    sets.length > 1
                      ? `${sets[0].code}–${sets[sets.length - 1].code}`
                      : sets[0].code;

                  return (
                    <section
                      key={chapterName}
                      className={`chapter-panel${isOpen ? ' open' : ''}`}
                    >
                      <button
                        type="button"
                        className="chapter-panel-head"
                        aria-expanded={isOpen}
                        onClick={() => toggleChapter(chapterName)}
                      >
                        <span className="chapter-panel-left">
                          {isOpen ? (
                            <ChevronDown size={16} className="chapter-chevron open" />
                          ) : (
                            <ChevronRight size={16} className="chapter-chevron" />
                          )}
                          <span className="chapter-panel-title">{chapterName}</span>
                        </span>
                        <span
                          className={`chapter-panel-badge${
                            completedInChapter === sets.length ? ' done' : ''
                          }`}
                        >
                          {range} · {completedInChapter}/{sets.length}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="compact-list">
                          {sets.map((set) => {
                            const done = set.questions.filter((q) =>
                              Boolean(state.attempts[q.id])
                            ).length;
                            const right = set.questions.filter(
                              (q) => state.attempts[q.id]?.isCorrect
                            ).length;
                            const allDone = done === set.questions.length;

                            return (
                              <div key={set.id} className="compact-row">
                                <span className={`compact-code${allDone ? ' done' : ''}`}>
                                  {set.code}
                                </span>
                                <div className="compact-main">
                                  <div className="compact-title">{set.title}</div>
                                  <div className="compact-sub">
                                    {done > 0
                                      ? `${done}/${set.questions.length}题 · 对${right}`
                                      : `${set.questions.length}题`}
                                  </div>
                                </div>
                                <div className="compact-actions">
                                  {set.lectureId && (
                                    <button
                                      type="button"
                                      className="action-pill-ghost"
                                      onClick={() => onOpenLecture(set.lectureId!)}
                                    >
                                      讲义
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="action-pill-solid"
                                    onClick={() => onOpenSet(set.id, 'practice')}
                                  >
                                    {done > 0 && !allDone ? '继续' : '刷题'}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
