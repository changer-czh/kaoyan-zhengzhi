import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight, Grid3X3, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_SETS,
  LECTURE_MAP,
  type MasteryLevel,
  type Question,
  type StudyMode,
} from '../data';
import type { OptionKey, StudyState } from '../store/useStudyStore';

interface QuizRunnerProps {
  title: string;
  setId?: string;
  isQuizExam?: boolean;
  questions: Question[];
  initialMode: StudyMode;
  initialIndex?: number;
  sheetOpen: boolean;
  onOpenSheet: () => void;
  onCloseSheet: () => void;
  state: StudyState;
  onBack: () => void;
  onRecordAttempt: (questionId: string, selected: OptionKey[], isCorrect: boolean) => void;
  onToggleBookmark: (questionId: string) => boolean;
  onSetMastery: (questionId: string, level: MasteryLevel) => void;
  onSetNote: (questionId: string, text: string) => void;
  onSetPosition?: (setId: string, index: number) => void;
  onRecordQuizBest?: (setId: string, scorePct: number) => void;
  onOpenLecture: (lectureId: string) => void;
  onOpenSet: (setId: string, mode?: StudyMode, startIndex?: number) => void;
  onRetryWrong: (questions: Question[]) => void;
  showToast: (msg: string) => void;
}

function arraysEqual(a: OptionKey[], b: OptionKey[]) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

function getMultiVerdict(selected: OptionKey[], answer: OptionKey[]): 'correct' | 'partial' | 'wrong' {
  if (arraysEqual(selected, answer)) return 'correct';
  const hasWrong = selected.some((k) => !answer.includes(k));
  if (hasWrong) return 'wrong';
  return 'partial';
}

export function QuizRunner({
  title,
  setId,
  isQuizExam = false,
  questions,
  initialMode,
  initialIndex = 0,
  sheetOpen,
  onOpenSheet,
  onCloseSheet,
  state,
  onBack,
  onRecordAttempt,
  onToggleBookmark,
  onSetMastery,
  onSetNote,
  onSetPosition,
  onRecordQuizBest,
  onOpenLecture,
  onOpenSet,
  onRetryWrong,
  showToast,
}: QuizRunnerProps) {
  const [mode, setMode] = useState<StudyMode>(initialMode);
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, questions.length - 1))
  );
  // Per-session draft selections and submitted state (in exam mode, submitted at the end)
  const [drafts, setDrafts] = useState<Record<string, OptionKey[]>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const startedAtRef = useRef<number>(Date.now());
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const q = questions[index];
  const isBookmarked = q ? state.bookmarks.includes(q.id) : false;
  const currentDraft = q ? drafts[q.id] ?? [] : [];
  const isSubmitted = q ? Boolean(submitted[q.id]) : false;

  const showAnswer = mode === 'memorize' || (mode === 'practice' && isSubmitted) || (mode === 'exam' && examSubmitted);

  useEffect(() => {
    if (setId && onSetPosition) {
      onSetPosition(setId, index);
    }
  }, [setId, index, onSetPosition]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [index, showSummary]);

  const submitCurrent = useCallback(
    (overrideSelection?: OptionKey[]) => {
      if (!q || mode !== 'practice') return;
      const sel = overrideSelection ?? drafts[q.id] ?? [];
      if (sel.length === 0) return;
      const isCorrect = arraysEqual(sel, q.answer);
      setSubmitted((prev) => ({ ...prev, [q.id]: true }));
      onRecordAttempt(q.id, sel, isCorrect);
      if (!isCorrect) {
        setShakeKey((k) => k + 1);
        showToast('已加入错题本');
      }
    },
    [q, mode, drafts, onRecordAttempt, showToast]
  );

  const handleSelectOption = useCallback(
    (key: OptionKey) => {
      if (!q || showAnswer) return;

      if (q.type === 'single') {
        const next = [key];
        setDrafts((prev) => ({ ...prev, [q.id]: next }));
        if (mode === 'practice') {
          submitCurrent(next);
        }
      } else {
        setDrafts((prev) => {
          const cur = prev[q.id] ?? [];
          const next = cur.includes(key)
            ? cur.filter((k) => k !== key)
            : ([...cur, key].sort() as OptionKey[]);
          return { ...prev, [q.id]: next };
        });
      }
    },
    [q, showAnswer, mode, submitCurrent]
  );

  const finishExam = useCallback(() => {
    let correct = 0;
    for (const item of questions) {
      const sel = drafts[item.id] ?? [];
      const isCorrect = sel.length > 0 && arraysEqual(sel, item.answer);
      if (isCorrect) correct += 1;
      if (sel.length > 0) {
        onRecordAttempt(item.id, sel, isCorrect);
      } else {
        onRecordAttempt(item.id, [], false);
      }
    }
    const pct = Math.round((correct / Math.max(1, questions.length)) * 100);
    if (setId && onRecordQuizBest) {
      onRecordQuizBest(setId, pct);
    }
    setExamSubmitted(true);
    setShowSummary(true);
  }, [questions, drafts, onRecordAttempt, setId, onRecordQuizBest]);

  const handleNext = useCallback(() => {
    if (index < questions.length - 1) {
      setIndex((i) => i + 1);
    } else if (mode === 'exam' && !examSubmitted) {
      finishExam();
    } else {
      setShowSummary(true);
    }
  }, [index, questions.length, mode, examSubmitted, finishExam]);

  const handlePrev = useCallback(() => {
    if (index > 0) setIndex((i) => i - 1);
  }, [index]);

  // Keyboard shortcuts for desktop convenience
  useEffect(() => {
    if (showSummary) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      const lower = e.key.toLowerCase();
      if (lower === 'a' || e.key === '1') handleSelectOption('A');
      else if (lower === 'b' || e.key === '2') handleSelectOption('B');
      else if (lower === 'c' || e.key === '3') handleSelectOption('C');
      else if (lower === 'd' || e.key === '4') handleSelectOption('D');
      else if (e.key === 'ArrowRight') handleNext();
      else if (e.key === 'ArrowLeft') handlePrev();
      else if (e.key === 'Enter' && q) {
        if (mode === 'practice' && !isSubmitted && q.type === 'multiple' && currentDraft.length > 0) {
          submitCurrent();
        } else if (showAnswer || mode === 'exam') {
          handleNext();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showSummary,
    handleSelectOption,
    handleNext,
    handlePrev,
    mode,
    isSubmitted,
    q,
    currentDraft.length,
    showAnswer,
    submitCurrent,
  ]);

  const stats = useMemo(() => {
    let correct = 0;
    let singleTotal = 0;
    let singleRight = 0;
    let multiTotal = 0;
    let multiRight = 0;
    const wrongList: Question[] = [];

    for (const item of questions) {
      const sel = drafts[item.id] ?? (mode === 'practice' && state.attempts[item.id]?.selected) ?? [];
      const isRight = sel.length > 0 && arraysEqual(sel, item.answer);
      if (item.type === 'single') {
        singleTotal += 1;
        if (isRight) singleRight += 1;
      } else {
        multiTotal += 1;
        if (isRight) multiRight += 1;
      }
      if (isRight) correct += 1;
      else wrongList.push(item);
    }

    const pct = Math.round((correct / Math.max(1, questions.length)) * 100);
    const elapsedSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const min = Math.floor(elapsedSec / 60);
    const sec = elapsedSec % 60;
    return {
      correct,
      total: questions.length,
      pct,
      singleTotal,
      singleRight,
      multiTotal,
      multiRight,
      wrongList,
      timeLabel: min > 0 ? `${min}分${sec}秒` : `${sec}秒`,
    };
  }, [questions, drafts, mode, state.attempts]);

  const nextSet = useMemo(() => {
    if (!setId) return null;
    const idx = ALL_SETS.findIndex((s) => s.id === setId);
    return idx >= 0 && idx < ALL_SETS.length - 1 ? ALL_SETS[idx + 1] : null;
  }, [setId]);

  if (!q) {
    return (
      <div className="quiz-page">
        <div className="empty-state">暂无题目</div>
      </div>
    );
  }

  if (showSummary) {
    return (
      <div className="quiz-page">
        <div className="sticky-topbar">
          <button type="button" className="icon-btn" onClick={onBack}>
            <ArrowLeft size={19} />
            <span>返回</span>
          </button>
          <div className="topbar-title">结算</div>
          <div style={{ width: 52 }} />
        </div>

        <div className="summary-panel">
          <div className="eyebrow">{title}</div>
          <div className="summary-score">
            {stats.pct}
            <span>%</span>
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            答对 {stats.correct} / {stats.total} 题 · 用时 {stats.timeLabel}
          </div>

          <div className="summary-stats">
            {stats.singleTotal > 0 && (
              <div>
                <b>
                  {stats.singleRight}/{stats.singleTotal}
                </b>
                单选命中
              </div>
            )}
            {stats.multiTotal > 0 && (
              <div>
                <b>
                  {stats.multiRight}/{stats.multiTotal}
                </b>
                多选命中
              </div>
            )}
            <div>
              <b>{stats.wrongList.length}</b>
              需巩固
            </div>
          </div>

          <div className="summary-actions">
            {stats.wrongList.length > 0 && (
              <button
                type="button"
                className="btn-seal"
                onClick={() => onRetryWrong(stats.wrongList)}
              >
                仅重做本次错题（{stats.wrongList.length}）
              </button>
            )}
            <button
              type="button"
              className="btn-subtle"
              onClick={() => {
                setShowSummary(false);
                setIndex(0);
              }}
            >
              回顾全部解析
            </button>
            {nextSet && (
              <button
                type="button"
                className="btn-subtle"
                onClick={() =>
                  onOpenSet(nextSet.id, nextSet.kind === 'quiz' ? 'exam' : 'practice', 0)
                }
              >
                下一关：{nextSet.code} {nextSet.title}
              </button>
            )}
            <button type="button" className="text-action" onClick={onBack} style={{ marginTop: 6 }}>
              返回目录
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isCorrectCurrent =
    currentDraft.length > 0 && arraysEqual(currentDraft, q.answer);
  const multiVerdict =
    q.type === 'multiple' && currentDraft.length > 0
      ? getMultiVerdict(currentDraft, q.answer)
      : null;

  const lectureRef = LECTURE_MAP[q.lectureId];
  const progressPct = ((index + 1) / Math.max(1, questions.length)) * 100;

  return (
    <div
      className="quiz-page"
      onTouchStart={(e) => {
        const t = e.touches[0];
        touchStartRef.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        if (!touchStartRef.current) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - touchStartRef.current.x;
        const dy = t.clientY - touchStartRef.current.y;
        touchStartRef.current = null;
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          if (dx < 0) handleNext();
          else handlePrev();
        }
      }}
    >
      <div className="sticky-topbar">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="返回">
          <ArrowLeft size={19} />
          <span>返回</span>
        </button>
        <div className="topbar-title">
          {index + 1} / {questions.length}
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenSheet}
            aria-label="打开答题卡"
          >
            <Grid3X3 size={17} />
          </button>
        </div>
      </div>

      <div className="quiz-progress-line">
        <div style={{ width: `${progressPct}%` }} />
      </div>

      <div className="quiz-mode-bar">
        <span className="section-hint" style={{ maxWidth: '46%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {title}
        </span>
        <div className="quiz-mode-tabs">
          {(
            [
              { id: 'memorize', label: '背题' },
              { id: 'practice', label: '刷题' },
              ...(isQuizExam ? [{ id: 'exam' as StudyMode, label: '模拟' }] : []),
            ] as { id: StudyMode; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mode-tab${mode === m.id ? ' active' : ''}`}
              onClick={() => {
                setMode(m.id);
                setExamSubmitted(false);
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="q-meta">
        <span className={q.type === 'multiple' ? 'q-type-multi' : 'q-type-single'}>
          {q.type === 'multiple' ? '多选题' : '单选题'}
        </span>
        {q.isRealExam && <span className="q-real">★ {q.examTag ?? '历年真题'}</span>}
        {q.sourceNo && <span>{q.sourceNo}</span>}
      </div>

      <h1 className="q-stem">{q.stem}</h1>

      <div
        key={shakeKey > 0 ? `${q.id}-${shakeKey}` : q.id}
        className={`options-list${shakeKey > 0 && isSubmitted && !isCorrectCurrent ? ' shake' : ''}`}
      >
        {q.options.map((opt) => {
          const isSelected = currentDraft.includes(opt.key);
          const isRightOption = q.answer.includes(opt.key);

          let statusClass = '';
          let flag: { text: string; tone: 'jade' | 'seal' } | null = null;

          if (showAnswer) {
            if (mode === 'memorize') {
              if (isRightOption) {
                statusClass = ' correct';
                flag = { text: '正确', tone: 'jade' };
              }
            } else if (isSelected && isRightOption) {
              statusClass = ' correct';
              flag = { text: '选对', tone: 'jade' };
            } else if (isSelected && !isRightOption) {
              statusClass = ' wrong';
              flag = { text: '误选', tone: 'seal' };
            } else if (!isSelected && isRightOption) {
              statusClass = ' missed';
              flag = { text: '漏选', tone: 'jade' };
            }
          } else if (isSelected) {
            statusClass = ' selected';
          }

          return (
            <button
              key={opt.key}
              type="button"
              className={`option-row${statusClass}`}
              onClick={() => handleSelectOption(opt.key)}
            >
              <span className="option-key">{opt.key}</span>
              <span className="option-text">{opt.text}</span>
              {flag && <span className={`option-flag ${flag.tone}`}>{flag.text}</span>}
            </button>
          );
        })}
      </div>

      {q.type === 'multiple' && !showAnswer && (
        <div className="multi-hint">
          多选题少选、错选均不得分，请选全后点“确认提交”
        </div>
      )}

      {showAnswer && (
        <section
          className={`explanation-block${
            mode !== 'memorize' && !isCorrectCurrent ? ' wrong' : ''
          }`}
        >
          <div className="explanation-head">
            {mode !== 'memorize' ? (
              <span
                className={`verdict-text ${isCorrectCurrent ? 'jade' : 'seal'}`}
              >
                {isCorrectCurrent
                  ? '回答正确'
                  : currentDraft.length === 0
                  ? '未作答'
                  : multiVerdict === 'partial'
                  ? '漏选（多选不得分）'
                  : '回答有误'}
              </span>
            ) : (
              <span className="verdict-text jade">预习背题</span>
            )}
            <span className="answer-inline">
              参考答案 <strong>{q.answer.join('')}</strong>
            </span>
          </div>

          <p className="explanation-body">{q.analysis}</p>

          {q.optionNotes && (
            <div className="option-notes">
              {(['A', 'B', 'C', 'D'] as OptionKey[]).map((k) => {
                const note = q.optionNotes?.[k];
                if (!note) return null;
                return (
                  <div key={k} className="option-note-row">
                    <b>{k}.</b>
                    <span>{note}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="explanation-meta-actions">
            <div className="mastery-group">
              <span>掌握度</span>
              {(
                [
                  { id: 'unfamiliar', label: '生疏' },
                  { id: 'vague', label: '模糊' },
                  { id: 'mastered', label: '已掌握' },
                ] as { id: MasteryLevel; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`mastery-btn${
                    state.mastery[q.id] === m.id ? ` active-${m.id}` : ''
                  }`}
                  onClick={() => onSetMastery(q.id, m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {lectureRef && (
              <button
                type="button"
                className="text-action primary"
                onClick={() => onOpenLecture(lectureRef.id)}
              >
                回看讲义 {lectureRef.code} →
              </button>
            )}
          </div>

          <div className="note-box">
            <textarea
              className="note-textarea"
              placeholder="随手记一句自己的易错点或背诵口诀…"
              value={state.notes[q.id] ?? ''}
              onChange={(e) => onSetNote(q.id, e.target.value)}
            />
          </div>
        </section>
      )}

      <div className="quiz-bottombar">
        <div className="quiz-bottombar-inner">
          <div className="quiz-bottom-left">
            <button
              type="button"
              className="icon-btn"
              onClick={handlePrev}
              disabled={index === 0}
              aria-label="上一题"
            >
              <ChevronLeft size={19} />
            </button>
            <button
              type="button"
              className={`icon-btn${isBookmarked ? ' active' : ''}`}
              onClick={() => {
                const added = onToggleBookmark(q.id);
                showToast(added ? '已收藏' : '已取消收藏');
              }}
              aria-label="收藏"
            >
              <Bookmark
                size={18}
                fill={isBookmarked ? 'currentColor' : 'none'}
              />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {mode === 'practice' && q.type === 'multiple' && !isSubmitted ? (
              <button
                type="button"
                className="btn-seal"
                disabled={currentDraft.length === 0}
                onClick={() => submitCurrent()}
              >
                确认提交
              </button>
            ) : mode === 'exam' && !examSubmitted && index === questions.length - 1 ? (
              <button type="button" className="btn-seal" onClick={finishExam}>
                交卷看分
              </button>
            ) : (
              <button
                type="button"
                className={showAnswer || mode === 'exam' ? 'btn-seal' : 'btn-subtle'}
                onClick={handleNext}
              >
                {index === questions.length - 1 ? '查看结算' : '下一题'}
                {index < questions.length - 1 && (
                  <ChevronRight size={16} style={{ verticalAlign: -3, marginLeft: 2 }} />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {sheetOpen && (
        <div
          className="sheet-backdrop"
          onClick={onCloseSheet}
          role="dialog"
          aria-modal="true"
          aria-label="答题卡"
        >
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-header">
              <h3 className="sheet-title">答题卡</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={onCloseSheet}
                aria-label="关闭答题卡"
              >
                <X size={19} />
              </button>
            </div>
            <div className="answer-grid">
              {questions.map((item, i) => {
                const draft = drafts[item.id] ?? [];
                const done =
                  mode === 'practice'
                    ? Boolean(submitted[item.id])
                    : mode === 'exam'
                    ? draft.length > 0
                    : false;
                let cls = 'grid-cell';
                if (i === index) cls += ' current';
                if ((mode === 'practice' && submitted[item.id]) || (mode === 'exam' && examSubmitted)) {
                  const ok = draft.length > 0 && arraysEqual(draft, item.answer);
                  cls += ok ? ' correct' : ' wrong';
                } else if (done) {
                  cls += ' answered';
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={cls}
                    onClick={() => {
                      setIndex(i);
                      onCloseSheet();
                    }}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
