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
  const [expandedChapter, setExpandedChapter] = useState<string | null>(null);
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

  const toggleChapter = (name: string) => {
    setExpandedChapter((prev) => (prev === name ? null : name));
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

      <div className="search-bar compact bordered">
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
            <div className="chapter-panel open" style={{ marginBottom: 20 }}>
              <div className="compact-list">
                {searchResults.matchedLectures.map((note) => (
                  <div key={note.id} className="compact-row">
                    <span className="compact-code">{note.code}</span>
                    <div className="compact-main">
                      <div className="compact-title">{note.title}</div>
                      <div className="compact-sub">{note.chapter}</div>
                    </div>
                    <div className="compact-actions">
                      <button
                        type="button"
                        className="action-pill-solid"
                        onClick={() => onOpenLecture(note.id)}
                      >
                        阅读
                      </button>
                    </div>
                  </div>
                ))}
              </div>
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
            <div className="chapter-panel open">
              <div className="compact-list">
                {searchResults.matchedQuestions.slice(0, 20).map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    className="compact-row compact-row-btn"
                    onClick={() => onOpenSingleQuestion(q.id)}
                  >
                    <span className={`compact-code${q.isRealExam ? ' seal' : ''}`}>
                      {q.type === 'multiple' ? '多' : '单'}
                    </span>
                    <div className="compact-main">
                      <div className="compact-title">
                        {q.stem.length > 42 ? `${q.stem.slice(0, 42)}…` : q.stem}
                      </div>
                      <div className="compact-sub">
                        {q.isRealExam ? `★ ${q.examTag ?? '真题'} · ` : ''}
                        答案 {q.answer.join('')}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="tab-strip study-tabs" role="tablist" aria-label="讲义学科筛选">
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
              《{activeSubject?.name}》讲义尚未录入。
            </div>
          ) : (
            <>
              <div className="chip-row" role="group" aria-label="阅读状态筛选">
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
                    className={`chip-btn${readFilter === f.id ? ' active' : ''}`}
                    onClick={() => setReadFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {chapters.length === 0 ? (
                <div className="empty-state">当前筛选条件下暂无讲义。</div>
              ) : (
                <div className="chapter-stack">
                  {chapters.map(([chapterName, notes]) => {
                    const isOpen = expandedChapter === chapterName;
                    const readInChapter = notes.filter((n) =>
                      state.readLectures.includes(n.id)
                    ).length;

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
                              readInChapter === notes.length ? ' done' : ''
                            }`}
                          >
                            已读 {readInChapter}/{notes.length}
                          </span>
                        </button>

                        {isOpen && (
                          <div className="compact-list">
                            {notes.map((note) => {
                              const isRead = state.readLectures.includes(note.id);
                              return (
                                <div key={note.id} className="compact-row">
                                  <span className={`compact-code${isRead ? ' done' : ''}`}>
                                    {note.code}
                                  </span>
                                  <div className="compact-main">
                                    <div className="compact-title">{note.title}</div>
                                    <div className="compact-sub">
                                      {isRead ? '已读' : '未读'} · {note.prompts.length} 道自测
                                    </div>
                                  </div>
                                  <div className="compact-actions">
                                    <button
                                      type="button"
                                      className="action-pill-solid"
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
                  })}
                </div>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
