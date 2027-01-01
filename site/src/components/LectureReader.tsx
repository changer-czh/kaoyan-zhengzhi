import { ArrowLeft, ChevronDown, ChevronUp, Eye, EyeOff, Maximize2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LECTURE_NOTES, type LectureNote } from '../data';

interface LectureReaderProps {
  lecture: LectureNote;
  lightboxOpen: boolean;
  onOpenLightbox: () => void;
  onCloseLightbox: () => void;
  onBack: () => void;
  onMarkRead: (lectureId: string) => void;
  onGoPractice: (checkpointId: string) => void;
  onOpenLecture: (lectureId: string) => void;
}

export function LectureReader({
  lecture,
  lightboxOpen,
  onOpenLightbox,
  onCloseLightbox,
  onBack,
  onMarkRead,
  onGoPractice,
  onOpenLecture,
}: LectureReaderProps) {
  const [clozeMode, setClozeMode] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(new Set());
  const [openPrompts, setOpenPrompts] = useState<Set<string>>(new Set());
  const [lightboxImg, setLightboxImg] = useState<{ src: string; caption: string } | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!lightboxOpen) {
      setLightboxImg(null);
    }
  }, [lightboxOpen]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setRevealedKeys(new Set());
    setOpenPrompts(new Set());
    onMarkRead(lecture.id);
  }, [lecture.id, onMarkRead]);

  const idx = LECTURE_NOTES.findIndex((l) => l.id === lecture.id);
  const nextLecture = idx >= 0 && idx < LECTURE_NOTES.length - 1 ? LECTURE_NOTES[idx + 1] : null;

  const toggleReveal = (key: string) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const togglePrompt = (id: string) => {
    setOpenPrompts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderRichParagraph = (text: string, paraKey: string) => {
    const parts = text.split(/(==[^=]+==)/g);
    return parts.map((part, i) => {
      if (part.startsWith('==') && part.endsWith('==')) {
        const inner = part.slice(2, -2);
        const tokenKey = `${paraKey}-${i}`;
        if (clozeMode) {
          const isShown = revealedKeys.has(tokenKey);
          return (
            <span
              key={tokenKey}
              role="button"
              tabIndex={0}
              className={`hl-cloak${isShown ? ' revealed' : ''}`}
              onClick={() => toggleReveal(tokenKey)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleReveal(tokenKey);
                }
              }}
            >
              {inner}
            </span>
          );
        }
        return (
          <mark key={tokenKey} className="hl-mark">
            {inner}
          </mark>
        );
      }
      return <span key={`${paraKey}-${i}`}>{part}</span>;
    });
  };

  const allPromptIds = lecture.prompts.map((p) => p.id);
  const allPromptsOpen =
    allPromptIds.length > 0 && allPromptIds.every((id) => openPrompts.has(id));

  const base = import.meta.env.BASE_URL;

  return (
    <div className="reader-page">
      <div className="sticky-topbar">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="返回">
          <ArrowLeft size={19} />
          <span>返回</span>
        </button>
        <div className="topbar-title">马原 {lecture.code}</div>
        <div className="topbar-actions">
          <button
            type="button"
            className={`icon-btn${clozeMode ? ' active' : ''}`}
            onClick={() => {
              setClozeMode((v) => !v);
              setRevealedKeys(new Set());
            }}
          >
            {clozeMode ? <Eye size={16} /> : <EyeOff size={16} />}
            <span>{clozeMode ? '背诵中' : '遮词'}</span>
          </button>
        </div>
      </div>

      <header className="lecture-header">
        <div className="lecture-code">
          {lecture.chapter} · 考点 {lecture.code}
        </div>
        <h1 className="lecture-title">{lecture.title}</h1>
        <p className="lecture-summary">{lecture.summary}</p>
      </header>

      {clozeMode && (
        <div className="mode-inline">
          <span>遮词背诵：轻触色块揭晓答案</span>
          <div className="mode-inline-links">
            <button
              type="button"
              className="text-action primary"
              onClick={() => {
                const keys: string[] = [];
                lecture.sections.forEach((sec, si) => {
                  sec.paragraphs.forEach((p, pi) => {
                    p.split(/(==[^=]+==)/g).forEach((part, ti) => {
                      if (part.startsWith('==') && part.endsWith('==')) {
                        keys.push(`${si}-${pi}-${ti}`);
                      }
                    });
                  });
                });
                const allRevealed = keys.every((k) => revealedKeys.has(k));
                setRevealedKeys(allRevealed ? new Set() : new Set(keys));
              }}
            >
              全部显隐
            </button>
          </div>
        </div>
      )}

      <article>
        {lecture.sections.map((sec, si) => (
          <section key={sec.heading} className="lecture-section">
            <h2>{sec.heading}</h2>
            {sec.paragraphs.map((p, pi) => (
              <p key={`${si}-${pi}`} className="lecture-paragraph">
                {renderRichParagraph(p, `${si}-${pi}`)}
              </p>
            ))}
          </section>
        ))}
      </article>

      {lecture.prompts.length > 0 && (
        <section className="prompts-block">
          <div className="section-head">
            <h2 className="section-title">页边自测提问</h2>
            <button
              type="button"
              className="text-action"
              onClick={() =>
                setOpenPrompts(allPromptsOpen ? new Set() : new Set(allPromptIds))
              }
            >
              {allPromptsOpen ? '全部收起' : '全部展开'}
            </button>
          </div>
          {lecture.prompts.map((item) => {
            const isOpen = openPrompts.has(item.id);
            return (
              <div key={item.id} className="prompt-item">
                <button
                  type="button"
                  className="prompt-q"
                  onClick={() => togglePrompt(item.id)}
                >
                  <span>
                    {item.important && <span className="star">★</span>}
                    {item.question.replace(/^★/, '')}
                  </span>
                  {isOpen ? (
                    <ChevronUp size={16} color="var(--ink-tertiary)" style={{ flexShrink: 0, marginTop: 4 }} />
                  ) : (
                    <ChevronDown size={16} color="var(--ink-tertiary)" style={{ flexShrink: 0, marginTop: 4 }} />
                  )}
                </button>
                {isOpen && <div className="prompt-a">{item.answer}</div>}
              </div>
            );
          })}
        </section>
      )}

      {lecture.images.length > 0 && (
        <section className="original-notes">
          <div className="section-head">
            <h2 className="section-title">原版讲义对照</h2>
            <span className="section-hint">点击放大查核</span>
          </div>
          {lecture.images.map((img) => (
            <button
              key={img.src}
              type="button"
              className="note-thumb"
              onClick={() => {
                setZoom(1);
                setLightboxImg(img);
                onOpenLightbox();
              }}
            >
              <img src={`${base}${img.src}`} alt={img.caption} loading="lazy" />
              <div className="note-thumb-caption">
                <span>{img.caption}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Maximize2 size={12} /> 放大
                </span>
              </div>
            </button>
          ))}
        </section>
      )}

      <footer className="lecture-footer-cta">
        {nextLecture ? (
          <button
            type="button"
            className="text-action"
            onClick={() => onOpenLecture(nextLecture.id)}
          >
            下一节：{nextLecture.code}
          </button>
        ) : (
          <span className="section-hint">已读完当前全部讲义</span>
        )}
        <button
          type="button"
          className="btn-seal"
          onClick={() => onGoPractice(lecture.checkpointId)}
        >
          去刷本节过关题 →
        </button>
      </footer>

      {lightboxOpen && lightboxImg && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="原版讲义大图">
          <div className="lightbox-bar">
            <span>{lightboxImg.caption}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                aria-label="缩小"
                onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.35).toFixed(2))))}
                style={{ color: '#e7e2d8', padding: 4 }}
              >
                <ZoomOut size={18} />
              </button>
              <button
                type="button"
                aria-label="放大"
                onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.35).toFixed(2))))}
                style={{ color: '#e7e2d8', padding: 4 }}
              >
                <ZoomIn size={18} />
              </button>
              <button
                type="button"
                aria-label="关闭"
                onClick={onCloseLightbox}
                style={{ color: '#e7e2d8', padding: 4 }}
              >
                <X size={20} />
              </button>
            </div>
          </div>
          <div className="lightbox-scroll">
            <img
              src={`${base}${lightboxImg.src}`}
              alt={lightboxImg.caption}
              style={{ width: `${Math.round(zoom * 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
