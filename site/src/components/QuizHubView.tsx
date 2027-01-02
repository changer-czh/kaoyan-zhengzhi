import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  QUIZ_SETS,
  SUBJECTS,
  getPartnerSeat,
  type PkRoomState,
  type QuestionSet,
  type StudyMode,
  type SubjectId,
} from '../data';
import type { StudyState } from '../store/useStudyStore';

interface QuizHubViewProps {
  state: StudyState;
  pkRoom: PkRoomState | null;
  onOpenSet: (setId: string, mode?: StudyMode, startIndex?: number) => void;
}

type QuizFilter = 'all' | 'untested' | 'improve' | 'perfect';

export function QuizHubView({ state, pkRoom, onOpenSet }: QuizHubViewProps) {
  const [subject, setSubject] = useState<'all' | SubjectId>('all');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<QuizFilter>('all');

  const trimmed = query.trim().toLowerCase();

  const stats = useMemo(() => {
    const testedScores = QUIZ_SETS.map((q) => state.quizBestScores[q.id]).filter(
      (v): v is number => v !== undefined
    );
    const totalQuestions = QUIZ_SETS.reduce((sum, q) => sum + q.questions.length, 0);
    const avgScore =
      testedScores.length > 0
        ? Math.round(testedScores.reduce((a, b) => a + b, 0) / testedScores.length)
        : null;
    return {
      testedCount: testedScores.length,
      totalSets: QUIZ_SETS.length,
      totalQuestions,
      avgScore,
    };
  }, [state.quizBestScores]);

  const stageGroups = useMemo(() => {
    const filtered = QUIZ_SETS.filter((quiz) => {
      if (subject !== 'all' && quiz.subject !== subject) return false;
      const best = state.quizBestScores[quiz.id];
      if (filter === 'untested' && best !== undefined) return false;
      if (filter === 'improve' && (best === undefined || best >= 100)) return false;
      if (filter === 'perfect' && best !== 100) return false;

      if (trimmed) {
        const hay = [
          quiz.code,
          quiz.title,
          quiz.stage ?? '',
          quiz.rangeLabel ?? '',
          quiz.date ?? '',
          ...quiz.questions.map((q) => `${q.examTag ?? ''} ${q.stem}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(trimmed)) return false;
      }
      return true;
    });

    const grouped = new Map<string, QuestionSet[]>();
    for (const quiz of filtered) {
      const key = quiz.stage ?? '综合周测';
      const list = grouped.get(key) ?? [];
      list.push(quiz);
      grouped.set(key, list);
    }
    return Array.from(grouped.entries());
  }, [subject, state.quizBestScores, filter, trimmed]);

  const subjectLocked =
    subject !== 'all' && !SUBJECTS.find((s) => s.id === subject)?.available;

  return (
    <main className="page-container">
      <header className="home-header">
        <div>
          <div className="eyebrow">历年真题 · 阶段检验</div>
          <h1 className="home-title">周测演练</h1>
        </div>
        <div className="home-meta">
          <div>
            已测 <strong>{stats.testedCount}</strong>/{stats.totalSets} 套
          </div>
          <div>共 {stats.totalQuestions} 道真题</div>
        </div>
      </header>

      <div className="metrics-row">
        <div className="metrics-stats">
          <span>
            <b>{stats.testedCount}</b>/{stats.totalSets} 已完成
          </span>
          <span>
            <b>{stats.avgScore === null ? '—' : `${stats.avgScore}%`}</b> 平均最高分
          </span>
          <span>
            <b>{stats.totalQuestions}</b> 真题总量
          </span>
        </div>
      </div>
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{
            width: `${Math.round(
              (stats.testedCount / Math.max(1, stats.totalSets)) * 100
            )}%`,
          }}
        />
      </div>

      <div className="tab-strip" role="tablist" aria-label="周测学科筛选">
        <button
          type="button"
          role="tab"
          aria-selected={subject === 'all'}
          className={`tab-btn${subject === 'all' ? ' active' : ''}`}
          onClick={() => setSubject('all')}
        >
          全部
        </button>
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

      {subjectLocked ? (
        <div className="empty-state">
          该学科暂未录入周测真题。
          <br />
          放入新周测文件并同步后会自动出现在这里。
        </div>
      ) : (
        <>
          <div className="search-bar compact bordered">
            <Search size={15} color="var(--ink-tertiary)" />
            <input
              type="search"
              className="search-input"
              placeholder="搜索周次、考点范围、真题年份或题干…"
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

          <div className="chip-row" role="group" aria-label="周测状态筛选">
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'untested', label: '未测' },
                { id: 'improve', label: '待提升' },
                { id: 'perfect', label: '已满分' },
              ] as { id: QuizFilter; label: string }[]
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

          {stageGroups.length === 0 ? (
            <div className="empty-state">当前筛选条件下暂无匹配周测。</div>
          ) : (
            stageGroups.map(([stageName, quizzes]) => (
              <section key={stageName} className="chapter-panel open" style={{ marginBottom: 16 }}>
                <div className="chapter-panel-head" style={{ cursor: 'default' }}>
                  <span className="chapter-panel-title">{stageName}</span>
                  <span className="chapter-panel-badge">{quizzes.length} 套</span>
                </div>
                <div className="compact-list">
                  {quizzes.map((quiz) => {
                    const done = quiz.questions.filter((q) =>
                      Boolean(state.attempts[q.id])
                    ).length;
                    const singleCount = quiz.questions.filter(
                      (q) => q.type === 'single'
                    ).length;
                    const multiCount = quiz.questions.filter(
                      (q) => q.type === 'multiple'
                    ).length;
                    const best = state.quizBestScores[quiz.id];
                    const partnerMember = state.pkConfig
                      ? pkRoom?.members.find(
                          (m) => m.seat === getPartnerSeat(state.pkConfig!.seat)
                        )
                      : undefined;
                    const partnerBest = partnerMember?.quiz_scores?.[quiz.id];

                    return (
                      <div key={quiz.id} className="compact-row">
                        <span className="compact-code seal">{quiz.code}</span>
                        <div className="compact-main">
                          <div className="compact-title">{quiz.title}</div>
                          <div className="compact-sub">
                            {quiz.rangeLabel ? `考点 ${quiz.rangeLabel}` : ''}
                            {` · 单${singleCount} 多${multiCount}`}
                            {best !== undefined ? ` · 我${best}%` : done > 0 ? ` · 练${done}` : ''}
                            {partnerBest !== undefined && partnerMember
                              ? ` · ${partnerMember.nickname}${partnerBest}%`
                              : ''}
                          </div>
                        </div>
                        <div className="compact-actions">
                          <button
                            type="button"
                            className="action-pill-ghost"
                            onClick={() => onOpenSet(quiz.id, 'practice', 0)}
                          >
                            刷题
                          </button>
                          <button
                            type="button"
                            className="action-pill-solid"
                            onClick={() => onOpenSet(quiz.id, 'exam', 0)}
                          >
                            {best !== undefined ? '再测' : '模拟'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </>
      )}
    </main>
  );
}
