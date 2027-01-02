import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CHECKPOINT_SETS,
  SUBJECTS,
  UPDATED_AT,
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
  onSetExamGoal: (examDate: string, examLabel: string) => void;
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
  onSetExamGoal,
}: HomeViewProps) {
  const [subject, setSubject] = useState<SubjectId>('mayuan');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>({});
  const [editingGoal, setEditingGoal] = useState(false);
  const [draftDate, setDraftDate] = useState(state.examDate);
  const [draftLabel, setDraftLabel] = useState(state.examLabel);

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

  const allChapterNames = useMemo(() => chapterGroups.map(([name]) => name), [chapterGroups]);
  const allCollapsed =
    allChapterNames.length > 0 && allChapterNames.every((name) => collapsedChapters[name]);

  const toggleChapter = (name: string) => {
    setCollapsedChapters((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const toggleAllChapters = () => {
    if (allCollapsed) {
      setCollapsedChapters({});
    } else {
      const next: Record<string, boolean> = {};
      for (const name of allChapterNames) next[name] = true;
      setCollapsedChapters(next);
    }
  };

  return (
    <main className="page-container">
      <header className="home-header">
        <div>
          <div className="eyebrow">2027–2028 考研政治</div>
          <h1 className="home-title">随身研习</h1>
        </div>
        <div className="home-meta">
          <div>
            已同步 <strong>{UPDATED_AT.slice(5).replace('-', '月')}日</strong>
          </div>
          <div>基础过关 {CHECKPOINT_SETS.length} 节</div>
        </div>
      </header>

      <section className="almanac-card" aria-label="考研倒计时与每日学习热力图">
        <div className="countdown-row">
          <div>
            <div className="countdown-label-line">
              <span>距离 {state.examLabel}</span>
              <button
                type="button"
                className="countdown-edit-link"
                onClick={() => {
                  setDraftDate(state.examDate);
                  setDraftLabel(state.examLabel);
                  setEditingGoal((v) => !v);
                }}
              >
                {editingGoal ? '收起' : '改期'}
              </button>
            </div>
            <div className="countdown-date">{state.examDate.replace(/-/g, '.')}</div>
          </div>
          <div className="countdown-figure">
            <span className="countdown-days">{daysLeft}</span>
            <span className="countdown-unit">天</span>
          </div>
        </div>

        {editingGoal && (
          <div className="countdown-editor">
            <input
              type="text"
              className="inline-input text"
              value={draftLabel}
              placeholder="目标名称"
              onChange={(e) => setDraftLabel(e.target.value)}
            />
            <input
              type="date"
              className="inline-input date"
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
            />
            <button
              type="button"
              className="text-action primary"
              onClick={() => {
                onSetExamGoal(draftDate, draftLabel);
                setEditingGoal(false);
              }}
            >
              保存
            </button>
          </div>
        )}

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
              <div className="pk-strip-sub">
                输入共同暗号，每日与每周实时比拼研习分、刷题正确率与坚持天数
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
                  : '平局 ›'}
              </span>
            </div>
            <div className="pk-mini-tug" aria-hidden="true">
              <div className="pk-mini-tug-me" style={{ width: `${ratio}%` }} />
            </div>
          </button>
        );
      })()}

      {state.lastSession && (
        <button
          type="button"
          className="resume-strip"
          onClick={() => {
            if (!state.lastSession) return;
            if (state.lastSession.kind === 'lecture') {
              onOpenLecture(state.lastSession.id);
            } else {
              onOpenSet(state.lastSession.id, state.lastSession.mode);
            }
          }}
        >
          <div>
            <div className="resume-label">继续上次研习</div>
            <p className="resume-title">{state.lastSession.label}</p>
            <div className="resume-sub">{state.lastSession.sublabel}</div>
          </div>
          <ChevronRight size={18} className="resume-arrow" />
        </button>
      )}

      <div className="tab-strip" role="tablist" aria-label="学科筛选">
        {SUBJECTS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={subject === s.id}
            className={`tab-btn${subject === s.id ? ' active' : ''}${s.available ? '' : ' locked'}`}
            onClick={() => setSubject(s.id)}
          >
            {s.shortName}
          </button>
        ))}
      </div>

      {!activeSubject?.available ? (
        <div className="empty-state">
          《{activeSubject?.name}》资料尚未录入。
          <br />
          在电脑端放入对应讲义与题库后，同步即可点亮。
        </div>
      ) : (
        <>
          <div className="metrics-row">
            <div className="metrics-stats">
              <span>
                <b>{answeredCount}</b>/{allSubjectQuestions.length} 过关题
              </span>
              <span>
                <b>{accuracy === null ? '—' : `${accuracy}%`}</b> 正确率
              </span>
              <span>
                <b>{state.wrongIds.length}</b> 待回顾
              </span>
            </div>
            {state.wrongIds.length > 0 && (
              <button type="button" className="metrics-link" onClick={onOpenReview}>
                看错题
              </button>
            )}
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="search-bar compact">
            <Search size={15} color="var(--ink-tertiary)" />
            <input
              type="search"
              className="search-input"
              placeholder="快速定位考点编号、章节或标题…"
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

          <div className="filter-row">
            <div className="filter-links">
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
                  className={`filter-link${filter === f.id ? ' active' : ''}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {chapterGroups.length > 0 && (
              <button type="button" className="text-action" onClick={toggleAllChapters}>
                {allCollapsed ? '全部展开' : '全部收起'}
              </button>
            )}
          </div>

          {chapterGroups.length === 0 ? (
            <div className="empty-state">
              当前筛选条件下暂无匹配的基础预习考点。
            </div>
          ) : (
            chapterGroups.map(([chapterName, sets]) => {
              const isCollapsed = !trimmed && Boolean(collapsedChapters[chapterName]);
              const completedInChapter = sets.filter((set) =>
                set.questions.every((q) => Boolean(state.attempts[q.id]))
              ).length;
              const range =
                sets.length > 1
                  ? `${sets[0].code}–${sets[sets.length - 1].code}`
                  : sets[0].code;

              return (
                <section key={chapterName} className="chapter-block">
                  <button
                    type="button"
                    className="chapter-toggle"
                    aria-expanded={!isCollapsed}
                    onClick={() => toggleChapter(chapterName)}
                  >
                    <span className="chapter-toggle-left">
                      {isCollapsed ? (
                        <ChevronRight size={15} color="var(--ink-tertiary)" />
                      ) : (
                        <ChevronDown size={15} color="var(--ink-tertiary)" />
                      )}
                      <span className="chapter-toggle-title">{chapterName}</span>
                    </span>
                    <span
                      className={`chapter-toggle-meta${
                        completedInChapter === sets.length ? ' done' : ''
                      }`}
                    >
                      {range} · {completedInChapter}/{sets.length}
                    </span>
                  </button>

                  {!isCollapsed && (
                    <div className="toc-list" style={{ marginBottom: 0 }}>
                      {sets.map((set) => {
                        const done = set.questions.filter((q) =>
                          Boolean(state.attempts[q.id])
                        ).length;
                        const right = set.questions.filter(
                          (q) => state.attempts[q.id]?.isCorrect
                        ).length;
                        const allDone = done === set.questions.length;
                        const lectureRead = set.lectureId
                          ? state.readLectures.includes(set.lectureId)
                          : false;

                        return (
                          <div key={set.id} className="toc-row">
                            <div className={`toc-code${allDone ? ' done' : ''}`}>
                              {set.code}
                            </div>
                            <div className="toc-main">
                              <button
                                type="button"
                                className="toc-title-btn"
                                onClick={() => onOpenSet(set.id, 'practice')}
                              >
                                <h3 className="toc-title">{set.title}</h3>
                                <div className="toc-sub">
                                  <span>{set.questions.length} 题</span>
                                  {done > 0 ? (
                                    <span
                                      className={allDone && right === done ? 'done-text' : ''}
                                    >
                                      已做 {done}/{set.questions.length} · 对 {right}
                                    </span>
                                  ) : (
                                    <span>未开始</span>
                                  )}
                                  {lectureRead && (
                                    <span className="done-text">已读讲义</span>
                                  )}
                                </div>
                              </button>
                            </div>
                            <div className="toc-actions">
                              {set.lectureId && (
                                <button
                                  type="button"
                                  className="text-action"
                                  onClick={() => onOpenLecture(set.lectureId!)}
                                >
                                  讲义
                                </button>
                              )}
                              <button
                                type="button"
                                className="text-action primary"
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
            })
          )}
        </>
      )}
    </main>
  );
}
