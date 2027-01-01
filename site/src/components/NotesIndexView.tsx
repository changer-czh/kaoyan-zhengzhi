import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ALL_QUESTIONS, LECTURE_NOTES, SUBJECTS, type LectureNote, type SubjectId } from '../data';
import type { StudyState } from '../store/useStudyStore';

interface NotesIndexViewProps {
  state: StudyState;
  onOpenLecture: (lectureId: string) => void;
  onOpenSingleQuestion: (questionId: string) => void;
}

type ReadFilter = 'all' | 'unread' | 'read';

export function NotesIndexView({
  state,
  onOpenLecture,
  onOpenSingleQuestion,
}: NotesIndexViewProps) {
  const [subject, setSubject] = useState<SubjectId>('mayuan');
  const [query, setQuery] = useState('');
  const [readFilter, setReadFilter] = useState<ReadFilter>('all');
  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>({});
  const trimmed = query.trim().toLowerCase();

  const subjectLectures = useMemo(
    () => LECTURE_NOTES.filter((n) => n.subject === subject),
    [subject]
  );

  const activeSubject = SUBJECTS.find((s) => s.id === subject);

  const chapters = useMemo(() => {
    const filtered = subjectLectures.filter((note) => {
      const isRead = state.readLectures.includes(note.id);
      if (readFilter === 'unread' && isRead) return false;
      if (readFilter === 'read' && !isRead) return false;
      return true;
    });

    const grouped = new Map<string, LectureNote[]>();
    for (const note of filtered) {
      const list = grouped.get(note.chapter) ?? [];
      list.push(note);
      grouped.set(note.chapter, list);
    }
    return Array.from(grouped.entries());
  }, [subjectLectures, state.readLectures, readFilter]);

  const allChapterNames = useMemo(() => chapters.map(([name]) => name), [chapters]);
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

  const searchResults = useMemo(() => {
    if (!trimmed) return null;
    const matchedLectures = LECTURE_NOTES.filter((note) => {
      const haystack = [
        note.title,
        note.chapter,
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

      <div className="search-bar compact">
        <Search size={16} color="var(--ink-tertiary)" />
        <input
          type="search"
          className="search-input"
          placeholder="全站搜索考点、著作、真题关键词…"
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
                        <span className="source-tag">{note.chapter}</span>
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
        <>
          <div className="tab-strip" role="tablist" aria-label="讲义学科筛选">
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
              《{activeSubject?.name}》讲义尚未录入。
              <br />
              在电脑端放入对应讲义图片并同步即可阅读。
            </div>
          ) : (
            <>
              <div className="filter-row">
                <div className="filter-links">
                  {(
                    [
                      { id: 'all', label: '全部' },
                      { id: 'unread', label: '未读' },
                      { id: 'read', label: '已读' },
                    ] as { id: ReadFilter; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`filter-link${readFilter === f.id ? ' active' : ''}`}
                      onClick={() => setReadFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {chapters.length > 0 && (
                  <button type="button" className="text-action" onClick={toggleAllChapters}>
                    {allCollapsed ? '全部展开' : '全部收起'}
                  </button>
                )}
              </div>

              {chapters.length === 0 ? (
                <div className="empty-state">当前筛选条件下暂无讲义。</div>
              ) : (
                chapters.map(([chapterName, notes]) => {
                  const isCollapsed = Boolean(collapsedChapters[chapterName]);
                  const readInChapter = notes.filter((n) =>
                    state.readLectures.includes(n.id)
                  ).length;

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
                            readInChapter === notes.length ? ' done' : ''
                          }`}
                        >
                          已读 {readInChapter}/{notes.length}
                        </span>
                      </button>

                      {!isCollapsed && (
                        <div className="toc-list" style={{ marginBottom: 0 }}>
                          {notes.map((note) => {
                            const isRead = state.readLectures.includes(note.id);
                            return (
                              <div key={note.id} className="toc-row">
                                <div className={`toc-code${isRead ? ' done' : ''}`}>
                                  {note.code}
                                </div>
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
                      )}
                    </section>
                  );
                })
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
