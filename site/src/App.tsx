import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomNav, type NavTab } from './components/BottomNav';
import { HomeView } from './components/HomeView';
import { LectureReader } from './components/LectureReader';
import { NotesIndexView } from './components/NotesIndexView';
import { QuizRunner } from './components/QuizRunner';
import { ReviewView } from './components/ReviewView';
import { SettingsSheet } from './components/SettingsSheet';
import { UpdateBanner } from './components/UpdateBanner';
import {
  LECTURE_MAP,
  QUESTION_MAP,
  SET_MAP,
  type Question,
  type StudyMode,
} from './data';
import { useStudyStore } from './store/useStudyStore';

type OverlayView =
  | { kind: 'none' }
  | { kind: 'lecture'; lectureId: string }
  | {
      kind: 'quiz';
      title: string;
      setId?: string;
      isQuizExam?: boolean;
      questions: Question[];
      mode: StudyMode;
      startIndex: number;
    };

export function App() {
  const store = useStudyStore();
  const [tab, setTab] = useState<NavTab>('home');
  const [overlay, setOverlay] = useState<OverlayView>({ kind: 'none' });
  const [toast, setToast] = useState<string | null>(null);
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorker | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 1900);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<ServiceWorker>;
      if (custom.detail) setUpdateWaiting(custom.detail);
    };
    window.addEventListener('sw-update-available', handler);
    return () => window.removeEventListener('sw-update-available', handler);
  }, []);

  const handleApplyUpdate = () => {
    if (!updateWaiting) {
      window.location.reload();
      return;
    }
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload();
    });
    updateWaiting.postMessage({ type: 'SKIP_WAITING' });
  };

  const openLecture = useCallback(
    (lectureId: string) => {
      const lecture = LECTURE_MAP[lectureId];
      if (!lecture) return;
      store.setLastSession({
        kind: 'lecture',
        id: lecture.id,
        label: `马原 ${lecture.code} · ${lecture.title}`,
        sublabel: '继续阅读讲义',
      });
      setOverlay({ kind: 'lecture', lectureId });
    },
    [store]
  );

  const openSet = useCallback(
    (setId: string, mode?: StudyMode, startIndex?: number) => {
      const set = SET_MAP[setId];
      if (!set) return;
      const chosenMode = mode ?? (set.kind === 'quiz' ? 'exam' : 'practice');
      const savedPos = store.state.setPositions[setId] ?? 0;
      const index = startIndex !== undefined ? startIndex : set.kind === 'quiz' ? 0 : savedPos;

      store.setLastSession({
        kind: 'set',
        id: set.id,
        label: set.kind === 'quiz' ? set.title : `马原 ${set.code} · ${set.title}`,
        sublabel: `继续${chosenMode === 'memorize' ? '背题' : chosenMode === 'exam' ? '模拟周测' : '刷题'}`,
        mode: chosenMode,
      });

      setOverlay({
        kind: 'quiz',
        title: set.kind === 'quiz' ? set.title : `马原 ${set.code}`,
        setId: set.id,
        isQuizExam: set.kind === 'quiz',
        questions: set.questions,
        mode: chosenMode,
        startIndex: index,
      });
    },
    [store]
  );

  const openSingleQuestion = useCallback((questionId: string) => {
    const q = QUESTION_MAP[questionId];
    if (!q) return;
    setOverlay({
      kind: 'quiz',
      title: '单题详情',
      questions: [q],
      mode: 'memorize',
      startIndex: 0,
    });
  }, []);

  const openPracticeList = useCallback((title: string, questions: Question[]) => {
    if (questions.length === 0) return;
    setOverlay({
      kind: 'quiz',
      title,
      questions,
      mode: 'practice',
      startIndex: 0,
    });
  }, []);

  return (
    <div className="app-shell">
      <UpdateBanner visible={Boolean(updateWaiting)} onRefresh={handleApplyUpdate} />

      {overlay.kind === 'lecture' && LECTURE_MAP[overlay.lectureId] ? (
        <LectureReader
          lecture={LECTURE_MAP[overlay.lectureId]}
          onBack={() => setOverlay({ kind: 'none' })}
          onMarkRead={store.markLectureRead}
          onGoPractice={(cpId) => openSet(cpId, 'practice', 0)}
          onOpenLecture={openLecture}
        />
      ) : overlay.kind === 'quiz' ? (
        <QuizRunner
          key={`${overlay.setId ?? overlay.title}-${overlay.questions.length}-${overlay.mode}`}
          title={overlay.title}
          setId={overlay.setId}
          isQuizExam={overlay.isQuizExam}
          questions={overlay.questions}
          initialMode={overlay.mode}
          initialIndex={overlay.startIndex}
          state={store.state}
          onBack={() => setOverlay({ kind: 'none' })}
          onRecordAttempt={store.recordAttempt}
          onToggleBookmark={store.toggleBookmark}
          onSetMastery={store.setMastery}
          onSetNote={store.setNote}
          onSetPosition={store.setSetPosition}
          onRecordQuizBest={store.recordQuizBest}
          onOpenLecture={openLecture}
          onOpenSet={openSet}
          onRetryWrong={(wrongList) => openPracticeList('本次错题重做', wrongList)}
          showToast={showToast}
        />
      ) : (
        <>
          {tab === 'home' && (
            <HomeView
              state={store.state}
              onOpenLecture={openLecture}
              onOpenSet={openSet}
              onOpenReview={() => setTab('review')}
            />
          )}
          {tab === 'notes' && (
            <NotesIndexView
              state={store.state}
              onOpenLecture={openLecture}
              onOpenSingleQuestion={openSingleQuestion}
            />
          )}
          {tab === 'review' && (
            <ReviewView
              state={store.state}
              onPracticeList={openPracticeList}
              onRemoveWrong={(id) => {
                store.removeWrongId(id);
                showToast('已移出错题本');
              }}
              onOpenSingle={openSingleQuestion}
            />
          )}
          {tab === 'settings' && (
            <SettingsSheet
              state={store.state}
              onSetTheme={store.setTheme}
              onSetFontScale={store.setFontScale}
              onExport={store.exportData}
              onImport={store.importData}
              onReset={store.resetProgress}
              showToast={showToast}
            />
          )}
          <BottomNav active={tab} onChange={setTab} />
        </>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
export default App;
