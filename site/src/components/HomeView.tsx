import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import {
  ALL_QUESTIONS,
  CHECKPOINT_SETS,
  QUIZ_SETS,
  SUBJECTS,
  UPDATED_AT,
  type StudyMode,
  type SubjectId,
} from '../data';
import type { StudyState } from '../store/useStudyStore';

interface HomeViewProps {
  state: StudyState;
  onOpenLecture: (lectureId: string) => void;
  onOpenSet: (setId: string, mode?: StudyMode, startIndex?: number) => void;
  onOpenReview: () => void;
}

export function HomeView({
  state,
  onOpenLecture,
  onOpenSet,
  onOpenReview,
}: HomeViewProps) {
  const [subject, setSubject] = useState<SubjectId>('mayuan');

  const answeredCount = ALL_QUESTIONS.filter((q) => Boolean(state.attempts[q.id])).length;
  const correctCount = ALL_QUESTIONS.filter((q) => state.attempts[q.id]?.isCorrect).length;
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : null;
  const progressPct = Math.round((answeredCount / Math.max(1, ALL_QUESTIONS.length)) * 100);

  const activeSubject = SUBJECTS.find((s) => s.id === subject);

  return (
    <main className="page-container">
      <header className="home-header">
        <div>
          <div className="eyebrow">2027 考研政治</div>
          <h1 className="home-title">随身研习</h1>
        </div>
        <div className="home-meta">
          <div>
            已同步 <strong>{UPDATED_AT.slice(5).replace('-', '月')}日</strong>
          </div>
          <div>
            共 {ALL_QUESTIONS.length} 题 · 8 节讲义
          </div>
        </div>
      </header>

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
                <b>{answeredCount}</b>/{ALL_QUESTIONS.length} 已练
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

          <section aria-labelledby="sec-checkpoints">
            <div className="section-head">
              <h2 id="sec-checkpoints" className="section-title">
                基础预习
              </h2>
              <span className="section-hint">马原 001–008</span>
            </div>
            <div className="toc-list">
              {CHECKPOINT_SETS.map((set) => {
                const done = set.questions.filter((q) => Boolean(state.attempts[q.id])).length;
                const right = set.questions.filter((q) => state.attempts[q.id]?.isCorrect).length;
                const allDone = done === set.questions.length;
                const lectureRead = set.lectureId
                  ? state.readLectures.includes(set.lectureId)
                  : false;

                return (
                  <div key={set.id} className="toc-row">
                    <div className={`toc-code${allDone ? ' done' : ''}`}>{set.code}</div>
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
                            <span className={allDone && right === done ? 'done-text' : ''}>
                              已做 {done}/{set.questions.length} · 对 {right}
                            </span>
                          ) : (
                            <span>未开始</span>
                          )}
                          {lectureRead && <span className="done-text">已读讲义</span>}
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
          </section>

          <section aria-labelledby="sec-quizzes">
            <div className="section-head">
              <h2 id="sec-quizzes" className="section-title">
                周测演练
              </h2>
              <span className="section-hint">全真题 · 模拟交卷</span>
            </div>
            <div className="toc-list">
              {QUIZ_SETS.map((quiz) => {
                const done = quiz.questions.filter((q) => Boolean(state.attempts[q.id])).length;
                const best = state.quizBestScores[quiz.id];

                return (
                  <div key={quiz.id} className="toc-row">
                    <div className="toc-code quiz">{quiz.code}</div>
                    <div className="toc-main">
                      <button
                        type="button"
                        className="toc-title-btn"
                        onClick={() => onOpenSet(quiz.id, 'exam', 0)}
                      >
                        <h3 className="toc-title">{quiz.title}</h3>
                        <div className="toc-sub">
                          <span>考点 {quiz.rangeLabel}</span>
                          <span>{quiz.questions.length} 道真题</span>
                          {best !== undefined ? (
                            <span className={best >= 80 ? 'done-text' : 'warn-text'}>
                              最高 {best}%
                            </span>
                          ) : done > 0 ? (
                            <span>已练 {done}/{quiz.questions.length}</span>
                          ) : null}
                        </div>
                      </button>
                    </div>
                    <div className="toc-actions">
                      <button
                        type="button"
                        className="text-action primary"
                        onClick={() => onOpenSet(quiz.id, 'exam', 0)}
                      >
                        {best !== undefined ? '再测' : '开测'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
