import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LECTURE_MAP, QUESTION_MAP, SUBJECTS, type Question } from '../data';
import type { StudyState } from '../store/useStudyStore';

interface ReviewViewProps {
  state: StudyState;
  onPracticeList: (title: string, questions: Question[]) => void;
  onRemoveWrong: (questionId: string) => void;
  onOpenSingle: (questionId: string) => void;
}

type ReviewTab = 'wrong' | 'bookmark';
type FilterKind = 'all' | 'multiple' | 'real' | 'unfamiliar';

export function ReviewView({
  state,
  onPracticeList,
  onRemoveWrong,
  onOpenSingle,
}: ReviewViewProps) {
  const [tab, setTab] = useState<ReviewTab>('wrong');
  const [filter, setFilter] = useState<FilterKind>('all');
  const [query, setQuery] = useState('');

  const sourceIds = tab === 'wrong' ? state.wrongIds : state.bookmarks;
  const trimmed = query.trim().toLowerCase();

  const subjectNameMap = useMemo(
    () => Object.fromEntries(SUBJECTS.map((s) => [s.id, s.shortName])),
    []
  );

  const filteredQuestions = useMemo(() => {
    const list = sourceIds
      .map((id) => QUESTION_MAP[id])
      .filter((q): q is Question => Boolean(q));
    return list.filter((q) => {
      if (filter === 'multiple' && q.type !== 'multiple') return false;
      if (filter === 'real' && !q.isRealExam) return false;
      if (filter === 'unfamiliar' && state.mastery[q.id] !== 'unfamiliar') return false;
      if (trimmed) {
        const lecture = LECTURE_MAP[q.lectureId];
        const hay = `${subjectNameMap[q.subject] ?? ''} ${lecture?.code ?? ''} ${lecture?.title ?? ''} ${q.examTag ?? ''} ${q.stem}`.toLowerCase();
        if (!hay.includes(trimmed)) return false;
      }
      return true;
    });
  }, [sourceIds, filter, state.mastery, trimmed, subjectNameMap]);

  return (
    <main className="page-container">
      <header className="home-header">
        <div>
          <div className="eyebrow">薄弱点回顾</div>
          <h1 className="home-title">错题与收藏</h1>
        </div>
      </header>

      <div className="tab-strip" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'wrong'}
          className={`tab-btn${tab === 'wrong' ? ' active' : ''}`}
          onClick={() => setTab('wrong')}
        >
          错题本（{state.wrongIds.length}）
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'bookmark'}
          className={`tab-btn${tab === 'bookmark' ? ' active' : ''}`}
          onClick={() => setTab('bookmark')}
        >
          收藏夹（{state.bookmarks.length}）
        </button>
      </div>

      {sourceIds.length > 0 && (
        <div className="search-bar compact">
          <Search size={15} color="var(--ink-tertiary)" />
          <input
            type="search"
            className="search-input"
            placeholder="按考点编号、学科或题干筛选…"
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
      )}

      <div className="filter-row">
        <div className="filter-links">
          {(
            [
              { id: 'all', label: '全部' },
              { id: 'multiple', label: '仅多选' },
              { id: 'real', label: '仅真题' },
              { id: 'unfamiliar', label: '标为生疏' },
            ] as { id: FilterKind; label: string }[]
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

        {filteredQuestions.length > 0 && (
          <button
            type="button"
            className="text-action primary"
            onClick={() =>
              onPracticeList(
                tab === 'wrong' ? '错题重刷' : '收藏速览',
                filteredQuestions
              )
            }
          >
            重刷全部
          </button>
        )}
      </div>

      {filteredQuestions.length === 0 ? (
        <div className="empty-state">
          {tab === 'wrong'
            ? filter === 'all' && !trimmed
              ? '目前还没有错题。\n去基础预习或周测练一组题，答错会自动收在这里。'
              : '该筛选条件下暂无错题。'
            : filter === 'all' && !trimmed
            ? '还没有收藏题目。\n刷题时点底部星标即可收入这里。'
            : '该筛选条件下暂无收藏。'}
        </div>
      ) : (
        <div className="toc-list">
          {filteredQuestions.map((q) => {
            const mastery = state.mastery[q.id];
            const lecture = LECTURE_MAP[q.lectureId];
            const sourceLabel = `${subjectNameMap[q.subject] ?? ''} ${lecture?.code ?? ''}`.trim();
            return (
              <div key={q.id} className="toc-row">
                <div className={`toc-code${q.isRealExam ? ' quiz' : ''}`}>
                  {q.type === 'multiple' ? '多' : '单'}
                </div>
                <div className="toc-main">
                  <button
                    type="button"
                    className="toc-title-btn"
                    onClick={() => onOpenSingle(q.id)}
                  >
                    <h3 className="toc-title" style={{ fontSize: 15 }}>
                      {q.stem.length > 68 ? `${q.stem.slice(0, 68)}…` : q.stem}
                    </h3>
                    <div className="toc-sub">
                      {sourceLabel && <span className="source-tag">{sourceLabel}</span>}
                      {q.isRealExam && <span className="warn-text">★ {q.examTag ?? '真题'}</span>}
                      <span>答案 {q.answer.join('')}</span>
                      {mastery === 'unfamiliar' && <span className="warn-text">生疏</span>}
                      {mastery === 'vague' && <span>模糊</span>}
                      {mastery === 'mastered' && <span className="done-text">已掌握</span>}
                    </div>
                  </button>
                </div>
                {tab === 'wrong' && (
                  <div className="toc-actions">
                    <button
                      type="button"
                      className="text-action"
                      onClick={() => onRemoveWrong(q.id)}
                    >
                      移出
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
