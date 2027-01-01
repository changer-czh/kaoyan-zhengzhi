import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ALL_QUESTIONS, LECTURE_NOTES, type LectureNote } from '../data';
import type { StudyState } from '../store/useStudyStore';

interface NotesIndexViewProps {
  state: StudyState;
  onOpenLecture: (lectureId: string) => void;
  onOpenSingleQuestion: (questionId: string) => void;
}

export function NotesIndexView({
  state,
  onOpenLecture,
  onOpenSingleQuestion,
}: NotesIndexViewProps) {
  const [query, setQuery] = useState('');
  const trimmed = query.trim().toLowerCase();

  const chapters = useMemo(() => {
    const grouped = new Map<string, LectureNote[]>();
    for (const note of LECTURE_NOTES) {
      const list = grouped.get(note.chapter) ?? [];
      list.push(note);
      grouped.set(note.chapter, list);
    }
    return Array.from(grouped.entries());
  }, []);

  const searchResults = useMemo(() => {
    if (!trimmed) return null;
    const matchedLectures = LECTURE_NOTES.filter((note) => {
      const haystack = [
        note.title,
        note.summary,
        note.code,
        ...note.sections.flatMap((s) => [s.heading, ...s.paragraphs]),
        ...note.prompts.flatMap((p) => [p.question, p.answer]),
      ]
        .join(' ')
        .replace(/==/g, '')
        .toLowerCase();
      return haystack.includes(trimmed);
    });

    const matchedQuestions = ALL_QUESTIONS.filter((q) => {
      const haystack = [
        q.stem,
        q.examTag ?? '',
        q.analysis,
        ...q.options.map((o) => o.text),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmed);
    });

    return { matchedLectures, matchedQuestions };
  }, [trimmed]);

  return (
    <main className="page-container">
      <header className="home-header">
        <div>
          <div className="eyebrow">老师讲义 · 结构化整理</div>
          <h1 className="home-title">考点讲义</h1>
        </div>
        <div className="home-meta">
          <div>
            已读 <strong>{state.readLectures.length}</strong>/{LECTURE_NOTES.length}
          </div>
        </div>
      </header>

      <div className="search-bar">
        <Search size={17} color="var(--ink-tertiary)" />
        <input
          type="search"
          className="search-input"
          placeholder="搜索考点、著作、真题关键词…"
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
            <X size={16} />
          </button>
        )}
      </div>

      {searchResults ? (
        <>
          <div className="section-head">
            <h2 className="section-title">匹配讲义</h2>
            <span className="section-hint">{searchResults.matchedLectures.length} 节</span>
          </div>
          {searchResults.matchedLectures.length === 0 ? (
            <div style={{ color: 'var(--ink-tertiary)', fontSize: 14, padding: '10px 0 22px' }}>
              没有找到匹配讲义
            </div>
          ) : (
            <div className="toc-list">
              {searchResults.matchedLectures.map((note) => (
                <div key={note.id} className="toc-row">
                  <div className="toc-code">{note.code}</div>
                  <div className="toc-main">
                    <button
                      type="button"
                      className="toc-title-btn"
                      onClick={() => onOpenLecture(note.id)}
                    >
                      <h3 className="toc-title">{note.title}</h3>
                      <div className="toc-sub">
                        <span>{note.summary}</span>
                      </div>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="section-head">
            <h2 className="section-title">匹配题目</h2>
            <span className="section-hint">{searchResults.matchedQuestions.length} 题</span>
          </div>
          {searchResults.matchedQuestions.length === 0 ? (
            <div style={{ color: 'var(--ink-tertiary)', fontSize: 14, padding: '10px 0' }}>
              没有找到匹配题目
            </div>
          ) : (
            <div className="toc-list">
              {searchResults.matchedQuestions.slice(0, 20).map((q) => (
                <div key={q.id} className="toc-row">
                  <div className={`toc-code${q.isRealExam ? ' quiz' : ''}`}>
                    {q.type === 'multiple' ? '多' : '单'}
                  </div>
                  <div className="toc-main">
                    <button
                      type="button"
                      className="toc-title-btn"
                      onClick={() => onOpenSingleQuestion(q.id)}
                    >
                      <h3 className="toc-title" style={{ fontSize: 15 }}>
                        {q.stem.length > 62 ? `${q.stem.slice(0, 62)}…` : q.stem}
                      </h3>
                      <div className="toc-sub">
                        {q.isRealExam && <span className="warn-text">★ {q.examTag ?? '真题'}</span>}
                        <span>答案：{q.answer.join('')}</span>
                      </div>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        chapters.map(([chapterName, notes]) => (
          <section key={chapterName} className="chapter-group">
            <h2 className="chapter-label">{chapterName}</h2>
            <div className="toc-list" style={{ marginBottom: 0 }}>
              {notes.map((note) => {
                const isRead = state.readLectures.includes(note.id);
                return (
                  <div key={note.id} className="toc-row">
                    <div className={`toc-code${isRead ? ' done' : ''}`}>{note.code}</div>
                    <div className="toc-main">
                      <button
                        type="button"
                        className="toc-title-btn"
                        onClick={() => onOpenLecture(note.id)}
                      >
                        <h3 className="toc-title">{note.title}</h3>
                        <div className="toc-sub">
                          <span>{note.summary}</span>
                          {isRead && <span className="done-text">已读</span>}
                        </div>
                      </button>
                    </div>
                    <div className="toc-actions">
                      <button
                        type="button"
                        className="text-action primary"
                        onClick={() => onOpenLecture(note.id)}
                      >
                        阅读
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </main>
  );
}
