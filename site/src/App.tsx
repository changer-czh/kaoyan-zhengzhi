import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, type NavTab } from './components/BottomNav';
import { HomeView } from './components/HomeView';
import { LectureReader } from './components/LectureReader';
import { NotesIndexView } from './components/NotesIndexView';
import { PkView } from './components/PkView';
import { QuizHubView } from './components/QuizHubView';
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
import { usePkSync } from './hooks/usePkSync';
import { useStudyStore } from './store/useStudyStore';

type OverlaySnapshot =
  | { kind: 'none' }
  | { kind: 'pk' }
  | { kind: 'lecture'; lectureId: string }
  | {
      kind: 'quiz';
      title: string;
      setId?: string;
      isQuizExam?: boolean;
      questionIds: string[];
      mode: StudyMode;
      startIndex: number;
    };

type ModalKind = 'lightbox' | 'sheet' | null;

interface HistoryRouteState {
  __kyNav: true;
  depth: number;
  tab: NavTab;
  overlay: OverlaySnapshot;
  modal: ModalKind;
}

const VALID_TABS: NavTab[] = ['home', 'notes', 'quizzes', 'review', 'settings'];

function isValidRouteState(raw: unknown): raw is HistoryRouteState {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<HistoryRouteState>;
  return (
    candidate.__kyNav === true &&
    typeof candidate.depth === 'number' &&
    VALID_TABS.includes(candidate.tab as NavTab) &&
    candidate.overlay !== undefined &&
    typeof candidate.overlay === 'object'
  );
}

function overlayKey(ov: OverlaySnapshot): string {
  return JSON.stringify(ov);
}

export function App() {
  const store = useStudyStore();
  const pk = usePkSync(store.state);
  const [tab, setTab] = useState<NavTab>('home');
  const [overlay, setOverlay] = useState<OverlaySnapshot>({ kind: 'none' });
  const [modal, setModal] = useState<ModalKind>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorker | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const navDepthRef = useRef<number>(0);
  const tabRef = useRef<NavTab>('home');
  const overlayRef = useRef<OverlaySnapshot>({ kind: 'none' });
  const modalRef = useRef<ModalKind>(null);

  useEffect(() => {
    tabRef.current = tab;
  }, [tab]);
  useEffect(() => {
    overlayRef.current = overlay;
  }, [overlay]);
  useEffect(() => {
    modalRef.current = modal;
  }, [modal]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 1900);
  }, []);

  // Initialize History API root state & sync back-button navigation
  useEffect(() => {
    const rootState: HistoryRouteState = {
      __kyNav: true,
      depth: 0,
      tab: 'home',
      overlay: { kind: 'none' },
      modal: null,
    };
    window.history.replaceState(rootState, '');
    navDepthRef.current = 0;

    const handlePopState = (event: PopStateEvent) => {
      const next: HistoryRouteState = isValidRouteState(event.state)
        ? event.state
        : rootState;
      navDepthRef.current = next.depth;
      setTab(next.tab);
      setModal(next.modal ?? null);
      if (overlayKey(overlayRef.current) !== overlayKey(next.overlay)) {
        setOverlay(next.overlay);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const pushRoute = useCallback(
    (nextTab: NavTab, nextOverlay: OverlaySnapshot, nextModal: ModalKind = null) => {
      const nextDepth = navDepthRef.current + 1;
      const routeState: HistoryRouteState = {
        __kyNav: true,
        depth: nextDepth,
        tab: nextTab,
        overlay: nextOverlay,
        modal: nextModal,
      };
      window.history.pushState(routeState, '');
      navDepthRef.current = nextDepth;
      setTab(nextTab);
      setOverlay(nextOverlay);
      setModal(nextModal);
    },
    []
  );

  const replaceRoute = useCallback(
    (nextTab: NavTab, nextOverlay: OverlaySnapshot, nextModal: ModalKind = null) => {
      const routeState: HistoryRouteState = {
        __kyNav: true,
        depth: navDepthRef.current,
        tab: nextTab,
        overlay: nextOverlay,
        modal: nextModal,
      };
      window.history.replaceState(routeState, '');
      setTab(nextTab);
      setOverlay(nextOverlay);
      setModal(nextModal);
    },
    []
  );

  const handleBack = useCallback(() => {
    if (navDepthRef.current > 0) {
      window.history.back();
    } else {
      setModal(null);
      setOverlay({ kind: 'none' });
      setTab('home');
    }
  }, []);

  const handleSelectTab = useCallback(
    (nextTab: NavTab) => {
      if (nextTab === tabRef.current && overlayRef.current.kind === 'none') return;
      if (nextTab === 'home') {
        if (navDepthRef.current === 1 && overlayRef.current.kind === 'none') {
          window.history.back();
        } else {
          replaceRoute('home', { kind: 'none' }, null);
          navDepthRef.current = 0;
        }
        return;
      }
      if (tabRef.current === 'home' && navDepthRef.current === 0) {
        pushRoute(nextTab, { kind: 'none' }, null);
      } else {
        replaceRoute(nextTab, { kind: 'none' }, null);
      }
    },
    [pushRoute, replaceRoute]
  );

  const openModal = useCallback(
    (kind: Exclude<ModalKind, null>) => {
      if (modalRef.current === kind) return;
      pushRoute(tabRef.current, overlayRef.current, kind);
    },
    [pushRoute]
  );

  const closeModal = useCallback(() => {
    if (modalRef.current === null) return;
    if (navDepthRef.current > 0) {
      window.history.back();
    } else {
      setModal(null);
    }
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

  const openPk = useCallback(() => {
    pushRoute(tabRef.current, { kind: 'pk' }, null);
  }, [pushRoute]);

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
      pushRoute(tabRef.current, { kind: 'lecture', lectureId }, null);
    },
    [store, pushRoute]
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

      pushRoute(
        tabRef.current,
        {
          kind: 'quiz',
          title: set.kind === 'quiz' ? set.title : `马原 ${set.code}`,
          setId: set.id,
          isQuizExam: set.kind === 'quiz',
          questionIds: set.questions.map((q) => q.id),
          mode: chosenMode,
          startIndex: index,
        },
        null
      );
    },
    [store, pushRoute]
  );

  const openSingleQuestion = useCallback(
    (questionId: string) => {
      const q = QUESTION_MAP[questionId];
      if (!q) return;
      pushRoute(
        tabRef.current,
        {
          kind: 'quiz',
          title: '单题详情',
          questionIds: [q.id],
          mode: 'memorize',
          startIndex: 0,
        },
        null
      );
    },
    [pushRoute]
  );

  const openPracticeList = useCallback(
    (title: string, questions: Question[]) => {
      if (questions.length === 0) return;
      pushRoute(
        tabRef.current,
        {
          kind: 'quiz',
          title,
          questionIds: questions.map((q) => q.id),
          mode: 'practice',
          startIndex: 0,
        },
        null
      );
    },
    [pushRoute]
  );

  const activeQuizQuestions = useMemo(() => {
    if (overlay.kind !== 'quiz') return [];
    return overlay.questionIds
      .map((id) => QUESTION_MAP[id])
      .filter((q): q is Question => Boolean(q));
  }, [overlay]);

  const activeNudge = pk.room?.unread_nudges?.[0] ?? null;

  return (
    <div className="app-shell">
      <UpdateBanner visible={Boolean(updateWaiting)} onRefresh={handleApplyUpdate} />
      {activeNudge && (
        <div className="nudge-banner" role="status">
          <span>
            「{activeNudge.from_nickname}」拍了拍你：{activeNudge.message}
          </span>
          <button
            type="button"
            className="nudge-banner-btn"
            onClick={() => void pk.dismissNudges()}
          >
            收到
          </button>
        </div>
      )}

      {overlay.kind === 'pk' ? (
        <PkView
          state={store.state}
          room={pk.room}
          syncing={pk.syncing}
          error={pk.error}
          lastSyncedAt={pk.lastSyncedAt}
          onBack={handleBack}
          onSaveConfig={store.setPkConfig}
          onLeaveRoom={store.clearPkConfig}
          onSyncNow={pk.syncNow}
          onRefresh={pk.refreshRoom}
          onNudge={pk.nudgePartner}
          showToast={showToast}
        />
      ) : overlay.kind === 'lecture' && LECTURE_MAP[overlay.lectureId] ? (
        <LectureReader
          lecture={LECTURE_MAP[overlay.lectureId]}
          lightboxOpen={modal === 'lightbox'}
          onOpenLightbox={() => openModal('lightbox')}
          onCloseLightbox={closeModal}
          onBack={handleBack}
          onMarkRead={store.markLectureRead}
          onGoPractice={(cpId) => openSet(cpId, 'practice', 0)}
          onOpenLecture={openLecture}
        />
      ) : overlay.kind === 'quiz' ? (
        <QuizRunner
          key={`${overlay.setId ?? overlay.title}-${overlay.questionIds.join(',')}-${overlay.mode}`}
          title={overlay.title}
          setId={overlay.setId}
          isQuizExam={overlay.isQuizExam}
          questions={activeQuizQuestions}
          initialMode={overlay.mode}
          initialIndex={overlay.startIndex}
          sheetOpen={modal === 'sheet'}
          onOpenSheet={() => openModal('sheet')}
          onCloseSheet={closeModal}
          state={store.state}
          onBack={handleBack}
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
              pkRoom={pk.room}
              onOpenLecture={openLecture}
              onOpenSet={openSet}
              onOpenReview={() => handleSelectTab('review')}
              onOpenPk={openPk}
              onSetExamGoal={store.setExamGoal}
            />
          )}
          {tab === 'notes' && (
            <NotesIndexView
              state={store.state}
              onOpenLecture={openLecture}
              onOpenSingleQuestion={openSingleQuestion}
            />
          )}
          {tab === 'quizzes' && (
            <QuizHubView state={store.state} pkRoom={pk.room} onOpenSet={openSet} />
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
              onSetPalette={store.setPalette}
              onSetFontScale={store.setFontScale}
              onSetExamGoal={store.setExamGoal}
              onOpenPk={openPk}
              onExport={store.exportData}
              onImport={store.importData}
              onReset={store.resetProgress}
              showToast={showToast}
            />
          )}
          <BottomNav active={tab} onChange={handleSelectTab} />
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
